import { pgTable, serial, timestamp, integer, real, boolean } from "drizzle-orm/pg-core";

export const rankingsTable = pgTable("rankings", {
  id: serial("id").primaryKey(),
  candidateId: integer("candidate_id").notNull(),
  programId: integer("program_id").notNull(),
  examId: integer("exam_id").notNull(),
  rank: integer("rank").notNull(),
  mcqScore: real("mcq_score"),
  interviewScore: real("interview_score"),
  totalScore: real("total_score"),
  seatAllocated: boolean("seat_allocated").notNull().default(false),
  offerLetterIssued: boolean("offer_letter_issued").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});
