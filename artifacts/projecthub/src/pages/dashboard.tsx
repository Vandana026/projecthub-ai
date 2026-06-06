import { useWorkspace } from "@/lib/workspace-context";
import { useGetDashboardStats, useGetBurndown, useListActivity, getGetDashboardStatsQueryKey, getGetBurndownQueryKey, getListActivityQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FolderKanban, CheckSquare, Timer, Target, Users, AlertCircle, Calendar } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";
import { format, parseISO } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

export default function Dashboard() {
  const { activeWorkspaceId } = useWorkspace();

  const { data: stats, isLoading: statsLoading } = useGetDashboardStats(
    activeWorkspaceId!, 
    { query: { enabled: !!activeWorkspaceId, queryKey: getGetDashboardStatsQueryKey(activeWorkspaceId!) } }
  );

  const { data: burndown, isLoading: burndownLoading } = useGetBurndown(
    activeWorkspaceId!,
    { query: { enabled: !!activeWorkspaceId, queryKey: getGetBurndownQueryKey(activeWorkspaceId!) } }
  );

  const { data: activity, isLoading: activityLoading } = useListActivity(
    activeWorkspaceId!,
    { query: { enabled: !!activeWorkspaceId, queryKey: getListActivityQueryKey(activeWorkspaceId!) } }
  );

  if (!activeWorkspaceId) return null;

  if (statsLoading || burndownLoading || activityLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
          <Skeleton className="md:col-span-4 h-[400px] rounded-xl" />
          <Skeleton className="md:col-span-3 h-[400px] rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
        <p className="text-muted-foreground">Welcome back. Here's what's happening in your workspace.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Projects" value={stats?.projectCount ?? 0} icon={FolderKanban} />
        <StatCard title="My Tasks" value={stats?.myTaskCount ?? 0} icon={CheckSquare} />
        <StatCard title="Active Sprints" value={stats?.activeSprints ?? 0} icon={Timer} />
        <StatCard 
          title="Overdue Tasks" 
          value={stats?.overdueTaskCount ?? 0} 
          icon={AlertCircle} 
          className={stats?.overdueTaskCount ? "text-destructive" : ""}
          iconClassName={stats?.overdueTaskCount ? "text-destructive" : "text-muted-foreground"}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4 lg:col-span-4 shadow-sm border-border/50 bg-card/50 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Sprint Burndown</CardTitle>
            <CardDescription>Ideal vs actual tasks remaining for current active sprints</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[350px] w-full">
              {burndown && burndown.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={burndown} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(val) => format(parseISO(val), 'MMM d')} 
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis 
                      stroke="hsl(var(--muted-foreground))" 
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <RechartsTooltip 
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px', color: 'hsl(var(--foreground))' }}
                      labelFormatter={(label) => format(parseISO(label), 'MMM d, yyyy')}
                    />
                    <Line type="monotone" dataKey="ideal" stroke="hsl(var(--muted-foreground))" strokeDasharray="5 5" strokeWidth={2} dot={false} name="Ideal" />
                    <Line type="monotone" dataKey="remaining" stroke="hsl(var(--primary))" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} name="Actual" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full flex items-center justify-center flex-col text-muted-foreground">
                  <Timer className="w-12 h-12 mb-4 opacity-20" />
                  <p>No active sprint data available</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-4 lg:col-span-3 shadow-sm border-border/50 bg-card/50 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Task Distribution</CardTitle>
            <CardDescription>Tasks by status across all projects</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[350px] w-full">
              {stats?.tasksByStatus && stats.tasksByStatus.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.tasksByStatus}
                      cx="50%"
                      cy="50%"
                      innerRadius={80}
                      outerRadius={120}
                      paddingAngle={5}
                      dataKey="count"
                      nameKey="status"
                    >
                      {stats.tasksByStatus.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip 
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full flex items-center justify-center flex-col text-muted-foreground">
                  <CheckSquare className="w-12 h-12 mb-4 opacity-20" />
                  <p>No task data available</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="shadow-sm border-border/50 bg-card/50 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-8">
              {activity && activity.length > 0 ? activity.slice(0, 5).map((item) => (
                <div key={item.id} className="flex items-start gap-4 group">
                  <Avatar className="h-9 w-9 mt-0.5 border border-border">
                    <AvatarImage src={item.actorAvatarUrl || undefined} />
                    <AvatarFallback className="bg-primary/10 text-primary">{item.actorName?.charAt(0) || "U"}</AvatarFallback>
                  </Avatar>
                  <div className="space-y-1">
                    <p className="text-sm font-medium leading-none">
                      <span className="text-foreground">{item.actorName}</span>{" "}
                      <span className="text-muted-foreground">{item.message}</span>
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {format(parseISO(item.createdAt), "MMM d, h:mm a")}
                    </p>
                  </div>
                </div>
              )) : (
                <div className="text-center py-8 text-muted-foreground">
                  No recent activity
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-border/50 bg-card/50 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Sprint Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {stats?.sprintProgress && stats.sprintProgress.length > 0 ? stats.sprintProgress.map((sprint) => {
                const percent = sprint.totalPoints > 0 ? Math.round((sprint.completedPoints / sprint.totalPoints) * 100) : 0;
                return (
                  <div key={sprint.sprintId} className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <div className="font-medium truncate pr-4">{sprint.name}</div>
                      <div className="text-muted-foreground tabular-nums whitespace-nowrap">
                        {sprint.completedPoints} / {sprint.totalPoints} pts
                      </div>
                    </div>
                    <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary transition-all duration-1000 ease-in-out rounded-full" 
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <div className="text-right text-xs font-medium text-primary">
                      {percent}% Completed
                    </div>
                  </div>
                );
              }) : (
                <div className="text-center py-8 text-muted-foreground">
                  No active sprints
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, className, iconClassName }: { title: string, value: number, icon: any, className?: string, iconClassName?: string }) {
  return (
    <Card className="shadow-sm border-border/50 bg-card/50 backdrop-blur-sm transition-all hover:shadow-md hover:border-primary/20 group">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">
          {title}
        </CardTitle>
        <Icon className={`h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors ${iconClassName || ""}`} />
      </CardHeader>
      <CardContent>
        <div className={`text-3xl font-bold ${className || ""}`}>{value}</div>
      </CardContent>
    </Card>
  );
}
