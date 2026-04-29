import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable, candidatesTable, examCandidatesTable, examsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "../lib/logger";

declare module "express-session" {
  interface SessionData {
    userId?: number;
    userRole?: string;
    candidateId?: number;
  }
}

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const { identifier, password, userType } = req.body as { identifier: string; password: string; userType: string };

  if (!identifier || !password || !userType) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  if (userType === "student") {
    const [candidate] = await db
      .select()
      .from(candidatesTable)
      .where(eq(candidatesTable.registrationNumber, identifier));

    if (!candidate) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const [examCandidate] = await db
      .select({ password: examCandidatesTable.password, examId: examCandidatesTable.examId, status: examCandidatesTable.status })
      .from(examCandidatesTable)
      .where(eq(examCandidatesTable.candidateId, candidate.id))
      .orderBy(examCandidatesTable.id);

    if (!examCandidate) {
      res.status(401).json({ error: "No exam assigned" });
      return;
    }

    if (examCandidate.password !== password) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    req.session.candidateId = candidate.id;
    req.session.userRole = "student";

    res.json({
      user: {
        id: candidate.id,
        name: candidate.name,
        email: candidate.email ?? null,
        role: "student",
        registrationNumber: candidate.registrationNumber,
        requiresPasswordChange: false,
      },
      requiresPasswordChange: false,
    });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, identifier));

  if (!user || !user.isActive) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  req.session.userId = user.id;
  req.session.userRole = user.role;

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      registrationNumber: null,
      requiresPasswordChange: user.requiresPasswordChange,
    },
    requiresPasswordChange: user.requiresPasswordChange,
  });
});

router.post("/auth/logout", (req, res): void => {
  req.session.destroy(() => {});
  res.json({ success: true });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  if (req.session.userRole === "student" && req.session.candidateId) {
    const [candidate] = await db
      .select()
      .from(candidatesTable)
      .where(eq(candidatesTable.id, req.session.candidateId));

    if (!candidate) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    res.json({
      id: candidate.id,
      name: candidate.name,
      email: candidate.email ?? null,
      role: "student",
      registrationNumber: candidate.registrationNumber,
      requiresPasswordChange: false,
    });
    return;
  }

  if (!req.session.userId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.session.userId));
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    registrationNumber: null,
    requiresPasswordChange: user.requiresPasswordChange,
  });
});

router.post("/auth/change-password", async (req, res): Promise<void> => {
  if (!req.session.userId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.session.userId));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    res.status(400).json({ error: "Current password is incorrect" });
    return;
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await db
    .update(usersTable)
    .set({ passwordHash: newHash, requiresPasswordChange: false })
    .where(eq(usersTable.id, req.session.userId));

  res.json({ success: true });
});

export default router;
