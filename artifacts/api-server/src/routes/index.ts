import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import programsRouter from "./programs";
import candidatesRouter from "./candidates";
import examsRouter from "./exams";
import questionsRouter from "./questions";
import sessionsRouter from "./sessions";
import proctoringRouter from "./proctoring";
import interviewsRouter from "./interviews";
import rankingsRouter from "./rankings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(programsRouter);
router.use(candidatesRouter);
router.use(examsRouter);
router.use(questionsRouter);
router.use(sessionsRouter);
router.use(proctoringRouter);
router.use(interviewsRouter);
router.use(rankingsRouter);

export default router;
