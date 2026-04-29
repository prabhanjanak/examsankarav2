import { Router, type IRouter } from "express";
import { db, interviewPanelsTable, panelCandidatesTable, interviewMarksTable, usersTable, candidatesTable, programsTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

async function panelDto(panel: typeof interviewPanelsTable.$inferSelect) {
  const [program] = await db.select({ name: programsTable.name }).from(programsTable).where(eq(programsTable.id, panel.programId));
  const doctorIds: number[] = JSON.parse(panel.doctorIds);
  const doctors = doctorIds.length
    ? await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(inArray(usersTable.id, doctorIds))
    : [];
  const [count] = await db.select().from(panelCandidatesTable).where(eq(panelCandidatesTable.panelId, panel.id));
  const all = await db.select().from(panelCandidatesTable).where(eq(panelCandidatesTable.panelId, panel.id));
  const doctorMap = new Map(doctors.map(d => [d.id, d.name]));
  return {
    id: panel.id,
    programId: panel.programId,
    programName: program?.name ?? "Unknown",
    name: panel.name,
    doctorIds,
    doctorNames: doctorIds.map(id => doctorMap.get(id) ?? "Unknown"),
    candidateCount: all.length,
    status: panel.status,
    createdAt: panel.createdAt.toISOString(),
  };
}

router.get("/interviews/panels", requireAuth, requireRole(["super_admin", "admin", "doctor"]), async (req, res): Promise<void> => {
  const { programId } = req.query as { programId?: string };
  let panels = await db.select().from(interviewPanelsTable).orderBy(interviewPanelsTable.createdAt);
  if (programId) panels = panels.filter(p => p.programId === parseInt(programId, 10));
  const dtos = await Promise.all(panels.map(panelDto));
  res.json(dtos);
});

router.post("/interviews/panels", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { programId, name, doctorIds } = req.body as { programId: number; name: string; doctorIds: number[] };
  if (!programId || !name || !doctorIds) { res.status(400).json({ error: "Missing required fields" }); return; }
  const [panel] = await db.insert(interviewPanelsTable).values({
    programId, name, doctorIds: JSON.stringify(doctorIds), status: "free",
  }).returning();
  res.status(201).json(await panelDto(panel));
});

router.patch("/interviews/panels/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { name, doctorIds, status } = req.body as { name?: string | null; doctorIds?: number[]; status?: string | null };
  const updates: Record<string, unknown> = {};
  if (name != null) updates.name = name;
  if (doctorIds) updates.doctorIds = JSON.stringify(doctorIds);
  if (status != null) updates.status = status;
  const [panel] = await db.update(interviewPanelsTable).set(updates).where(eq(interviewPanelsTable.id, id)).returning();
  if (!panel) { res.status(404).json({ error: "Panel not found" }); return; }
  res.json(await panelDto(panel));
});

router.delete("/interviews/panels/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  await db.delete(interviewPanelsTable).where(eq(interviewPanelsTable.id, id));
  res.sendStatus(204);
});

router.post("/interviews/panels/:id/assign", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const panelId = parseInt(raw, 10);
  const { candidateIds } = req.body as { candidateIds: number[] };
  if (!candidateIds?.length) { res.status(400).json({ error: "candidateIds required" }); return; }
  for (const candidateId of candidateIds) {
    const existing = await db.select().from(panelCandidatesTable)
      .where(and(eq(panelCandidatesTable.panelId, panelId), eq(panelCandidatesTable.candidateId, candidateId)));
    if (!existing.length) {
      await db.insert(panelCandidatesTable).values({ panelId, candidateId });
    }
  }
  res.json({ success: true });
});

router.get("/interviews/marks", requireAuth, requireRole(["super_admin", "admin", "doctor"]), async (req, res): Promise<void> => {
  const { panelId, candidateId } = req.query as { panelId?: string; candidateId?: string };
  let marks = await db.select().from(interviewMarksTable);
  if (panelId) marks = marks.filter(m => m.panelId === parseInt(panelId, 10));
  if (candidateId) marks = marks.filter(m => m.candidateId === parseInt(candidateId, 10));
  const doctors = await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable);
  const dMap = new Map(doctors.map(d => [d.id, d.name]));
  res.json(marks.map(m => ({
    id: m.id, panelId: m.panelId, candidateId: m.candidateId,
    doctorId: m.doctorId, doctorName: dMap.get(m.doctorId) ?? "Unknown",
    marks: m.marks, remarks: m.remarks ?? null,
    createdAt: m.createdAt.toISOString(),
  })));
});

router.post("/interviews/marks", requireAuth, requireRole(["super_admin", "admin", "doctor"]), async (req, res): Promise<void> => {
  const doctorId = req.session.userId;
  if (!doctorId) { res.status(401).json({ error: "Not authenticated" }); return; }
  const { panelId, candidateId, marks, remarks } = req.body as { panelId: number; candidateId: number; marks: number; remarks?: string | null };
  if (!panelId || !candidateId || marks == null) { res.status(400).json({ error: "Missing required fields" }); return; }
  const [mark] = await db.insert(interviewMarksTable).values({ panelId, candidateId, doctorId, marks, remarks: remarks ?? null }).returning();
  const [doctor] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, doctorId));
  res.status(201).json({
    id: mark.id, panelId: mark.panelId, candidateId: mark.candidateId,
    doctorId: mark.doctorId, doctorName: doctor?.name ?? "Unknown",
    marks: mark.marks, remarks: mark.remarks ?? null,
    createdAt: mark.createdAt.toISOString(),
  });
});

router.put("/interviews/marks", requireAuth, requireRole(["super_admin", "admin", "doctor"]), async (req, res): Promise<void> => {
  const doctorId = req.session.userId;
  if (!doctorId) { res.status(401).json({ error: "Not authenticated" }); return; }
  const { panelId, candidateId, marks, remarks } = req.body as { panelId: number; candidateId: number; marks: number; remarks?: string | null };
  const existing = await db.select().from(interviewMarksTable)
    .where(and(eq(interviewMarksTable.panelId, panelId), eq(interviewMarksTable.candidateId, candidateId), eq(interviewMarksTable.doctorId, doctorId)));
  let mark;
  if (existing.length) {
    [mark] = await db.update(interviewMarksTable).set({ marks, remarks: remarks ?? null })
      .where(eq(interviewMarksTable.id, existing[0].id)).returning();
  } else {
    [mark] = await db.insert(interviewMarksTable).values({ panelId, candidateId, doctorId, marks, remarks: remarks ?? null }).returning();
  }
  const [doctor] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, doctorId));
  res.json({
    id: mark!.id, panelId: mark!.panelId, candidateId: mark!.candidateId,
    doctorId: mark!.doctorId, doctorName: doctor?.name ?? "Unknown",
    marks: mark!.marks, remarks: mark!.remarks ?? null,
    createdAt: mark!.createdAt.toISOString(),
  });
});

router.get("/interviews/my-candidates", requireAuth, requireRole(["doctor"]), async (req, res): Promise<void> => {
  const doctorId = req.session.userId;
  if (!doctorId) { res.status(401).json({ error: "Not authenticated" }); return; }

  const panels = await db.select().from(interviewPanelsTable);
  const myPanels = panels.filter(p => {
    const ids: number[] = JSON.parse(p.doctorIds);
    return ids.includes(doctorId);
  });

  if (!myPanels.length) { res.json([]); return; }

  const panelIds = myPanels.map(p => p.id);
  const panelCandidates = await db.select().from(panelCandidatesTable)
    .where(inArray(panelCandidatesTable.panelId, panelIds));

  if (!panelCandidates.length) { res.json([]); return; }

  const candidateIds = panelCandidates.map(pc => pc.candidateId);
  const candidates = await db.select().from(candidatesTable).where(inArray(candidatesTable.id, candidateIds));
  const cMap = new Map(candidates.map(c => [c.id, c]));
  const programs = await db.select().from(programsTable);
  const pMap = new Map(programs.map(p => [p.id, p.name]));

  const myMarks = await db.select().from(interviewMarksTable)
    .where(and(inArray(interviewMarksTable.panelId, panelIds), eq(interviewMarksTable.doctorId, doctorId)));
  const marksMap = new Map(myMarks.map(m => [`${m.panelId}-${m.candidateId}`, m]));

  res.json(panelCandidates.map(pc => {
    const c = cMap.get(pc.candidateId);
    const panel = myPanels.find(p => p.id === pc.panelId);
    const mark = marksMap.get(`${pc.panelId}-${pc.candidateId}`);
    return {
      candidateId: pc.candidateId,
      name: c?.name ?? "",
      registrationNumber: c?.registrationNumber ?? "",
      programName: pMap.get(panel?.programId ?? 0) ?? "Unknown",
      panelId: pc.panelId,
      panelName: panel?.name ?? "",
      documentsLink: c?.documentsLink ?? null,
      psychometricPdfUrl: c?.psychometricPdfUrl ?? null,
      marksGiven: mark?.marks ?? null,
      remarks: mark?.remarks ?? null,
    };
  }));
});

export default router;
