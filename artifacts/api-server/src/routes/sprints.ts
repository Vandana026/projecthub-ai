import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, sprintsTable, tasksTable } from "@workspace/db";
import {
  ListSprintsParams,
  ListSprintsResponse,
  CreateSprintParams,
  CreateSprintBody,
  UpdateSprintParams,
  UpdateSprintBody,
  UpdateSprintResponse,
  DeleteSprintParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function enrichSprint(sprint: typeof sprintsTable.$inferSelect) {
  const tasks = await db.select().from(tasksTable).where(eq(tasksTable.sprintId, sprint.id));
  const completedTasks = tasks.filter(t => t.status === "done");
  const totalPoints = tasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0);
  const completedPoints = completedTasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0);
  return {
    ...sprint,
    taskCount: tasks.length,
    completedTaskCount: completedTasks.length,
    totalPoints,
    completedPoints,
  };
}

router.get("/workspaces/:workspaceId/sprints", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = ListSprintsParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  let sprints = await db.select().from(sprintsTable).where(eq(sprintsTable.workspaceId, params.data.workspaceId));
  const projectIdRaw = req.query.projectId;
  if (projectIdRaw) sprints = sprints.filter(s => s.projectId === Number(projectIdRaw));
  const enriched = await Promise.all(sprints.map(enrichSprint));
  res.json(ListSprintsResponse.parse(enriched));
});

router.post("/workspaces/:workspaceId/sprints", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = CreateSprintParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = CreateSprintBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  const [sprint] = await db.insert(sprintsTable).values({
    workspaceId: params.data.workspaceId,
    status: "planning",
    ...body.data,
  }).returning();
  res.status(201).json(await enrichSprint(sprint));
});

router.patch("/workspaces/:workspaceId/sprints/:sprintId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = UpdateSprintParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = UpdateSprintBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  const [sprint] = await db.update(sprintsTable).set(body.data).where(and(eq(sprintsTable.id, params.data.sprintId), eq(sprintsTable.workspaceId, params.data.workspaceId))).returning();
  if (!sprint) { res.status(404).json({ error: "Sprint not found" }); return; }
  res.json(UpdateSprintResponse.parse(await enrichSprint(sprint)));
});

router.delete("/workspaces/:workspaceId/sprints/:sprintId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = DeleteSprintParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  await db.delete(sprintsTable).where(and(eq(sprintsTable.id, params.data.sprintId), eq(sprintsTable.workspaceId, params.data.workspaceId)));
  res.sendStatus(204);
});

export default router;
