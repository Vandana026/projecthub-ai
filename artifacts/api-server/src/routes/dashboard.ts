import { Router, type IRouter } from "express";
import { eq, and, lt } from "drizzle-orm";
import { db, tasksTable, projectsTable, sprintsTable, workspaceMembersTable, activityLogsTable, usersTable } from "@workspace/db";
import {
  GetDashboardStatsParams,
  GetDashboardStatsResponse,
  ListActivityParams,
  ListActivityResponse,
  GetBurndownParams,
  GetBurndownResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/workspaces/:workspaceId/dashboard", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = GetDashboardStatsParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const { workspaceId } = params.data;

  const [projects, tasks, sprints, members] = await Promise.all([
    db.select().from(projectsTable).where(eq(projectsTable.workspaceId, workspaceId)),
    db.select().from(tasksTable).where(eq(tasksTable.workspaceId, workspaceId)),
    db.select().from(sprintsTable).where(eq(sprintsTable.workspaceId, workspaceId)),
    db.select().from(workspaceMembersTable).where(eq(workspaceMembersTable.workspaceId, workspaceId)),
  ]);

  const completedTasks = tasks.filter(t => t.status === "done");
  const activeSprints = sprints.filter(s => s.status === "active");
  const now = new Date().toISOString().split("T")[0];
  const overdueTasks = tasks.filter(t => t.dueDate && t.dueDate < now && t.status !== "done");
  const myTasks = tasks.filter(t => t.assigneeId === req.user.id && t.status !== "done");

  const statusCounts = ["backlog", "todo", "in_progress", "review", "done"].map(status => ({
    status,
    count: tasks.filter(t => t.status === status).length,
  }));

  const priorityCounts = ["urgent", "high", "medium", "low"].map(priority => ({
    priority,
    count: tasks.filter(t => t.priority === priority).length,
  }));

  const sprintProgress = await Promise.all(activeSprints.slice(0, 3).map(async (sprint) => {
    const sprintTasks = tasks.filter(t => t.sprintId === sprint.id);
    const completedSprintTasks = sprintTasks.filter(t => t.status === "done");
    return {
      sprintId: sprint.id,
      name: sprint.name,
      totalPoints: sprintTasks.reduce((s, t) => s + (t.storyPoints ?? 0), 0),
      completedPoints: completedSprintTasks.reduce((s, t) => s + (t.storyPoints ?? 0), 0),
    };
  }));

  const stats = {
    projectCount: projects.length,
    taskCount: tasks.length,
    completedTaskCount: completedTasks.length,
    activeSprints: activeSprints.length,
    overdueTaskCount: overdueTasks.length,
    myTaskCount: myTasks.length,
    teamMemberCount: members.length,
    tasksByStatus: statusCounts,
    tasksByPriority: priorityCounts,
    sprintProgress,
  };

  res.json(GetDashboardStatsResponse.parse(stats));
});

router.get("/workspaces/:workspaceId/activity", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = ListActivityParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const activities = await db
    .select({
      id: activityLogsTable.id,
      type: activityLogsTable.type,
      message: activityLogsTable.message,
      actorId: activityLogsTable.actorId,
      taskId: activityLogsTable.taskId,
      projectId: activityLogsTable.projectId,
      createdAt: activityLogsTable.createdAt,
      actorName: usersTable.firstName,
      actorAvatarUrl: usersTable.profileImageUrl,
    })
    .from(activityLogsTable)
    .leftJoin(usersTable, eq(activityLogsTable.actorId, usersTable.id))
    .where(eq(activityLogsTable.workspaceId, params.data.workspaceId))
    .limit(20);

  res.json(ListActivityResponse.parse(activities));
});

router.get("/workspaces/:workspaceId/burndown", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = GetBurndownParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const { workspaceId } = params.data;

  const sprints = await db.select().from(sprintsTable).where(and(eq(sprintsTable.workspaceId, workspaceId), eq(sprintsTable.status, "active")));
  const activeSprint = sprints[0];

  if (!activeSprint || !activeSprint.startDate || !activeSprint.endDate) {
    res.json([]);
    return;
  }

  const tasks = await db.select().from(tasksTable).where(and(eq(tasksTable.workspaceId, workspaceId), eq(tasksTable.sprintId, activeSprint.id)));
  const totalPoints = tasks.reduce((s, t) => s + (t.storyPoints ?? 1), 0);

  const start = new Date(activeSprint.startDate);
  const end = new Date(activeSprint.endDate);
  const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  const points: Array<{ date: string; remaining: number; ideal: number }> = [];

  for (let i = 0; i <= days; i++) {
    const date = new Date(start);
    date.setDate(date.getDate() + i);
    const dateStr = date.toISOString().split("T")[0];
    const ideal = Math.round(totalPoints * (1 - i / days));
    const completedByDate = tasks.filter(t => t.status === "done" && t.updatedAt && t.updatedAt.toISOString().split("T")[0] <= dateStr).reduce((s, t) => s + (t.storyPoints ?? 1), 0);
    points.push({ date: dateStr, remaining: Math.max(0, totalPoints - completedByDate), ideal });
  }

  res.json(GetBurndownResponse.parse(points));
});

export default router;
