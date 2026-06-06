import { useState } from "react";
import { useWorkspace } from "@/lib/workspace-context";
import { useListGoals, useCreateGoal, useUpdateGoal, getListGoalsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Target, Plus, Calendar, ArrowUpRight } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { format, parseISO } from "date-fns";

const goalSchema = z.object({
  title: z.string().min(1, "Goal title is required"),
  description: z.string().optional(),
  dueDate: z.string().optional(),
});

export default function Goals() {
  const { activeWorkspaceId } = useWorkspace();
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const { data: goals = [], isLoading } = useListGoals(
    activeWorkspaceId!,
    { query: { enabled: !!activeWorkspaceId, queryKey: getListGoalsQueryKey(activeWorkspaceId!) } }
  );

  const createGoal = useCreateGoal({
    mutation: {
      onSuccess: () => {
        setIsCreateOpen(false);
        form.reset();
        queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey(activeWorkspaceId!) });
      }
    }
  });

  const updateGoal = useUpdateGoal({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey(activeWorkspaceId!) });
      }
    }
  });

  const form = useForm<z.infer<typeof goalSchema>>({
    resolver: zodResolver(goalSchema),
    defaultValues: {
      title: "",
      description: "",
      dueDate: "",
    },
  });

  function onSubmit(data: z.infer<typeof goalSchema>) {
    if (!activeWorkspaceId) return;
    createGoal.mutate({
      // @ts-ignore
      workspaceId: activeWorkspaceId,
      data: {
        ...data,
        dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : undefined,
      }
    });
  }

  const handleProgressChange = (goalId: number, progress: number) => {
    if (!activeWorkspaceId) return;
    let status = "on_track";
    if (progress === 100) status = "completed";
    
    updateGoal.mutate({
      // @ts-ignore
      workspaceId: activeWorkspaceId,
      goalId,
      data: { progress, status }
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Goals</h1>
          <p className="text-muted-foreground">Set and track high-level company or team objectives.</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              New Goal
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Goal</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Goal Title</Label>
                      <FormControl>
                        <Input placeholder="E.g. Reach $1M ARR" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Description</Label>
                      <FormControl>
                        <Textarea placeholder="How will we achieve this?" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem>
                      <Label>Target Date</Label>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={createGoal.isPending}>
                    {createGoal.isPending ? "Creating..." : "Create Goal"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : goals.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2">
          {goals.map((goal) => (
            <Card key={goal.id} className={`bg-card/50 backdrop-blur-sm border-border/50 hover:border-primary/30 transition-colors ${goal.progress === 100 ? 'opacity-70' : ''}`}>
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <CardTitle className="text-xl leading-tight mb-2 flex items-center gap-2">
                      <Target className="w-5 h-5 text-primary" />
                      {goal.title}
                    </CardTitle>
                    <CardDescription className="line-clamp-2 min-h-[2.5rem]">
                      {goal.description || "No description provided."}
                    </CardDescription>
                  </div>
                  <div className="bg-secondary/50 px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap">
                    {goal.status.replace('_', ' ')}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 mt-2">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground font-medium">Progress</span>
                      <span className="font-bold text-primary">{goal.progress}%</span>
                    </div>
                    <Progress value={goal.progress} className="h-2.5" />
                    
                    <div className="flex justify-between mt-2">
                      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleProgressChange(goal.id, Math.max(0, goal.progress - 10))}>-10%</Button>
                      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleProgressChange(goal.id, Math.min(100, goal.progress + 10))}>+10%</Button>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between pt-4 border-t border-border/50">
                    <div className="flex items-center gap-2">
                      {goal.ownerId ? (
                        <>
                          <Avatar className="w-6 h-6 border border-border">
                            <AvatarFallback className="text-[10px] bg-primary/10 text-primary">{goal.ownerName?.[0] || 'U'}</AvatarFallback>
                          </Avatar>
                          <span className="text-xs text-muted-foreground font-medium">{goal.ownerName}</span>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Unassigned</span>
                      )}
                    </div>
                    
                    {goal.dueDate && (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/50 px-2 py-1 rounded-md">
                        <Calendar className="w-3 h-3" />
                        {format(parseISO(goal.dueDate), 'MMM d, yyyy')}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-24 bg-card/50 border border-border border-dashed rounded-xl">
          <Target className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <h3 className="text-lg font-medium mb-2">No goals set</h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-6">
            Define overarching goals for your workspace to keep the team aligned.
          </p>
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Create Goal
          </Button>
        </div>
      )}
    </div>
  );
}
