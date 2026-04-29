import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/users", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const users = await db.select().from(usersTable).orderBy(usersTable.createdAt);
  res.json(users.map(u => ({
    id: u.id,
    salutation: u.salutation ?? null,
    name: u.name,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    requiresPasswordChange: u.requiresPasswordChange,
    createdAt: u.createdAt.toISOString(),
  })));
});

router.post("/users", requireAuth, requireRole(["super_admin"]), async (req, res): Promise<void> => {
  const { salutation, name, email, role, password } = req.body as {
    salutation?: string; name: string; email: string; role: string; password: string;
  };

  if (!name || !email || !role || !password) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const [user] = await db.insert(usersTable).values({
    salutation: salutation ?? null,
    name,
    email,
    role,
    passwordHash,
    requiresPasswordChange: true,
    isActive: true,
  }).returning();

  res.status(201).json({
    id: user.id,
    salutation: user.salutation ?? null,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    requiresPasswordChange: user.requiresPasswordChange,
    createdAt: user.createdAt.toISOString(),
  });
});

router.get("/users/:id", requireAuth, requireRole(["super_admin", "admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json({
    id: user.id, salutation: user.salutation ?? null, name: user.name, email: user.email,
    role: user.role, isActive: user.isActive, requiresPasswordChange: user.requiresPasswordChange,
    createdAt: user.createdAt.toISOString(),
  });
});

router.patch("/users/:id", requireAuth, requireRole(["super_admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { salutation, name, email, role, isActive } = req.body as {
    salutation?: string | null; name?: string | null; email?: string | null; role?: string | null; isActive?: boolean | null;
  };

  const updates: Partial<{ salutation: string | null; name: string; email: string; role: string; isActive: boolean }> = {};
  if (salutation !== undefined) updates.salutation = salutation;
  if (name != null) updates.name = name;
  if (email != null) updates.email = email;
  if (role != null) updates.role = role;
  if (isActive != null) updates.isActive = isActive;

  const [user] = await db.update(usersTable).set(updates).where(eq(usersTable.id, id)).returning();
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json({
    id: user.id, salutation: user.salutation ?? null, name: user.name, email: user.email,
    role: user.role, isActive: user.isActive, requiresPasswordChange: user.requiresPasswordChange,
    createdAt: user.createdAt.toISOString(),
  });
});

router.delete("/users/:id", requireAuth, requireRole(["super_admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  await db.delete(usersTable).where(eq(usersTable.id, id));
  res.sendStatus(204);
});

router.post("/users/:id/reset-password", requireAuth, requireRole(["super_admin"]), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { newPassword } = req.body as { newPassword: string };
  if (!newPassword) { res.status(400).json({ error: "New password required" }); return; }
  const hash = await bcrypt.hash(newPassword, 10);
  await db.update(usersTable).set({ passwordHash: hash, requiresPasswordChange: true }).where(eq(usersTable.id, id));
  res.json({ success: true });
});

export default router;
