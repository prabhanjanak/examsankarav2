import { Router, type IRouter } from "express";
import { db, questionsTable } from "@workspace/db";
import { eq, and, count } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

function qDto(q: typeof questionsTable.$inferSelect) {
  return {
    id: q.id, examId: q.examId, text: q.text,
    optionA: q.optionA, optionB: q.optionB, optionC: q.optionC, optionD: q.optionD,
    correctOption: q.correctOption, marks: q.marks, order: q.order,
  };
}

router.get("/questions", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { examId } = req.query as { examId: string };
  if (!examId) { res.status(400).json({ error: "examId required" }); return; }
  const questions = await db.select().from(questionsTable).where(eq(questionsTable.examId, parseInt(examId, 10))).orderBy(questionsTable.order);
  res.json(questions.map(qDto));
});

router.post("/questions", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { examId, text, optionA, optionB, optionC, optionD, correctOption, marks } = req.body as {
    examId: number; text: string; optionA: string; optionB: string; optionC: string; optionD: string;
    correctOption: string; marks: number;
  };
  if (!examId || !text || !optionA || !optionB || !optionC || !optionD || !correctOption || !marks) {
    res.status(400).json({ error: "Missing required fields" }); return;
  }
  const [countRes] = await db.select({ count: count() }).from(questionsTable).where(eq(questionsTable.examId, examId));
  const order = Number(countRes?.count ?? 0);
  const [q] = await db.insert(questionsTable).values({ examId, text, optionA, optionB, optionC, optionD, correctOption, marks, order }).returning();
  res.status(201).json(qDto(q));
});

router.patch("/questions/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { text, optionA, optionB, optionC, optionD, correctOption, marks } = req.body as {
    text?: string | null; optionA?: string | null; optionB?: string | null; optionC?: string | null;
    optionD?: string | null; correctOption?: string | null; marks?: number | null;
  };
  const updates: Record<string, unknown> = {};
  if (text != null) updates.text = text;
  if (optionA != null) updates.optionA = optionA;
  if (optionB != null) updates.optionB = optionB;
  if (optionC != null) updates.optionC = optionC;
  if (optionD != null) updates.optionD = optionD;
  if (correctOption != null) updates.correctOption = correctOption;
  if (marks != null) updates.marks = marks;
  const [q] = await db.update(questionsTable).set(updates).where(eq(questionsTable.id, id)).returning();
  if (!q) { res.status(404).json({ error: "Question not found" }); return; }
  res.json(qDto(q));
});

router.delete("/questions/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  await db.delete(questionsTable).where(eq(questionsTable.id, id));
  res.sendStatus(204);
});

export default router;
