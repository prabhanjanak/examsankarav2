import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";

export const proctoringAlertsTable = pgTable("proctoring_alerts", {
  id: serial("id").primaryKey(),
  candidateId: integer("candidate_id").notNull(),
  examId: integer("exam_id").notNull(),
  sessionId: integer("session_id").notNull(),
  eventType: text("event_type").notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
});

export const screenshotsTable = pgTable("screenshots", {
  id: serial("id").primaryKey(),
  candidateId: integer("candidate_id").notNull(),
  examId: integer("exam_id").notNull(),
  sessionId: integer("session_id").notNull(),
  imageUrl: text("image_url").notNull(),
  capturedAt: timestamp("captured_at", { withTimezone: true }).notNull().defaultNow(),
});
