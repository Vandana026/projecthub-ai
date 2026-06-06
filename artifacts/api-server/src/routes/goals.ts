import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, goalsTable, usersTable } from "@workspace/db";
import {
  ListGoalsParams,
  ListGoalsResponse,
  CreateGoalParams,
  CreateGoalBody,
  UpdateGoalParams,
  UpdateGoalBody,
  UpdateGoalResponse,
  DeleteGoalParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function enrichGoal(goal: typeof goalsTable.$inferSelect) {
  let ownerName: string | null = null;
  if (goal.ownerId) {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, goal.ownerId));
    if (user) {
      ownerName = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email || null;
    }
  }
  return { ...goal, ownerName };
}

router.get("/workspaces/:workspaceId/goals", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = ListGoalsParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const goals = await db.select().from(goalsTable).where(eq(goalsTable.workspaceId, params.data.workspaceId));
  const enriched = await Promise.all(goals.map(enrichGoal));
  res.json(ListGoalsResponse.parse(enriched));
});

router.post("/workspaces/:workspaceId/goals", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = CreateGoalParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = CreateGoalBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  const [goal] = await db.insert(goalsTable).values({
    workspaceId: params.data.workspaceId,
    status: "on_track",
    progress: 0,
    ownerId: body.data.ownerId ?? req.user.id,
    ...body.data,
  }).returning();
  res.status(201).json(await enrichGoal(goal));
});

router.patch("/workspaces/:workspaceId/goals/:goalId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = UpdateGoalParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = UpdateGoalBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  const [goal] = await db.update(goalsTable).set(body.data).where(and(eq(goalsTable.id, params.data.goalId), eq(goalsTable.workspaceId, params.data.workspaceId))).returning();
  if (!goal) { res.status(404).json({ error: "Goal not found" }); return; }
  res.json(UpdateGoalResponse.parse(await enrichGoal(goal)));
});

router.delete("/workspaces/:workspaceId/goals/:goalId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = DeleteGoalParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  await db.delete(goalsTable).where(and(eq(goalsTable.id, params.data.goalId), eq(goalsTable.workspaceId, params.data.workspaceId)));
  res.sendStatus(204);
});

export default router;
