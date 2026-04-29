import { Router, type IRouter } from "express";
import { db, candidatesTable, candidateProgramsTable, programsTable } from "@workspace/db";
import { eq, inArray, and, sql } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

async function enrichCandidates(candidates: typeof candidatesTable.$inferSelect[]) {
  if (!candidates.length) return [];
  const ids = candidates.map(c => c.id);
  const cps = await db.select().from(candidateProgramsTable).where(inArray(candidateProgramsTable.candidateId, ids));
  const programIds = [...new Set(cps.map(cp => cp.programId))];
  const programs = programIds.length
    ? await db.select({ id: programsTable.id, name: programsTable.name }).from(programsTable).where(inArray(programsTable.id, programIds))
    : [];
  const programMap = new Map(programs.map(p => [p.id, p.name]));

  return candidates.map(c => {
    const progIds = cps.filter(cp => cp.candidateId === c.id).map(cp => cp.programId);
    return {
      id: c.id,
      registrationNumber: c.registrationNumber,
      name: c.name,
      email: c.email ?? null,
      phone: c.phone ?? null,
      programIds: progIds,
      programNames: progIds.map(pid => programMap.get(pid) ?? "Unknown"),
      status: c.status,
      rejectionReason: c.rejectionReason ?? null,
      documentsLink: c.documentsLink ?? null,
      psychometricPdfUrl: c.psychometricPdfUrl ?? null,
      googleSheetRow: c.googleSheetRow ?? null,
      createdAt: c.createdAt.toISOString(),
    };
  });
}

router.get("/candidates", requireAuth, requireRole(["super_admin", "admin", "doctor"]), async (req, res): Promise<void> => {
  const { status, programId } = req.query as { status?: string; programId?: string };

  let candidates = await db.select().from(candidatesTable).orderBy(candidatesTable.createdAt);

  if (status) {
    candidates = candidates.filter(c => c.status === status);
  }

  let result = await enrichCandidates(candidates);

  if (programId) {
    const pid = parseInt(programId, 10);
    result = result.filter(c => c.programIds.includes(pid));
  }

  res.json(result);
});

router.get("/candidates/stats", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const all = await db.select().from(candidatesTable);
  const cps = await db.select().from(candidateProgramsTable);
  const programs = await db.select().from(programsTable);

  const total = all.length;
  const pending = all.filter(c => c.status === "pending").length;
  const approved = all.filter(c => c.status === "approved").length;
  const rejected = all.filter(c => c.status === "rejected").length;

  const byProgram = programs.map(p => ({
    programId: p.id,
    programName: p.name,
    count: cps.filter(cp => cp.programId === p.id).length,
  }));

  res.json({ total, pending, approved, rejected, byProgram });
});

router.post("/candidates/sync", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { spreadsheetId, sheetName } = req.body as { spreadsheetId: string; sheetName?: string };
  if (!spreadsheetId) { res.status(400).json({ error: "spreadsheetId required" }); return; }

  res.json({ synced: 0, skipped: 0, errors: ["Google Sheets sync requires API credentials configuration"] });
});

router.get("/candidates/:id", requireAuth, requireRole(["super_admin", "admin", "doctor"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [candidate] = await db.select().from(candidatesTable).where(eq(candidatesTable.id, id));
  if (!candidate) { res.status(404).json({ error: "Candidate not found" }); return; }
  const [enriched] = await enrichCandidates([candidate]);
  res.json(enriched);
});

router.post("/candidates", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { name, email, phone, programIds, documentsLink } = req.body as {
    name: string; email?: string | null; phone?: string | null; programIds: number[]; documentsLink?: string | null;
  };
  if (!name || !programIds?.length) { res.status(400).json({ error: "Missing required fields" }); return; }

  const regNum = `REG${String(Date.now()).slice(-6)}`;

  const [candidate] = await db.insert(candidatesTable).values({
    registrationNumber: regNum,
    name,
    email: email ?? null,
    phone: phone ?? null,
    documentsLink: documentsLink ?? null,
  }).returning();

  for (const programId of programIds) {
    await db.insert(candidateProgramsTable).values({ candidateId: candidate.id, programId });
  }

  const [enriched] = await enrichCandidates([candidate]);
  res.status(201).json(enriched);
});

router.post("/candidates/:id/approve", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [candidate] = await db.update(candidatesTable).set({ status: "approved", rejectionReason: null }).where(eq(candidatesTable.id, id)).returning();
  if (!candidate) { res.status(404).json({ error: "Candidate not found" }); return; }
  const [enriched] = await enrichCandidates([candidate]);
  res.json(enriched);
});

router.post("/candidates/:id/reject", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { reason } = req.body as { reason?: string | null };
  const [candidate] = await db.update(candidatesTable).set({ status: "rejected", rejectionReason: reason ?? null }).where(eq(candidatesTable.id, id)).returning();
  if (!candidate) { res.status(404).json({ error: "Candidate not found" }); return; }
  const [enriched] = await enrichCandidates([candidate]);
  res.json(enriched);
});

router.post("/candidates/:id/upload-psychometric", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { pdfUrl } = req.body as { pdfUrl: string };
  if (!pdfUrl) { res.status(400).json({ error: "pdfUrl required" }); return; }
  const [candidate] = await db.update(candidatesTable).set({ psychometricPdfUrl: pdfUrl }).where(eq(candidatesTable.id, id)).returning();
  if (!candidate) { res.status(404).json({ error: "Candidate not found" }); return; }
  const [enriched] = await enrichCandidates([candidate]);
  res.json(enriched);
});

export default router;
