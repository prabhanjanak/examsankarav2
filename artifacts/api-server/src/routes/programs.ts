import { Router, type IRouter } from "express";
import { db, programsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

function toDto(p: typeof programsTable.$inferSelect) {
  return {
    id: p.id, name: p.name, description: p.description ?? null,
    seats: p.seats, isActive: p.isActive, createdAt: p.createdAt.toISOString(),
  };
}

router.get("/programs", requireAuth, async (_req, res): Promise<void> => {
  const programs = await db.select().from(programsTable).orderBy(programsTable.name);
  res.json(programs.map(toDto));
});

router.post("/programs", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const { name, description, seats } = req.body as { name: string; description?: string | null; seats: number };
  if (!name || !seats) { res.status(400).json({ error: "Missing required fields" }); return; }
  const [p] = await db.insert(programsTable).values({ name, description: description ?? null, seats }).returning();
  res.status(201).json(toDto(p));
});

router.patch("/programs/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { name, description, seats } = req.body as { name?: string; description?: string | null; seats?: number };
  const updates: Partial<{ name: string; description: string | null; seats: number }> = {};
  if (name != null) updates.name = name;
  if (description !== undefined) updates.description = description;
  if (seats != null) updates.seats = seats;
  const [p] = await db.update(programsTable).set(updates).where(eq(programsTable.id, id)).returning();
  if (!p) { res.status(404).json({ error: "Program not found" }); return; }
  res.json(toDto(p));
});

router.delete("/programs/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  await db.delete(programsTable).where(eq(programsTable.id, id));
  res.sendStatus(204);
});

export default router;
