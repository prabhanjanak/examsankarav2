import { Router, type IRouter } from "express";
import { db, examSessionsTable, examCandidatesTable, questionsTable, examsTable, candidatesTable, proctoringAlertsTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

router.post("/sessions/start", requireAuth, async (req, res): Promise<void> => {
  const candidateId = req.session.candidateId;
  if (!candidateId) { res.status(403).json({ error: "Student session required" }); return; }

  const existing = await db.select().from(examSessionsTable).where(eq(examSessionsTable.candidateId, candidateId));
  const activeSession = existing.find(s => s.status === "active");
  if (activeSession) {
    const questions = await db.select().from(questionsTable).where(eq(questionsTable.examId, activeSession.examId));
    const orderedIds = JSON.parse(activeSession.questionOrder) as number[];
    const questionMap = new Map(questions.map(q => [q.id, q]));
    const shuffledQuestions = orderedIds.map(id => {
      const q = questionMap.get(id);
      if (!q) return null;
      return { id: q.id, text: q.text, optionA: q.optionA, optionB: q.optionB, optionC: q.optionC, optionD: q.optionD, marks: q.marks, order: q.order };
    }).filter(Boolean);

    const [exam] = await db.select().from(examsTable).where(eq(examsTable.id, activeSession.examId));
    res.json({
      sessionId: activeSession.id,
      examId: activeSession.examId,
      durationMinutes: exam?.durationMinutes ?? 60,
      startedAt: activeSession.startedAt.toISOString(),
      questions: shuffledQuestions,
    });
    return;
  }

  const submittedSession = existing.find(s => s.status === "submitted" || s.status === "auto_submitted");
  if (submittedSession) { res.status(403).json({ error: "Exam already submitted" }); return; }

  const [examCandidate] = await db.select().from(examCandidatesTable).where(eq(examCandidatesTable.candidateId, candidateId));
  if (!examCandidate) { res.status(403).json({ error: "Not assigned to any exam" }); return; }

  const [exam] = await db.select().from(examsTable).where(eq(examsTable.id, examCandidate.examId));
  if (!exam) { res.status(404).json({ error: "Exam not found" }); return; }

  const questions = await db.select().from(questionsTable).where(eq(questionsTable.examId, exam.id));
  if (!questions.length) { res.status(400).json({ error: "No questions found for exam" }); return; }

  const shuffled = shuffle(questions);
  const questionOrder = JSON.stringify(shuffled.map(q => q.id));

  const [session] = await db.insert(examSessionsTable).values({
    examId: exam.id,
    candidateId,
    status: "active",
    questionOrder,
    answers: "{}",
  }).returning();

  await db.update(examCandidatesTable).set({ status: "started" }).where(eq(examCandidatesTable.candidateId, candidateId));

  res.json({
    sessionId: session.id,
    examId: exam.id,
    durationMinutes: exam.durationMinutes,
    startedAt: session.startedAt.toISOString(),
    questions: shuffled.map(q => ({
      id: q.id, text: q.text, optionA: q.optionA, optionB: q.optionB, optionC: q.optionC, optionD: q.optionD,
      marks: q.marks, order: q.order,
    })),
  });
});

router.post("/sessions/submit", requireAuth, async (req, res): Promise<void> => {
  const candidateId = req.session.candidateId;
  if (!candidateId) { res.status(403).json({ error: "Student session required" }); return; }

  const [session] = await db.select().from(examSessionsTable)
    .where(eq(examSessionsTable.candidateId, candidateId));
  if (!session || session.status !== "active") {
    res.status(400).json({ error: "No active session" }); return;
  }

  const { answers } = req.body as { answers: { questionId: number; selectedOption?: string | null }[] };

  const questions = await db.select().from(questionsTable).where(eq(questionsTable.examId, session.examId));
  const qMap = new Map(questions.map(q => [q.id, q]));

  let score = 0;
  let totalMarks = 0;
  const answersMap: Record<number, string | null> = {};

  for (const a of answers) {
    const q = qMap.get(a.questionId);
    if (!q) continue;
    totalMarks += q.marks;
    answersMap[a.questionId] = a.selectedOption ?? null;
    if (a.selectedOption && a.selectedOption === q.correctOption) {
      score += q.marks;
    }
  }

  await db.update(examSessionsTable).set({
    status: "submitted",
    answers: JSON.stringify(answersMap),
    score,
    totalMarks,
    submittedAt: new Date(),
  }).where(eq(examSessionsTable.id, session.id));

  await db.update(examCandidatesTable).set({ status: "submitted" }).where(eq(examCandidatesTable.candidateId, candidateId));

  req.session.destroy(() => {});
  res.json({ success: true, score, totalMarks });
});

router.get("/sessions/status", requireAuth, async (req, res): Promise<void> => {
  const candidateId = req.session.candidateId;
  if (!candidateId) {
    res.json({ hasActiveSession: false, hasSubmitted: false }); return;
  }

  const sessions = await db.select().from(examSessionsTable).where(eq(examSessionsTable.candidateId, candidateId));
  const active = sessions.find(s => s.status === "active");
  const submitted = sessions.find(s => s.status === "submitted" || s.status === "auto_submitted");

  let durationMinutes: number | null = null;
  if (active) {
    const [exam] = await db.select({ durationMinutes: examsTable.durationMinutes }).from(examsTable).where(eq(examsTable.id, active.examId));
    durationMinutes = exam?.durationMinutes ?? null;
  }

  res.json({
    hasActiveSession: !!active,
    hasSubmitted: !!submitted,
    sessionId: active?.id ?? null,
    examId: active?.examId ?? null,
    startedAt: active?.startedAt?.toISOString() ?? null,
    durationMinutes,
  });
});

router.get("/sessions/all", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { examId } = req.query as { examId?: string };
  const sessions = await db.select().from(examSessionsTable);
  const candidates = await db.select().from(candidatesTable);
  const exams = await db.select().from(examsTable);
  const alerts = await db.select().from(proctoringAlertsTable);

  const cMap = new Map(candidates.map(c => [c.id, c]));
  const eMap = new Map(exams.map(e => [e.id, e]));

  let result = sessions;
  if (examId) {
    const eid = parseInt(examId, 10);
    result = sessions.filter(s => s.examId === eid);
  }

  res.json(result.map(s => {
    const c = cMap.get(s.candidateId);
    const e = eMap.get(s.examId);
    const alertCount = alerts.filter(a => a.sessionId === s.id).length;
    return {
      sessionId: s.id,
      candidateId: s.candidateId,
      candidateName: c?.name ?? "",
      registrationNumber: c?.registrationNumber ?? "",
      examId: s.examId,
      examTitle: e?.title ?? "",
      status: s.status,
      score: s.score ?? null,
      totalMarks: s.totalMarks ?? null,
      alertCount,
      startedAt: s.startedAt.toISOString(),
      submittedAt: s.submittedAt?.toISOString() ?? null,
    };
  }));
});

export default router;
