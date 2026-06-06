import { useState } from "react";
import { useWorkspace } from "@/lib/workspace-context";
import { useListTasks, getListTasksQueryKey } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { TaskDetail } from "@/components/task-detail";
import { Search, SlidersHorizontal, CheckSquare, Calendar } from "lucide-react";
import { format, parseISO } from "date-fns";

export default function Tasks() {
  const { activeWorkspaceId } = useWorkspace();
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const { data: tasks = [], isLoading } = useListTasks(
    activeWorkspaceId!,
    { query: { enabled: !!activeWorkspaceId, queryKey: getListTasksQueryKey(activeWorkspaceId!) } }
  );

  const filteredTasks = tasks.filter(task => 
    task.title.toLowerCase().includes(search.toLowerCase()) || 
    task.id.toString().includes(search)
  );

  const getStatusColor = (status: string) => {
    switch(status?.toLowerCase()) {
      case 'todo': return 'bg-slate-500/10 text-slate-500 hover:bg-slate-500/20';
      case 'in_progress': return 'bg-blue-500/10 text-blue-500 hover:bg-blue-500/20';
      case 'review': return 'bg-amber-500/10 text-amber-500 hover:bg-amber-500/20';
      case 'done': return 'bg-green-500/10 text-green-500 hover:bg-green-500/20';
      default: return 'bg-slate-500/10 text-slate-500 hover:bg-slate-500/20';
    }
  };

  const getPriorityIcon = (priority: string) => {
    const color = (() => {
      switch(priority?.toLowerCase()) {
        case 'low': return 'text-slate-500';
        case 'medium': return 'text-blue-500';
        case 'high': return 'text-amber-500';
        case 'urgent': return 'text-red-500';
        default: return 'text-slate-500';
      }
    })();
    return <div className={`w-2 h-2 rounded-full ${color}`} />;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">All Tasks</h1>
          <p className="text-muted-foreground">Manage and filter all tasks across your workspace.</p>
        </div>
      </div>

      <div className="flex items-center gap-4 bg-card/50 p-2 rounded-lg border border-border/50 backdrop-blur-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search tasks by ID or title..." 
            className="pl-9 bg-transparent border-0 shadow-none focus-visible:ring-0"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="h-6 w-px bg-border mx-2" />
        <div className="flex gap-2">
          {/* Filters would go here */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground px-3">
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filter</span>
          </div>
        </div>
      </div>

      <div className="border border-border/50 rounded-xl overflow-hidden bg-card/50 backdrop-blur-sm">
        <Table>
          <TableHeader className="bg-secondary/50">
            <TableRow>
              <TableHead className="w-[100px]">ID</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Assignee</TableHead>
              <TableHead>Due Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-64" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-20 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-6 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                </TableRow>
              ))
            ) : filteredTasks.length > 0 ? (
              filteredTasks.map((task) => (
                <TableRow 
                  key={task.id} 
                  className="cursor-pointer hover:bg-muted/50 transition-colors"
                  onClick={() => setSelectedTaskId(task.id)}
                >
                  <TableCell className="font-medium text-muted-foreground text-xs">
                    TASK-{task.id}
                  </TableCell>
                  <TableCell>
                    <span className="font-medium line-clamp-1">{task.title}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className={`${getStatusColor(task.status)} font-normal capitalize border-0`}>
                      {task.status.replace('_', ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-sm capitalize">
                      {getPriorityIcon(task.priority)}
                      {task.priority}
                    </div>
                  </TableCell>
                  <TableCell>
                    {task.assigneeId ? (
                      <div className="flex items-center gap-2">
                        <Avatar className="h-6 w-6 border border-border">
                          <AvatarImage src={task.assigneeAvatarUrl || undefined} />
                          <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                            {task.assigneeName?.[0] || 'U'}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm text-muted-foreground truncate max-w-[120px]">{task.assigneeName}</span>
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">Unassigned</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {task.dueDate ? (
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Calendar className="w-3.5 h-3.5" />
                        {format(parseISO(task.dueDate), 'MMM d, yyyy')}
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                  No tasks found
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <TaskDetail taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
    </div>
  );
}
