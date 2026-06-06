import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, projectsTable, tasksTable, workspaceMembersTable, activityLogsTable } from "@workspace/db";
import {
  ListProjectsParams,
  ListProjectsResponse,
  CreateProjectParams,
  CreateProjectBody,
  GetProjectParams,
  GetProjectResponse,
  UpdateProjectParams,
  UpdateProjectBody,
  UpdateProjectResponse,
  DeleteProjectParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function enrichProject(project: typeof projectsTable.$inferSelect) {
  const tasks = await db.select().from(tasksTable).where(eq(tasksTable.projectId, project.id));
  const completedTasks = tasks.filter(t => t.status === "done");
  return {
    ...project,
    taskCount: tasks.length,
    completedTaskCount: completedTasks.length,
    memberCount: 0,
  };
}

router.get("/workspaces/:workspaceId/projects", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = ListProjectsParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const projects = await db.select().from(projectsTable).where(eq(projectsTable.workspaceId, params.data.workspaceId));
  const enriched = await Promise.all(projects.map(enrichProject));
  res.json(ListProjectsResponse.parse(enriched));
});

router.post("/workspaces/:workspaceId/projects", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = CreateProjectParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = CreateProjectBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const [project] = await db.insert(projectsTable).values({
    workspaceId: params.data.workspaceId,
    ownerId: req.user.id,
    status: "active",
    ...body.data,
  }).returning();

  await db.insert(activityLogsTable).values({
    workspaceId: params.data.workspaceId,
    type: "project_created",
    message: `Project "${project.name}" was created`,
    actorId: req.user.id,
    projectId: project.id,
  });

  res.status(201).json(GetProjectResponse.parse(await enrichProject(project)));
});

router.get("/workspaces/:workspaceId/projects/:projectId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = GetProjectParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [project] = await db.select().from(projectsTable).where(and(eq(projectsTable.id, params.data.projectId), eq(projectsTable.workspaceId, params.data.workspaceId)));
  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  res.json(GetProjectResponse.parse(await enrichProject(project)));
});

router.patch("/workspaces/:workspaceId/projects/:projectId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = UpdateProjectParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = UpdateProjectBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  const [project] = await db.update(projectsTable).set(body.data).where(and(eq(projectsTable.id, params.data.projectId), eq(projectsTable.workspaceId, params.data.workspaceId))).returning();
  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  res.json(UpdateProjectResponse.parse(await enrichProject(project)));
});

router.delete("/workspaces/:workspaceId/projects/:projectId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = DeleteProjectParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  await db.delete(projectsTable).where(and(eq(projectsTable.id, params.data.projectId), eq(projectsTable.workspaceId, params.data.workspaceId)));
  res.sendStatus(204);
});

export default router;
