import { useWorkspace } from "@/lib/workspace-context";
import { useListNotifications, useMarkNotificationRead, getListNotificationsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, CheckCircle2, MessageSquare, AlertCircle, Info, Check } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";

export default function Notifications() {
  const { activeWorkspaceId } = useWorkspace();
  const queryClient = useQueryClient();

  const { data: notifications = [], isLoading } = useListNotifications(
    activeWorkspaceId!,
    { query: { enabled: !!activeWorkspaceId, queryKey: getListNotificationsQueryKey(activeWorkspaceId!) } }
  );

  const markRead = useMarkNotificationRead({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey(activeWorkspaceId!) });
      }
    }
  });

  const handleMarkRead = (notificationId: number) => {
    if (!activeWorkspaceId) return;
    markRead.mutate({
      // @ts-ignore
      workspaceId: activeWorkspaceId,
      notificationId
    });
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'task_assigned': return <CheckCircle2 className="w-5 h-5 text-primary" />;
      case 'mention': return <MessageSquare className="w-5 h-5 text-blue-500" />;
      case 'alert': return <AlertCircle className="w-5 h-5 text-destructive" />;
      default: return <Info className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="text-muted-foreground">Updates on tasks, mentions, and workspace activity.</p>
        </div>
        {unreadCount > 0 && (
          <div className="bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium border border-primary/20">
            {unreadCount} unread
          </div>
        )}
      </div>

      <Card className="bg-card/50 backdrop-blur-sm border-border/50">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="divide-y divide-border/50">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="p-4 flex gap-4">
                  <Skeleton className="w-10 h-10 rounded-full" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : notifications.length > 0 ? (
            <div className="divide-y divide-border/50">
              {notifications.map((notification) => (
                <div 
                  key={notification.id} 
                  className={`p-4 flex gap-4 transition-colors ${!notification.isRead ? 'bg-secondary/30' : ''}`}
                >
                  <div className="mt-1 flex-shrink-0">
                    {getIcon(notification.type)}
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className={`text-sm ${!notification.isRead ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>
                      {notification.message}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(parseISO(notification.createdAt), 'MMM d, yyyy h:mm a')}
                    </p>
                  </div>
                  {!notification.isRead && (
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 gap-2 shrink-0 text-primary hover:text-primary hover:bg-primary/10"
                      onClick={() => handleMarkRead(notification.id)}
                      disabled={markRead.isPending}
                    >
                      <Check className="w-4 h-4" />
                      <span className="hidden sm:inline">Mark read</span>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-24 text-muted-foreground">
              <Bell className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <h3 className="text-lg font-medium mb-2">All caught up!</h3>
              <p>You have no notifications.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
