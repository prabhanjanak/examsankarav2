import { Router, type IRouter } from "express";
import { db, rankingsTable, candidatesTable, programsTable, examSessionsTable, interviewMarksTable, panelCandidatesTable, interviewPanelsTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/rankings", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { programId } = req.query as { programId: string };
  if (!programId) { res.status(400).json({ error: "programId required" }); return; }

  const rankings = await db.select().from(rankingsTable)
    .where(eq(rankingsTable.programId, parseInt(programId, 10)))
    .orderBy(rankingsTable.rank);

  const candidates = await db.select().from(candidatesTable);
  const programs = await db.select().from(programsTable);
  const cMap = new Map(candidates.map(c => [c.id, c]));
  const pMap = new Map(programs.map(p => [p.id, p.name]));

  res.json(rankings.map(r => ({
    rank: r.rank,
    candidateId: r.candidateId,
    name: cMap.get(r.candidateId)?.name ?? "",
    registrationNumber: cMap.get(r.candidateId)?.registrationNumber ?? "",
    programId: r.programId,
    programName: pMap.get(r.programId) ?? "Unknown",
    mcqScore: r.mcqScore ?? null,
    interviewScore: r.interviewScore ?? null,
    totalScore: r.totalScore ?? null,
    seatAllocated: r.seatAllocated,
    offerLetterIssued: r.offerLetterIssued,
  })));
});

router.post("/rankings/generate", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { programId, examId } = req.body as { programId: number; examId: number };
  if (!programId || !examId) { res.status(400).json({ error: "programId and examId required" }); return; }

  const sessions = await db.select().from(examSessionsTable).where(eq(examSessionsTable.examId, examId));
  const panels = await db.select().from(interviewPanelsTable).where(eq(interviewPanelsTable.programId, programId));
  const panelIds = panels.map(p => p.id);
  const marks = panelIds.length
    ? await db.select().from(interviewMarksTable).where(inArray(interviewMarksTable.panelId, panelIds))
    : [];

  const candidateIds = [...new Set(sessions.map(s => s.candidateId))];
  const candidates = await db.select().from(candidatesTable).where(inArray(candidatesTable.id, candidateIds));

  type RankEntry = { candidateId: number; mcqScore: number | null; interviewScore: number | null; totalScore: number | null };
  const rankData: RankEntry[] = candidates.map(c => {
    const session = sessions.find(s => s.candidateId === c.id);
    const mcq = session?.score ?? null;
    const total_marks = session?.totalMarks ?? null;
    const mcqPercent = mcq != null && total_marks ? (mcq / total_marks) * 100 : null;

    const cMarks = marks.filter(m => m.candidateId === c.id);
    const interviewScore = cMarks.length
      ? cMarks.reduce((sum, m) => sum + m.marks, 0) / cMarks.length
      : null;

    const total = (mcqPercent != null ? mcqPercent * 0.6 : 0) + (interviewScore != null ? interviewScore * 0.4 : 0);

    return {
      candidateId: c.id,
      mcqScore: mcq,
      interviewScore,
      totalScore: total,
    };
  });

  rankData.sort((a, b) => (b.totalScore ?? 0) - (a.totalScore ?? 0));

  await db.delete(rankingsTable).where(and(eq(rankingsTable.programId, programId), eq(rankingsTable.examId, examId)));

  const inserted = await Promise.all(rankData.map((r, i) =>
    db.insert(rankingsTable).values({
      candidateId: r.candidateId,
      programId,
      examId,
      rank: i + 1,
      mcqScore: r.mcqScore,
      interviewScore: r.interviewScore,
      totalScore: r.totalScore,
      seatAllocated: false,
      offerLetterIssued: false,
    }).returning()
  ));

  const programs = await db.select().from(programsTable);
  const pMap = new Map(programs.map(p => [p.id, p.name]));
  const cMap = new Map(candidates.map(c => [c.id, c]));

  res.json(inserted.flat().map(r => ({
    rank: r.rank,
    candidateId: r.candidateId,
    name: cMap.get(r.candidateId)?.name ?? "",
    registrationNumber: cMap.get(r.candidateId)?.registrationNumber ?? "",
    programId: r.programId,
    programName: pMap.get(r.programId) ?? "Unknown",
    mcqScore: r.mcqScore ?? null,
    interviewScore: r.interviewScore ?? null,
    totalScore: r.totalScore ?? null,
    seatAllocated: r.seatAllocated,
    offerLetterIssued: r.offerLetterIssued,
  })));
});

router.post("/rankings/allocate-seat", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { candidateId, programId } = req.body as { candidateId: number; programId: number };
  const [r] = await db.update(rankingsTable)
    .set({ seatAllocated: true, offerLetterIssued: true })
    .where(and(eq(rankingsTable.candidateId, candidateId), eq(rankingsTable.programId, programId)))
    .returning();
  if (!r) { res.status(404).json({ error: "Ranking not found" }); return; }
  const [c] = await db.select().from(candidatesTable).where(eq(candidatesTable.id, candidateId));
  const [p] = await db.select().from(programsTable).where(eq(programsTable.id, programId));
  res.json({
    rank: r.rank,
    candidateId: r.candidateId,
    name: c?.name ?? "",
    registrationNumber: c?.registrationNumber ?? "",
    programId: r.programId,
    programName: p?.name ?? "Unknown",
    mcqScore: r.mcqScore ?? null,
    interviewScore: r.interviewScore ?? null,
    totalScore: r.totalScore ?? null,
    seatAllocated: r.seatAllocated,
    offerLetterIssued: r.offerLetterIssued,
  });
});

router.get("/rankings/offer-letter/:candidateId", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.candidateId) ? req.params.candidateId[0] : req.params.candidateId;
  const candidateId = parseInt(raw, 10);
  const [r] = await db.select().from(rankingsTable)
    .where(and(eq(rankingsTable.candidateId, candidateId), eq(rankingsTable.offerLetterIssued, true)));
  if (!r) { res.status(404).json({ error: "No offer letter found" }); return; }
  const [c] = await db.select().from(candidatesTable).where(eq(candidatesTable.id, candidateId));
  const [p] = await db.select().from(programsTable).where(eq(programsTable.id, r.programId));
  res.json({
    candidateId: r.candidateId,
    name: c?.name ?? "",
    registrationNumber: c?.registrationNumber ?? "",
    programName: p?.name ?? "Unknown",
    rank: r.rank,
    mcqScore: r.mcqScore ?? null,
    interviewScore: r.interviewScore ?? null,
    totalScore: r.totalScore ?? null,
    issuedAt: r.updatedAt.toISOString(),
  });
});

export default router;
