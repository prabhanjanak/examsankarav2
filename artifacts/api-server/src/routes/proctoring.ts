import { Router, type IRouter } from "express";
import { db, proctoringAlertsTable, screenshotsTable, examSessionsTable, candidatesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";
import path from "path";
import fs from "fs";

const router: IRouter = Router();

router.post("/proctoring/alert", requireAuth, async (req, res): Promise<void> => {
  const candidateId = req.session.candidateId;
  if (!candidateId) { res.status(403).json({ error: "Student session required" }); return; }

  const { eventType } = req.body as { eventType: string };
  const [session] = await db.select().from(examSessionsTable)
    .where(eq(examSessionsTable.candidateId, candidateId));
  if (!session) { res.status(404).json({ error: "No active session" }); return; }

  await db.insert(proctoringAlertsTable).values({
    candidateId,
    examId: session.examId,
    sessionId: session.id,
    eventType,
  });
  res.status(201).json({ success: true });
});

router.post("/proctoring/screenshot", requireAuth, async (req, res): Promise<void> => {
  const candidateId = req.session.candidateId;
  if (!candidateId) { res.status(403).json({ error: "Student session required" }); return; }

  const { imageBase64 } = req.body as { imageBase64: string };
  const [session] = await db.select().from(examSessionsTable)
    .where(eq(examSessionsTable.candidateId, candidateId));
  if (!session) { res.status(404).json({ error: "No active session" }); return; }

  const imageUrl = `data:image/png;base64,${imageBase64.replace(/^data:image\/\w+;base64,/, "")}`;

  await db.insert(screenshotsTable).values({
    candidateId,
    examId: session.examId,
    sessionId: session.id,
    imageUrl,
  });
  res.status(201).json({ success: true });
});

router.get("/proctoring/alerts", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { examId, candidateId } = req.query as { examId?: string; candidateId?: string };
  let alerts = await db.select().from(proctoringAlertsTable).orderBy(proctoringAlertsTable.timestamp);
  if (examId) alerts = alerts.filter(a => a.examId === parseInt(examId, 10));
  if (candidateId) alerts = alerts.filter(a => a.candidateId === parseInt(candidateId, 10));

  const candidates = await db.select({ id: candidatesTable.id, name: candidatesTable.name }).from(candidatesTable);
  const cMap = new Map(candidates.map(c => [c.id, c.name]));

  res.json(alerts.map(a => ({
    id: a.id,
    candidateId: a.candidateId,
    candidateName: cMap.get(a.candidateId) ?? "",
    examId: a.examId,
    eventType: a.eventType,
    timestamp: a.timestamp.toISOString(),
  })));
});

router.get("/proctoring/screenshots", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { candidateId } = req.query as { candidateId: string };
  if (!candidateId) { res.status(400).json({ error: "candidateId required" }); return; }
  const screenshots = await db.select().from(screenshotsTable)
    .where(eq(screenshotsTable.candidateId, parseInt(candidateId, 10)));
  res.json(screenshots.map(s => ({
    id: s.id,
    candidateId: s.candidateId,
    imageUrl: s.imageUrl,
    capturedAt: s.capturedAt.toISOString(),
  })));
});

export default router;
