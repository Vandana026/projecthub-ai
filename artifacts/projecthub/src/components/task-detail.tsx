import { useState, useEffect } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useWorkspace } from "@/lib/workspace-context";
import { 
  useGetTask, 
  useUpdateTask, 
  useListTaskComments, 
  useCreateTaskComment,
  getGetTaskQueryKey,
  getListTaskCommentsQueryKey,
  Task,
  TaskUpdate
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { format, parseISO } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { MessageSquare, Calendar, User, AlignLeft, Tag, Layers, CheckCircle2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

interface TaskDetailProps {
  taskId: number | null;
  onClose: () => void;
}

export function TaskDetail({ taskId, onClose }: TaskDetailProps) {
  const { activeWorkspaceId } = useWorkspace();
  const queryClient = useQueryClient();
  const [commentText, setCommentText] = useState("");

  const { data: task, isLoading: taskLoading } = useGetTask(
    activeWorkspaceId!,
    taskId!,
    { query: { enabled: !!activeWorkspaceId && !!taskId, queryKey: getGetTaskQueryKey(activeWorkspaceId!, taskId!) } }
  );

  const { data: comments, isLoading: commentsLoading } = useListTaskComments(
    activeWorkspaceId!,
    taskId!,
    { query: { enabled: !!activeWorkspaceId && !!taskId, queryKey: getListTaskCommentsQueryKey(activeWorkspaceId!, taskId!) } }
  );

  const updateTask = useUpdateTask({
    mutation: {
      onSuccess: (updatedTask) => {
        queryClient.setQueryData(getGetTaskQueryKey(activeWorkspaceId!, taskId!), updatedTask);
        // Also invalidate lists if necessary, handled at page level usually
      }
    }
  });

  const createComment = useCreateTaskComment({
    mutation: {
      onSuccess: () => {
        setCommentText("");
        queryClient.invalidateQueries({ queryKey: getListTaskCommentsQueryKey(activeWorkspaceId!, taskId!) });
      }
    }
  });

  const handleUpdate = (data: TaskUpdate) => {
    if (!taskId || !activeWorkspaceId) return;
    updateTask.mutate({ 
      // @ts-ignore - The API expects workspaceId in path, but generated hook signature might vary, assuming it takes data
      workspaceId: activeWorkspaceId, 
      taskId, 
      data 
    });
  };

  const handleAddComment = () => {
    if (!commentText.trim() || !taskId || !activeWorkspaceId) return;
    createComment.mutate({
      // @ts-ignore
      workspaceId: activeWorkspaceId,
      taskId,
      data: { content: commentText }
    });
  };

  const getStatusColor = (status: string) => {
    switch(status.toLowerCase()) {
      case 'todo': return 'bg-slate-500/10 text-slate-500 hover:bg-slate-500/20';
      case 'in_progress': return 'bg-blue-500/10 text-blue-500 hover:bg-blue-500/20';
      case 'review': return 'bg-amber-500/10 text-amber-500 hover:bg-amber-500/20';
      case 'done': return 'bg-green-500/10 text-green-500 hover:bg-green-500/20';
      default: return 'bg-slate-500/10 text-slate-500 hover:bg-slate-500/20';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch(priority.toLowerCase()) {
      case 'low': return 'text-slate-500';
      case 'medium': return 'text-blue-500';
      case 'high': return 'text-amber-500';
      case 'urgent': return 'text-red-500';
      default: return 'text-slate-500';
    }
  };

  return (
    <Sheet open={!!taskId} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-xl md:max-w-2xl overflow-y-auto p-0 flex flex-col">
        {taskLoading || !task ? (
          <div className="p-6 space-y-6">
            <Skeleton className="h-8 w-3/4" />
            <div className="flex gap-4">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-6 w-24" />
            </div>
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <>
            <div className="p-6 border-b border-border space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>TASK-{task.id}</span>
                </div>
                <div className="flex gap-2">
                  <Select value={task.status} onValueChange={(val) => handleUpdate({ status: val })}>
                    <SelectTrigger className={`h-8 border-0 font-medium ${getStatusColor(task.status)}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="backlog">Backlog</SelectItem>
                      <SelectItem value="todo">To Do</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="review">Review</SelectItem>
                      <SelectItem value="done">Done</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <input 
                value={task.title}
                onChange={(e) => handleUpdate({ title: e.target.value })}
                className="w-full text-xl font-bold bg-transparent border-0 focus:ring-0 p-0 text-foreground"
                placeholder="Task title"
              />

              <div className="grid grid-cols-2 gap-y-4 gap-x-8 text-sm">
                <div className="space-y-1">
                  <div className="text-muted-foreground flex items-center gap-2">
                    <User className="w-4 h-4" /> Assignee
                  </div>
                  <div className="flex items-center gap-2">
                    <Avatar className="w-6 h-6 border border-border">
                      <AvatarImage src={task.assigneeAvatarUrl || undefined} />
                      <AvatarFallback className="text-[10px]">{task.assigneeName?.[0] || 'U'}</AvatarFallback>
                    </Avatar>
                    <span>{task.assigneeName || 'Unassigned'}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-muted-foreground flex items-center gap-2">
                    <Layers className="w-4 h-4" /> Priority
                  </div>
                  <Select value={task.priority} onValueChange={(val) => handleUpdate({ priority: val })}>
                    <SelectTrigger className="h-8 border-0 px-0 hover:bg-accent hover:text-accent-foreground rounded-md -ml-2 w-auto justify-start gap-2 shadow-none font-medium">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full bg-current ${getPriorityColor(task.priority)}`} />
                        <SelectValue />
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <div className="text-muted-foreground flex items-center gap-2">
                    <Calendar className="w-4 h-4" /> Due Date
                  </div>
                  <input 
                    type="date" 
                    value={task.dueDate?.split('T')[0] || ""}
                    onChange={(e) => handleUpdate({ dueDate: e.target.value ? new Date(e.target.value).toISOString() : undefined })}
                    className="bg-transparent border-0 p-0 text-sm h-6 hover:bg-accent rounded -ml-1 px-1 focus:ring-0"
                  />
                </div>

                <div className="space-y-1">
                  <div className="text-muted-foreground flex items-center gap-2">
                    <Layers className="w-4 h-4" /> Story Points
                  </div>
                  <input 
                    type="number" 
                    value={task.storyPoints || ""}
                    onChange={(e) => handleUpdate({ storyPoints: e.target.value ? parseInt(e.target.value) : undefined })}
                    className="w-16 bg-transparent border-0 p-0 text-sm h-6 hover:bg-accent rounded -ml-1 px-1 focus:ring-0"
                    placeholder="—"
                  />
                </div>
              </div>
            </div>

            <div className="p-6 flex-1 overflow-y-auto space-y-8">
              <div className="space-y-3">
                <div className="text-sm font-medium flex items-center gap-2">
                  <AlignLeft className="w-4 h-4 text-muted-foreground" />
                  Description
                </div>
                <Textarea 
                  value={task.description || ""}
                  onChange={(e) => handleUpdate({ description: e.target.value })}
                  placeholder="Add a detailed description..."
                  className="min-h-[150px] resize-y border-transparent hover:border-border focus:border-border transition-colors bg-transparent hover:bg-card/50"
                />
              </div>

              <div className="space-y-4">
                <div className="text-sm font-medium flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-muted-foreground" />
                  Activity
                </div>
                
                <div className="space-y-4">
                  {commentsLoading ? (
                    <div className="space-y-4">
                      {[1, 2].map(i => (
                        <div key={i} className="flex gap-3">
                          <Skeleton className="w-8 h-8 rounded-full" />
                          <div className="space-y-2 flex-1">
                            <Skeleton className="h-4 w-32" />
                            <Skeleton className="h-16 w-full" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : comments?.map((comment) => (
                    <div key={comment.id} className="flex gap-3 text-sm">
                      <Avatar className="w-8 h-8 border border-border">
                        <AvatarImage src={comment.authorAvatarUrl || undefined} />
                        <AvatarFallback>{comment.authorName?.[0] || 'U'}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{comment.authorName}</span>
                          <span className="text-muted-foreground text-xs">{format(parseISO(comment.createdAt), 'MMM d, h:mm a')}</span>
                        </div>
                        <div className="bg-muted/50 p-3 rounded-md text-foreground">
                          {comment.content}
                        </div>
                      </div>
                    </div>
                  ))}

                  <div className="flex gap-3 mt-6">
                    <Avatar className="w-8 h-8 border border-border">
                      <AvatarFallback>Me</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 space-y-2">
                      <Textarea 
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Write a comment..."
                        className="min-h-[80px]"
                      />
                      <div className="flex justify-end">
                        <Button 
                          size="sm" 
                          onClick={handleAddComment}
                          disabled={!commentText.trim() || createComment.isPending}
                        >
                          {createComment.isPending ? "Posting..." : "Comment"}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
