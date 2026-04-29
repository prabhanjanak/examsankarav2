import { Router, type IRouter } from "express";
import { db, examsTable, examCandidatesTable, candidatesTable, programsTable, questionsTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

async function examDto(exam: typeof examsTable.$inferSelect) {
  const [program] = await db.select({ name: programsTable.name }).from(programsTable).where(eq(programsTable.id, exam.programId));
  const [qCount] = await db.select({ count: count() }).from(questionsTable).where(eq(questionsTable.examId, exam.id));
  const [cCount] = await db.select({ count: count() }).from(examCandidatesTable).where(eq(examCandidatesTable.examId, exam.id));
  return {
    id: exam.id,
    programId: exam.programId,
    programName: program?.name ?? "Unknown",
    title: exam.title,
    date: exam.date,
    startTime: exam.startTime,
    durationMinutes: exam.durationMinutes,
    classroom: exam.classroom ?? null,
    batch: exam.batch ?? null,
    status: exam.status,
    questionCount: Number(qCount?.count ?? 0),
    candidateCount: Number(cCount?.count ?? 0),
    createdAt: exam.createdAt.toISOString(),
  };
}

router.get("/exams", requireAuth, requireRole(["super_admin", "admin"]), async (_req, res): Promise<void> => {
  const exams = await db.select().from(examsTable).orderBy(examsTable.date);
  const dtos = await Promise.all(exams.map(examDto));
  res.json(dtos);
});

router.post("/exams", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { programId, title, date, startTime, durationMinutes, classroom, batch } = req.body as {
    programId: number; title: string; date: string; startTime: string; durationMinutes: number; classroom?: string | null; batch?: string | null;
  };
  if (!programId || !title || !date || !startTime || !durationMinutes) {
    res.status(400).json({ error: "Missing required fields" }); return;
  }
  const [exam] = await db.insert(examsTable).values({
    programId, title, date, startTime, durationMinutes,
    classroom: classroom ?? null, batch: batch ?? null, status: "draft",
  }).returning();
  res.status(201).json(await examDto(exam));
});

router.get("/exams/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [exam] = await db.select().from(examsTable).where(eq(examsTable.id, id));
  if (!exam) { res.status(404).json({ error: "Exam not found" }); return; }
  res.json(await examDto(exam));
});

router.patch("/exams/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { title, date, startTime, durationMinutes, classroom, batch, status } = req.body as {
    title?: string | null; date?: string | null; startTime?: string | null; durationMinutes?: number | null;
    classroom?: string | null; batch?: string | null; status?: string | null;
  };
  const updates: Record<string, unknown> = {};
  if (title != null) updates.title = title;
  if (date != null) updates.date = date;
  if (startTime != null) updates.startTime = startTime;
  if (durationMinutes != null) updates.durationMinutes = durationMinutes;
  if (classroom !== undefined) updates.classroom = classroom;
  if (batch !== undefined) updates.batch = batch;
  if (status != null) updates.status = status;
  const [exam] = await db.update(examsTable).set(updates).where(eq(examsTable.id, id)).returning();
  if (!exam) { res.status(404).json({ error: "Exam not found" }); return; }
  res.json(await examDto(exam));
});

router.delete("/exams/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  await db.delete(examsTable).where(eq(examsTable.id, id));
  res.sendStatus(204);
});

router.post("/exams/:id/assign-candidates", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const examId = parseInt(raw, 10);
  const { candidateIds } = req.body as { candidateIds: number[] };
  if (!candidateIds?.length) { res.status(400).json({ error: "candidateIds required" }); return; }

  for (const candidateId of candidateIds) {
    const existing = await db.select().from(examCandidatesTable)
      .where(eq(examCandidatesTable.examId, examId));
    const alreadyAssigned = existing.find(e => e.candidateId === candidateId);
    if (!alreadyAssigned) {
      const password = String(100000 + Math.floor(Math.random() * 900000));
      await db.insert(examCandidatesTable).values({ examId, candidateId, password, status: "assigned" });
    }
  }
  res.json({ success: true });
});

router.get("/exams/:id/candidates", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const ecs = await db.select().from(examCandidatesTable).where(eq(examCandidatesTable.examId, id));
  if (!ecs.length) { res.json([]); return; }
  const candidates = await db.select().from(candidatesTable);
  const candidateMap = new Map(candidates.map(c => [c.id, c]));
  res.json(ecs.map(ec => {
    const c = candidateMap.get(ec.candidateId);
    return {
      candidateId: ec.candidateId,
      registrationNumber: c?.registrationNumber ?? "",
      name: c?.name ?? "",
      status: ec.status,
      password: ec.password,
      submittedAt: null,
    };
  }));
});

export default router;
