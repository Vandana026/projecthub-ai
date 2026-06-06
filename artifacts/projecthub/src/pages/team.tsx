import { useState } from "react";
import { useWorkspace } from "@/lib/workspace-context";
import { useListWorkspaceMembers, useInviteWorkspaceMember, useUpdateWorkspaceMember, useRemoveWorkspaceMember, getListWorkspaceMembersQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Plus, Mail, Shield, UserMinus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";

export default function Team() {
  const { activeWorkspaceId } = useWorkspace();
  const queryClient = useQueryClient();
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("member");

  const { data: members = [], isLoading } = useListWorkspaceMembers(
    activeWorkspaceId!,
    { query: { enabled: !!activeWorkspaceId, queryKey: getListWorkspaceMembersQueryKey(activeWorkspaceId!) } }
  );

  const inviteMember = useInviteWorkspaceMember({
    mutation: {
      onSuccess: () => {
        setIsInviteOpen(false);
        setInviteEmail("");
        queryClient.invalidateQueries({ queryKey: getListWorkspaceMembersQueryKey(activeWorkspaceId!) });
      }
    }
  });

  const updateMember = useUpdateWorkspaceMember({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListWorkspaceMembersQueryKey(activeWorkspaceId!) });
      }
    }
  });

  const removeMember = useRemoveWorkspaceMember({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListWorkspaceMembersQueryKey(activeWorkspaceId!) });
      }
    }
  });

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !inviteEmail.trim()) return;
    
    inviteMember.mutate({
      // @ts-ignore
      workspaceId: activeWorkspaceId,
      data: {
        userId: inviteEmail, // Simulating sending email/userId
        role: inviteRole
      }
    });
  };

  const handleRoleChange = (memberId: number, role: string) => {
    if (!activeWorkspaceId) return;
    updateMember.mutate({
      // @ts-ignore
      workspaceId: activeWorkspaceId,
      memberId,
      data: { role }
    });
  };

  const handleRemove = (memberId: number) => {
    if (!activeWorkspaceId) return;
    if (confirm("Are you sure you want to remove this member?")) {
      removeMember.mutate({
        // @ts-ignore
        workspaceId: activeWorkspaceId,
        memberId
      });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Team</h1>
          <p className="text-muted-foreground">Manage workspace members and their roles.</p>
        </div>
        <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Invite Member
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite to Workspace</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleInvite} className="space-y-4">
              <div className="space-y-2">
                <Label>Email address or User ID</Label>
                <div className="relative">
                  <Mail className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input 
                    placeholder="colleague@company.com" 
                    className="pl-9"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={inviteRole} onValueChange={setInviteRole}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="viewer">Viewer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsInviteOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={inviteMember.isPending || !inviteEmail}>
                  {inviteMember.isPending ? "Inviting..." : "Send Invite"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="bg-card/50 backdrop-blur-sm border-border/50">
        <div className="border-b border-border/50 overflow-hidden rounded-t-xl">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="w-[100px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(3)].map((_, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Skeleton className="w-10 h-10 rounded-full" />
                        <div className="space-y-2">
                          <Skeleton className="h-4 w-32" />
                          <Skeleton className="h-3 w-40" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell><Skeleton className="h-8 w-24 rounded-md" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-8 rounded-md ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : members.length > 0 ? (
                members.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10 border border-border">
                          <AvatarImage src={member.profileImageUrl || undefined} />
                          <AvatarFallback className="bg-primary/10 text-primary font-medium">
                            {member.firstName?.[0] || member.username?.[0] || member.email?.[0] || 'U'}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">
                            {member.firstName || member.lastName 
                              ? `${member.firstName || ''} ${member.lastName || ''}`.trim() 
                              : member.username || 'Unknown User'}
                          </div>
                          <div className="text-sm text-muted-foreground">{member.email || member.userId}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Shield className={`w-4 h-4 ${member.role === 'owner' || member.role === 'admin' ? 'text-primary' : 'text-muted-foreground'}`} />
                        {member.role === 'owner' ? (
                          <span className="font-medium text-sm capitalize">{member.role}</span>
                        ) : (
                          <Select 
                            value={member.role} 
                            onValueChange={(val) => handleRoleChange(member.id, val)}
                            disabled={updateMember.isPending}
                          >
                            <SelectTrigger className="w-[120px] h-8 border-0 bg-transparent hover:bg-secondary/50 focus:ring-0 shadow-none font-medium capitalize">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="member">Member</SelectItem>
                              <SelectItem value="viewer">Viewer</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(parseISO(member.createdAt), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell className="text-right">
                      {member.role !== 'owner' && (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleRemove(member.id)}
                          disabled={removeMember.isPending}
                        >
                          <UserMinus className="w-4 h-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                    No team members found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
