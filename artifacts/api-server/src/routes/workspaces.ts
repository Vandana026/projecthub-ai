import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, workspacesTable, workspaceMembersTable, usersTable } from "@workspace/db";
import {
  ListWorkspacesResponse,
  CreateWorkspaceBody,
  GetWorkspaceParams,
  GetWorkspaceResponse,
  UpdateWorkspaceParams,
  UpdateWorkspaceBody,
  UpdateWorkspaceResponse,
  DeleteWorkspaceParams,
  ListWorkspaceMembersParams,
  ListWorkspaceMembersResponse,
  InviteWorkspaceMemberParams,
  InviteWorkspaceMemberBody,
  UpdateWorkspaceMemberParams,
  UpdateWorkspaceMemberBody,
  UpdateWorkspaceMemberResponse,
  RemoveWorkspaceMemberParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/workspaces", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const userId = req.user.id;
  const memberships = await db
    .select({ workspaceId: workspaceMembersTable.workspaceId })
    .from(workspaceMembersTable)
    .where(eq(workspaceMembersTable.userId, userId));

  const workspaceIds = memberships.map((m) => m.workspaceId);
  let workspaces: typeof workspacesTable.$inferSelect[] = [];
  if (workspaceIds.length > 0) {
    const conditions = workspaceIds.map((id) => eq(workspacesTable.id, id));
    workspaces = await db.select().from(workspacesTable);
    workspaces = workspaces.filter((w) => workspaceIds.includes(w.id));
  }
  res.json(ListWorkspacesResponse.parse(workspaces));
});

router.post("/workspaces", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const parsed = CreateWorkspaceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [workspace] = await db
    .insert(workspacesTable)
    .values({ ...parsed.data, ownerId: req.user.id })
    .returning();
  await db.insert(workspaceMembersTable).values({
    workspaceId: workspace.id,
    userId: req.user.id,
    role: "owner",
  });
  res.status(201).json(GetWorkspaceResponse.parse(workspace));
});

router.get("/workspaces/:workspaceId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = GetWorkspaceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [workspace] = await db
    .select()
    .from(workspacesTable)
    .where(eq(workspacesTable.id, params.data.workspaceId));
  if (!workspace) {
    res.status(404).json({ error: "Workspace not found" });
    return;
  }
  res.json(GetWorkspaceResponse.parse(workspace));
});

router.patch("/workspaces/:workspaceId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = UpdateWorkspaceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = UpdateWorkspaceBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [workspace] = await db
    .update(workspacesTable)
    .set(body.data)
    .where(eq(workspacesTable.id, params.data.workspaceId))
    .returning();
  if (!workspace) {
    res.status(404).json({ error: "Workspace not found" });
    return;
  }
  res.json(UpdateWorkspaceResponse.parse(workspace));
});

router.delete("/workspaces/:workspaceId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = DeleteWorkspaceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(workspacesTable).where(eq(workspacesTable.id, params.data.workspaceId));
  res.sendStatus(204);
});

router.get("/workspaces/:workspaceId/members", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = ListWorkspaceMembersParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const members = await db
    .select({
      id: workspaceMembersTable.id,
      workspaceId: workspaceMembersTable.workspaceId,
      userId: workspaceMembersTable.userId,
      role: workspaceMembersTable.role,
      createdAt: workspaceMembersTable.createdAt,
      firstName: usersTable.firstName,
      lastName: usersTable.lastName,
      profileImageUrl: usersTable.profileImageUrl,
      email: usersTable.email,
    })
    .from(workspaceMembersTable)
    .leftJoin(usersTable, eq(workspaceMembersTable.userId, usersTable.id))
    .where(eq(workspaceMembersTable.workspaceId, params.data.workspaceId));
  res.json(ListWorkspaceMembersResponse.parse(members));
});

router.post("/workspaces/:workspaceId/members", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = InviteWorkspaceMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = InviteWorkspaceMemberBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [member] = await db
    .insert(workspaceMembersTable)
    .values({ workspaceId: params.data.workspaceId, userId: body.data.userId, role: body.data.role })
    .returning();
  const userInfo = await db.select().from(usersTable).where(eq(usersTable.id, body.data.userId));
  const u = userInfo[0];
  res.status(201).json({
    ...member,
    firstName: u?.firstName ?? null,
    lastName: u?.lastName ?? null,
    profileImageUrl: u?.profileImageUrl ?? null,
    email: u?.email ?? null,
  });
});

router.patch("/workspaces/:workspaceId/members/:memberId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = UpdateWorkspaceMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = UpdateWorkspaceMemberBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [member] = await db
    .update(workspaceMembersTable)
    .set({ role: body.data.role })
    .where(and(eq(workspaceMembersTable.id, params.data.memberId), eq(workspaceMembersTable.workspaceId, params.data.workspaceId)))
    .returning();
  if (!member) {
    res.status(404).json({ error: "Member not found" });
    return;
  }
  res.json(UpdateWorkspaceMemberResponse.parse({ ...member, firstName: null, lastName: null, profileImageUrl: null, email: null }));
});

router.delete("/workspaces/:workspaceId/members/:memberId", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = RemoveWorkspaceMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db
    .delete(workspaceMembersTable)
    .where(and(eq(workspaceMembersTable.id, params.data.memberId), eq(workspaceMembersTable.workspaceId, params.data.workspaceId)));
  res.sendStatus(204);
});

export default router;
