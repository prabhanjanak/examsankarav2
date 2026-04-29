import { pgTable, text, serial, timestamp, integer, real } from "drizzle-orm/pg-core";

export const interviewPanelsTable = pgTable("interview_panels", {
  id: serial("id").primaryKey(),
  programId: integer("program_id").notNull(),
  name: text("name").notNull(),
  doctorIds: text("doctor_ids").notNull().default("[]"),
  status: text("status").notNull().default("free"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const panelCandidatesTable = pgTable("panel_candidates", {
  id: serial("id").primaryKey(),
  panelId: integer("panel_id").notNull().references(() => interviewPanelsTable.id, { onDelete: "cascade" }),
  candidateId: integer("candidate_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const interviewMarksTable = pgTable("interview_marks", {
  id: serial("id").primaryKey(),
  panelId: integer("panel_id").notNull(),
  candidateId: integer("candidate_id").notNull(),
  doctorId: integer("doctor_id").notNull(),
  marks: real("marks").notNull(),
  remarks: text("remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});
