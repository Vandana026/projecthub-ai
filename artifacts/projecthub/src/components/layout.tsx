import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useWorkspace } from "@/lib/workspace-context";
import { 
  Sidebar, 
  SidebarContent, 
  SidebarGroup, 
  SidebarGroupContent, 
  SidebarGroupLabel, 
  SidebarHeader, 
  SidebarMenu, 
  SidebarMenuButton, 
  SidebarMenuItem, 
  SidebarFooter,
  SidebarProvider,
  SidebarTrigger
} from "@/components/ui/sidebar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  LayoutDashboard, 
  FolderKanban, 
  CheckSquare, 
  Timer, 
  Target, 
  Users, 
  Bell, 
  Settings, 
  LogOut,
  Activity,
  Plus
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { useCreateWorkspace } from "@workspace/api-client-react";
import { useState } from "react";

const navItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Projects", url: "/projects", icon: FolderKanban },
  { title: "Tasks", url: "/tasks", icon: CheckSquare },
  { title: "Sprints", url: "/sprints", icon: Timer },
  { title: "Goals", url: "/goals", icon: Target },
  { title: "Team", url: "/team", icon: Users },
  { title: "Notifications", url: "/notifications", icon: Bell },
  { title: "Settings", url: "/settings", icon: Settings },
];

const workspaceSchema = z.object({
  name: z.string().min(1, "Workspace name is required"),
  slug: z.string().min(1, "Workspace slug is required").regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric and dashes"),
});

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { workspaces, activeWorkspaceId, setActiveWorkspaceId } = useWorkspace();
  const [isCreateWorkspaceOpen, setIsCreateWorkspaceOpen] = useState(false);
  
  const createWorkspace = useCreateWorkspace();
  
  const form = useForm<z.infer<typeof workspaceSchema>>({
    resolver: zodResolver(workspaceSchema),
    defaultValues: {
      name: "",
      slug: "",
    },
  });

  function onSubmit(data: z.infer<typeof workspaceSchema>) {
    createWorkspace.mutate({ data }, {
      onSuccess: (workspace) => {
        setActiveWorkspaceId(workspace.id);
        setIsCreateWorkspaceOpen(false);
        form.reset();
      }
    });
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen w-full flex bg-background">
        <Sidebar className="border-r border-border">
          <SidebarHeader className="h-16 flex items-center justify-between px-4 border-b border-border">
            <div className="flex items-center gap-2 font-bold text-lg">
              <div className="bg-primary text-primary-foreground p-1 rounded-md">
                <Activity className="w-4 h-4" />
              </div>
              <span>ProjectHub</span>
            </div>
          </SidebarHeader>
          
          <div className="p-4 border-b border-border">
            <Select 
              value={activeWorkspaceId?.toString()} 
              onValueChange={(v) => setActiveWorkspaceId(parseInt(v))}
            >
              <SelectTrigger className="w-full h-10">
                <SelectValue placeholder="Select workspace" />
              </SelectTrigger>
              <SelectContent>
                {workspaces.map(w => (
                  <SelectItem key={w.id} value={w.id.toString()}>{w.name}</SelectItem>
                ))}
                <Dialog open={isCreateWorkspaceOpen} onOpenChange={setIsCreateWorkspaceOpen}>
                  <DialogTrigger asChild>
                    <Button variant="ghost" className="w-full justify-start mt-2 border border-dashed border-border text-muted-foreground hover:text-foreground">
                      <Plus className="mr-2 h-4 w-4" /> Create Workspace
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create Workspace</DialogTitle>
                    </DialogHeader>
                    <Form {...form}>
                      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                          control={form.control}
                          name="name"
                          render={({ field }) => (
                            <FormItem>
                              <Label>Workspace Name</Label>
                              <FormControl>
                                <Input placeholder="Acme Corp" {...field} onChange={(e) => {
                                  field.onChange(e);
                                  form.setValue("slug", e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, ''));
                                }} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="slug"
                          render={({ field }) => (
                            <FormItem>
                              <Label>Workspace URL Slug</Label>
                              <FormControl>
                                <Input placeholder="acme-corp" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <Button type="submit" className="w-full" disabled={createWorkspace.isPending}>
                          {createWorkspace.isPending ? "Creating..." : "Create Workspace"}
                        </Button>
                      </form>
                    </Form>
                  </DialogContent>
                </Dialog>
              </SelectContent>
            </Select>
          </div>

          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Menu</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild isActive={location === item.url || (item.url !== "/" && location.startsWith(item.url))}>
                        <Link href={item.url} className="flex items-center gap-3">
                          <item.icon className="w-4 h-4" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="border-t border-border p-4">
            <div className="flex items-center gap-3 w-full mb-4">
              <Avatar className="h-9 w-9 border border-border">
                <AvatarImage src={user?.profileImageUrl || undefined} />
                <AvatarFallback>{user?.firstName?.[0] || user?.username?.[0] || "U"}</AvatarFallback>
              </Avatar>
              <div className="flex flex-col flex-1 overflow-hidden">
                <span className="text-sm font-medium truncate">{user?.firstName} {user?.lastName}</span>
                <span className="text-xs text-muted-foreground truncate">{user?.username}</span>
              </div>
            </div>
            <Button variant="outline" className="w-full justify-start text-muted-foreground hover:text-foreground" onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </Button>
          </SidebarFooter>
        </Sidebar>
        <main className="flex-1 flex flex-col min-w-0">
          <div className="h-16 flex items-center px-4 md:hidden border-b border-border bg-card">
            <SidebarTrigger />
            <div className="ml-4 font-bold text-lg flex items-center gap-2">
              <div className="bg-primary text-primary-foreground p-1 rounded-md">
                <Activity className="w-4 h-4" />
              </div>
              ProjectHub
            </div>
          </div>
          <div className="flex-1 overflow-auto bg-background">
            <div className="container mx-auto p-6 md:p-8 max-w-7xl">
              {children}
            </div>
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
