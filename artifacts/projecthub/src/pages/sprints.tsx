import { useState } from "react";
import { useWorkspace } from "@/lib/workspace-context";
import { useListSprints, useCreateSprint, useUpdateSprint, getListSprintsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Timer, Plus, Calendar, CheckSquare, Target } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { format, parseISO } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const sprintSchema = z.object({
  name: z.string().min(1, "Sprint name is required"),
  goal: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export default function Sprints() {
  const { activeWorkspaceId } = useWorkspace();
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const { data: sprints = [], isLoading } = useListSprints(
    activeWorkspaceId!,
    { query: { enabled: !!activeWorkspaceId, queryKey: getListSprintsQueryKey(activeWorkspaceId!) } }
  );

  const createSprint = useCreateSprint({
    mutation: {
      onSuccess: () => {
        setIsCreateOpen(false);
        form.reset();
        queryClient.invalidateQueries({ queryKey: getListSprintsQueryKey(activeWorkspaceId!) });
      }
    }
  });

  const updateSprint = useUpdateSprint({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSprintsQueryKey(activeWorkspaceId!) });
      }
    }
  });

  const form = useForm<z.infer<typeof sprintSchema>>({
    resolver: zodResolver(sprintSchema),
    defaultValues: {
      name: "",
      goal: "",
      startDate: "",
      endDate: "",
    },
  });

  function onSubmit(data: z.infer<typeof sprintSchema>) {
    if (!activeWorkspaceId) return;
    createSprint.mutate({
      // @ts-ignore
      workspaceId: activeWorkspaceId,
      data: {
        ...data,
        startDate: data.startDate ? new Date(data.startDate).toISOString() : undefined,
        endDate: data.endDate ? new Date(data.endDate).toISOString() : undefined,
      }
    });
  }

  const handleStatusChange = (sprintId: number, status: string) => {
    if (!activeWorkspaceId) return;
    updateSprint.mutate({
      // @ts-ignore
      workspaceId: activeWorkspaceId,
      sprintId,
      data: { status }
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'active': return <Badge className="bg-primary hover:bg-primary/90 border-0">Active</Badge>;
      case 'planning': return <Badge variant="secondary" className="border-0">Planning</Badge>;
      case 'completed': return <Badge variant="outline" className="text-muted-foreground border-border">Completed</Badge>;
      default: return <Badge variant="secondary" className="border-0">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Sprints</h1>
          <p className="text-muted-foreground">Plan and track your iterative work cycles.</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              New Sprint
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Sprint</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Sprint Name</Label>
                      <FormControl>
                        <Input placeholder="E.g. Sprint 42" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="goal"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Sprint Goal</Label>
                      <FormControl>
                        <Textarea placeholder="What are we trying to achieve?" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="startDate"
                    render={({ field }) => (
                      <FormItem>
                        <Label>Start Date</Label>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="endDate"
                    render={({ field }) => (
                      <FormItem>
                        <Label>End Date</Label>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={createSprint.isPending}>
                    {createSprint.isPending ? "Creating..." : "Create Sprint"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-xl w-full" />
          ))}
        </div>
      ) : sprints.length > 0 ? (
        <div className="space-y-4">
          {sprints.map((sprint) => {
            const percent = sprint.totalPoints && sprint.totalPoints > 0 
              ? Math.round(((sprint.completedPoints || 0) / sprint.totalPoints) * 100) 
              : 0;
            
            return (
              <Card key={sprint.id} className={`bg-card/50 backdrop-blur-sm border-border/50 ${sprint.status === 'active' ? 'border-primary/50 shadow-md ring-1 ring-primary/10' : ''}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <CardTitle className="text-xl">{sprint.name}</CardTitle>
                        {getStatusBadge(sprint.status)}
                      </div>
                      {(sprint.startDate || sprint.endDate) && (
                        <CardDescription className="flex items-center gap-1.5 mt-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {sprint.startDate ? format(parseISO(sprint.startDate), 'MMM d, yyyy') : 'TBD'}
                          {' - '}
                          {sprint.endDate ? format(parseISO(sprint.endDate), 'MMM d, yyyy') : 'TBD'}
                        </CardDescription>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Select 
                        value={sprint.status} 
                        onValueChange={(val) => handleStatusChange(sprint.id, val)}
                        disabled={updateSprint.isPending}
                      >
                        <SelectTrigger className="w-[140px] h-9">
                          <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="planning">Planning</SelectItem>
                          <SelectItem value="active">Active</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {sprint.goal && (
                    <div className="bg-muted/50 rounded-lg p-3 text-sm text-foreground mb-4 border border-border/50 flex items-start gap-2">
                      <Target className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold block mb-1">Sprint Goal</span>
                        <span className="text-muted-foreground">{sprint.goal}</span>
                      </div>
                    </div>
                  )}
                  
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-4 text-muted-foreground">
                        <div className="flex items-center gap-1.5" title="Tasks">
                          <CheckSquare className="w-4 h-4" />
                          <span>{sprint.completedTaskCount || 0}/{sprint.taskCount || 0} Tasks</span>
                        </div>
                        <div className="flex items-center gap-1.5" title="Points">
                          <Timer className="w-4 h-4" />
                          <span>{sprint.completedPoints || 0}/{sprint.totalPoints || 0} Points</span>
                        </div>
                      </div>
                      <span className="font-medium text-foreground">{percent}%</span>
                    </div>
                    <Progress value={percent} className="h-2" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-24 bg-card/50 border border-border border-dashed rounded-xl">
          <Timer className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <h3 className="text-lg font-medium mb-2">No sprints found</h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-6">
            Start a new sprint to group tasks into an iterative work cycle.
          </p>
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Create Sprint
          </Button>
        </div>
      )}
    </div>
  );
}
