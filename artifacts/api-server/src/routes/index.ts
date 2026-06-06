import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import workspacesRouter from "./workspaces";
import projectsRouter from "./projects";
import tasksRouter from "./tasks";
import sprintsRouter from "./sprints";
import goalsRouter from "./goals";
import notificationsRouter from "./notifications";
import dashboardRouter from "./dashboard";
import aiRouter from "./ai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(workspacesRouter);
router.use(projectsRouter);
router.use(tasksRouter);
router.use(sprintsRouter);
router.use(goalsRouter);
router.use(notificationsRouter);
router.use(dashboardRouter);
router.use(aiRouter);

export default router;
