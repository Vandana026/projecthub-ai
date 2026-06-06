import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, tasksTable, taskCommentsTable, usersTable, activityLogsTable } from "@workspace/db";
import {
  ListTasksParams,
  ListTasksResponse,
  CreateTaskParams,
  CreateTaskBody,
  GetTaskParams,
  GetTaskResponse,
  UpdateTaskParams,
  UpdateTaskBody,
  UpdateTaskResponse,
  DeleteTaskParams,
  ListTaskCommentsParams,
  ListTaskCommentsResponse,
  CreateTaskCommentParams,
  CreateTaskCommentBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function enrichTask(task: typeof tasksTable.$inferSelect) {
  const [assignee] = task.assigneeId
    ? await db.select().from(usersTable).where(eq(usersTable.id, task.assigneeId))
    : [null];
  const commentCount = (await db.select().from(taskCommentsTable).where(eq(taskCommentsTable.taskId, task.id))).length;
  const subtaskCount = (await db.select().from(tasksTable).where(eq(tasksTable.parentTaskId, task.id))).length;
  return {
    ...task,
    assigneeName: assignee ? `${assignee.firstName ?? ""} ${assignee.lastName ?? ""}`.trim() || assignee.email || null : null,
    assigneeAvatarUrl: assignee?.profileImageUrl ?? null,
    commentCount,
    subtaskCount,
    labels: task.labels ?? [],
  };
}

router.get("/workspaces/:workspaceId/tasks", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = ListTasksParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const { workspaceId } = params.data;

  const projectIdRaw = req.query.projectId;
  const sprintIdRaw = req.query.sprintId;
  const statusRaw = req.query.status;
  const assigneeIdRaw = req.query.assigneeId;

  let tasks = await db.select().from(tasksTable).where(eq(tasksTable.workspaceId, workspaceId));
  if (projectIdRaw) tasks = tasks.filter(t => t.projectId === Number(projectIdRaw));
  if (sprintIdRaw) tasks = tasks.filter(t => t.sprintId === Number(sprintIdRaw));
  if (statusRaw) tasks = tasks.filter(t => t.status === String(statusRaw));
  if (assigneeIdRaw) tasks = tasks.filter(t => t.assigneeId === String(assigneeIdRaw));

  const enriched = await Promise.all(tasks.map(enrichTask));
  res.json(ListTasksResponse.parse(enriched));
});

router.post("/workspaces/:workspaceId/tasks", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = CreateTaskParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = CreateTaskBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const maxPos = await db.select().from(tasksTable).where(eq(tasksTable.workspaceId, params.data.workspaceId));
  const position = maxPos.length;

  const [task] = await db.insert(tasksTable).values({
    workspaceId: params.data.workspaceId,
    reporterId: req.user.id,
    status: "todo",
    priority: "medium",
    type: "task",
    position,
    labels: [],
    ...body.data,
  }).returning();

  await db.insert(activityLogsTable).values({
    workspaceId: params.data.workspaceId,
    type: "task_created",
    message: `Task "${task.title}" was created`,
    actorId: req.user.id,
    taskId: task.id,
  });

  res.status(201).json(GetTaskResponse.parse(await enrichTask(task)));
});

router.get("/workspaces/:workspaceId/tasks/:taskId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = GetTaskParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [task] = await db.select().from(tasksTable).where(and(eq(tasksTable.id, params.data.taskId), eq(tasksTable.workspaceId, params.data.workspaceId)));
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }
  res.json(GetTaskResponse.parse(await enrichTask(task)));
});

router.patch("/workspaces/:workspaceId/tasks/:taskId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = UpdateTaskParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = UpdateTaskBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const [task] = await db.update(tasksTable).set(body.data).where(and(eq(tasksTable.id, params.data.taskId), eq(tasksTable.workspaceId, params.data.workspaceId))).returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }

  await db.insert(activityLogsTable).values({
    workspaceId: params.data.workspaceId,
    type: "task_updated",
    message: `Task "${task.title}" was updated`,
    actorId: req.user.id,
    taskId: task.id,
  });

  res.json(UpdateTaskResponse.parse(await enrichTask(task)));
});

router.delete("/workspaces/:workspaceId/tasks/:taskId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = DeleteTaskParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  await db.delete(tasksTable).where(and(eq(tasksTable.id, params.data.taskId), eq(tasksTable.workspaceId, params.data.workspaceId)));
  res.sendStatus(204);
});

router.get("/workspaces/:workspaceId/tasks/:taskId/comments", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = ListTaskCommentsParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const comments = await db
    .select({
      id: taskCommentsTable.id,
      taskId: taskCommentsTable.taskId,
      authorId: taskCommentsTable.authorId,
      content: taskCommentsTable.content,
      createdAt: taskCommentsTable.createdAt,
      updatedAt: taskCommentsTable.updatedAt,
      authorName: usersTable.firstName,
      authorAvatarUrl: usersTable.profileImageUrl,
    })
    .from(taskCommentsTable)
    .leftJoin(usersTable, eq(taskCommentsTable.authorId, usersTable.id))
    .where(eq(taskCommentsTable.taskId, params.data.taskId));
  res.json(ListTaskCommentsResponse.parse(comments));
});

router.post("/workspaces/:workspaceId/tasks/:taskId/comments", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = CreateTaskCommentParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = CreateTaskCommentBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const [comment] = await db.insert(taskCommentsTable).values({
    taskId: params.data.taskId,
    authorId: req.user.id,
    content: body.data.content,
  }).returning();

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user.id));
  res.status(201).json({
    ...comment,
    authorName: user ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email || null : null,
    authorAvatarUrl: user?.profileImageUrl ?? null,
  });
});

export default router;
