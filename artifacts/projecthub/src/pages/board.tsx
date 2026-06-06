import { useState, useMemo } from "react";
import { useRoute } from "wouter";
import { useWorkspace } from "@/lib/workspace-context";
import { 
  useGetProject, 
  useListTasks, 
  useUpdateTask,
  useCreateTask,
  useAiTaskBreakdown,
  getGetProjectQueryKey,
  getListTasksQueryKey,
  Task
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TaskDetail } from "@/components/task-detail";
import { FolderKanban, Plus, Calendar, MessageSquare, AlignLeft, Sparkles } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

const COLUMNS = [
  { id: "backlog", title: "Backlog" },
  { id: "todo", title: "To Do" },
  { id: "in_progress", title: "In Progress" },
  { id: "review", title: "Review" },
  { id: "done", title: "Done" }
];

export default function Board() {
  const [, params] = useRoute("/projects/:projectId/board");
  const projectId = params?.projectId ? parseInt(params.projectId) : null;
  const { activeWorkspaceId } = useWorkspace();
  const queryClient = useQueryClient();
  
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [addingToColumn, setAddingToColumn] = useState<string | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);

  const [isAiBreakdownOpen, setIsAiBreakdownOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiSuggestions, setAiSuggestions] = useState<any[]>([]);

  const aiBreakdown = useAiTaskBreakdown({
    mutation: {
      onSuccess: (data) => {
        setAiSuggestions(data.tasks || []);
      }
    }
  });

  const handleAiBreakdown = () => {
    if (!aiPrompt.trim()) return;
    aiBreakdown.mutate({
      data: { description: aiPrompt, projectId: projectId || undefined }
    });
  };

  const handleBulkCreateAiTasks = () => {
    if (!activeWorkspaceId || !projectId || aiSuggestions.length === 0) return;
    
    // Create all tasks
    const promises = aiSuggestions.map(suggestion => 
      createTask.mutateAsync({
        // @ts-ignore
        workspaceId: activeWorkspaceId,
        data: {
          title: suggestion.title,
          description: suggestion.description,
          projectId,
          status: "backlog",
          priority: suggestion.priority || "medium",
          type: suggestion.type || "task"
        }
      })
    );

    Promise.all(promises).then(() => {
      setIsAiBreakdownOpen(false);
      setAiPrompt("");
      setAiSuggestions([]);
      queryClient.invalidateQueries({ queryKey: getListTasksQueryKey(activeWorkspaceId!) });
    });
  };

  const { data: project, isLoading: projectLoading } = useGetProject(
    // @ts-ignore
    activeWorkspaceId!,
    projectId!,
    { query: { enabled: !!activeWorkspaceId && !!projectId, queryKey: getGetProjectQueryKey(activeWorkspaceId!, projectId!) } }
  );

  const { data: tasks = [], isLoading: tasksLoading } = useListTasks(
    activeWorkspaceId!,
    { query: { enabled: !!activeWorkspaceId, queryKey: getListTasksQueryKey(activeWorkspaceId!) } }
  );

  const projectTasks = useMemo(() => {
    return tasks.filter(t => t.projectId === projectId);
  }, [tasks, projectId]);

  const updateTask = useUpdateTask({
    mutation: {
      onSuccess: () => {
        // queryClient.invalidateQueries({ queryKey: getListTasksQueryKey(activeWorkspaceId!) });
      }
    }
  });

  const createTask = useCreateTask({
    mutation: {
      onSuccess: () => {
        setNewTaskTitle("");
        setAddingToColumn(null);
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey(activeWorkspaceId!) });
      }
    }
  });

  const handleDragStart = (e: React.DragEvent, taskId: number) => {
    e.dataTransfer.setData("taskId", taskId.toString());
    setDraggedTaskId(taskId);
    // Needed for Firefox
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e: React.DragEvent, status: string) => {
    e.preventDefault();
    const taskIdStr = e.dataTransfer.getData("taskId");
    if (!taskIdStr) return;
    
    const taskId = parseInt(taskIdStr);
    const task = projectTasks.find(t => t.id === taskId);
    
    if (task && task.status !== status) {
      // Optimistic update
      const newTasks = tasks.map(t => t.id === taskId ? { ...t, status } : t);
      queryClient.setQueryData(getListTasksQueryKey(activeWorkspaceId!), newTasks);
      
      // Actual update
      updateTask.mutate({
        // @ts-ignore
        workspaceId: activeWorkspaceId!,
        taskId,
        data: { status }
      });
    }
    setDraggedTaskId(null);
  };

  const handleCreateTask = (status: string) => {
    if (!newTaskTitle.trim() || !activeWorkspaceId || !projectId) return;
    createTask.mutate({
      // @ts-ignore
      workspaceId: activeWorkspaceId,
      data: {
        title: newTaskTitle,
        projectId,
        status,
        priority: "medium",
        type: "task"
      }
    });
  };

  const getPriorityColor = (priority: string) => {
    switch(priority?.toLowerCase()) {
      case 'low': return 'bg-slate-500';
      case 'medium': return 'bg-blue-500';
      case 'high': return 'bg-amber-500';
      case 'urgent': return 'bg-red-500';
      default: return 'bg-slate-500';
    }
  };

  if (projectLoading || !project) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-1/3" />
        <div className="flex gap-4 overflow-x-auto pb-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="min-w-[300px] w-[300px] shrink-0 space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div 
            className="w-10 h-10 rounded-lg flex items-center justify-center" 
            style={{ backgroundColor: `${project.color || 'hsl(var(--primary))'}20`, color: project.color || 'hsl(var(--primary))' }}
          >
            <FolderKanban className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
            <p className="text-sm text-muted-foreground">Kanban Board</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Dialog open={isAiBreakdownOpen} onOpenChange={setIsAiBreakdownOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                AI Breakdown
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>AI Task Breakdown</DialogTitle>
                <DialogDescription>
                  Describe a feature or epic, and AI will suggest tasks to build it.
                </DialogDescription>
              </DialogHeader>
              {!aiSuggestions.length ? (
                <div className="space-y-4 py-4">
                  <Textarea 
                    placeholder="E.g. Build a user profile page with avatar upload, personal details form, and security settings."
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    className="min-h-[100px]"
                  />
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAiBreakdownOpen(false)}>Cancel</Button>
                    <Button onClick={handleAiBreakdown} disabled={aiBreakdown.isPending || !aiPrompt.trim()}>
                      {aiBreakdown.isPending ? "Analyzing..." : "Generate Tasks"}
                    </Button>
                  </DialogFooter>
                </div>
              ) : (
                <div className="space-y-4 py-4">
                  <div className="max-h-[300px] overflow-y-auto space-y-3 pr-2">
                    {aiSuggestions.map((task, i) => (
                      <div key={i} className="p-3 border border-border rounded-lg bg-secondary/20">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-medium text-sm">{task.title}</h4>
                          <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full capitalize shrink-0">
                            {task.priority}
                          </span>
                        </div>
                        {task.description && (
                          <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{task.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setAiSuggestions([])}>Back</Button>
                    <Button onClick={handleBulkCreateAiTasks}>
                      Create {aiSuggestions.length} Tasks
                    </Button>
                  </DialogFooter>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto overflow-y-hidden">
        <div className="flex gap-6 h-full pb-4 px-1 min-w-max">
          {COLUMNS.map(column => {
            const columnTasks = projectTasks.filter(t => t.status === column.id).sort((a, b) => a.position - b.position);
            
            return (
              <div 
                key={column.id} 
                className="flex flex-col w-[320px] shrink-0 bg-secondary/30 rounded-xl border border-border/50"
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, column.id)}
              >
                <div className="p-3 font-medium flex items-center justify-between sticky top-0 bg-secondary/30 backdrop-blur-md rounded-t-xl z-10 border-b border-border/50">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{column.title}</span>
                    <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                      {columnTasks.length}
                    </span>
                  </div>
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-foreground" onClick={() => setAddingToColumn(column.id)}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {addingToColumn === column.id && (
                    <div className="bg-card border border-primary p-3 rounded-lg shadow-sm">
                      <Input
                        autoFocus
                        placeholder="Task title..."
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCreateTask(column.id);
                          if (e.key === 'Escape') setAddingToColumn(null);
                        }}
                        onBlur={() => {
                          if (newTaskTitle) handleCreateTask(column.id);
                          else setAddingToColumn(null);
                        }}
                        className="h-8 border-0 p-0 text-sm focus-visible:ring-0 shadow-none"
                      />
                    </div>
                  )}

                  {columnTasks.map(task => (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onDragEnd={() => setDraggedTaskId(null)}
                      onClick={() => setSelectedTaskId(task.id)}
                      className={`bg-card p-3 rounded-lg shadow-sm border border-border/50 cursor-pointer hover:border-primary/50 transition-colors group ${draggedTaskId === task.id ? 'opacity-50' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <span className="text-xs font-medium text-muted-foreground">TASK-{task.id}</span>
                        <div className={`w-2 h-2 rounded-full mt-1 ${getPriorityColor(task.priority)}`} title={`Priority: ${task.priority}`} />
                      </div>
                      
                      <p className="text-sm font-medium leading-tight mb-4 group-hover:text-primary transition-colors">
                        {task.title}
                      </p>

                      <div className="flex items-center justify-between mt-auto">
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          {task.dueDate && (
                            <div className="flex items-center gap-1" title="Due date">
                              <Calendar className="w-3 h-3" />
                              <span>{format(parseISO(task.dueDate), 'MMM d')}</span>
                            </div>
                          )}
                          {(task.commentCount || 0) > 0 && (
                            <div className="flex items-center gap-1" title="Comments">
                              <MessageSquare className="w-3 h-3" />
                              <span>{task.commentCount}</span>
                            </div>
                          )}
                          {task.description && (
                            <AlignLeft className="w-3 h-3" title="Has description" />
                          )}
                        </div>
                        
                        <Avatar className="h-6 w-6 border border-border">
                          <AvatarImage src={task.assigneeAvatarUrl || undefined} />
                          <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                            {task.assigneeName?.[0] || 'U'}
                          </AvatarFallback>
                        </Avatar>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <TaskDetail taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
    </div>
  );
}
