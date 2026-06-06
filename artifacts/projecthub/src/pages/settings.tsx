import { useEffect } from "react";
import { useWorkspace } from "@/lib/workspace-context";
import { useUpdateWorkspace, getListWorkspacesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Settings2, Building2 } from "lucide-react";

const settingsSchema = z.object({
  name: z.string().min(1, "Workspace name is required"),
  description: z.string().optional(),
});

export default function Settings() {
  const { activeWorkspaceId, activeWorkspace } = useWorkspace();
  const queryClient = useQueryClient();

  const form = useForm<z.infer<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  useEffect(() => {
    if (activeWorkspace) {
      form.reset({
        name: activeWorkspace.name || "",
        description: activeWorkspace.description || "",
      });
    }
  }, [activeWorkspace, form]);

  const updateWorkspace = useUpdateWorkspace({
    mutation: {
      onSuccess: () => {
        toast.success("Workspace settings updated");
        queryClient.invalidateQueries({ queryKey: getListWorkspacesQueryKey() });
      },
      onError: () => {
        toast.error("Failed to update workspace");
      }
    }
  });

  function onSubmit(data: z.infer<typeof settingsSchema>) {
    if (!activeWorkspaceId) return;
    updateWorkspace.mutate({
      workspaceId: activeWorkspaceId,
      data
    });
  }

  if (!activeWorkspaceId) return null;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Manage your workspace preferences and configuration.</p>
      </div>

      <Card className="bg-card/50 backdrop-blur-sm border-border/50">
        <CardHeader>
          <div className="flex items-center gap-2 mb-1">
            <Building2 className="w-5 h-5 text-primary" />
            <CardTitle>Workspace Profile</CardTitle>
          </div>
          <CardDescription>
            Update your workspace name and description.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <Label>Workspace Name</Label>
                    <FormControl>
                      <Input {...field} className="max-w-md" />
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
                      <Textarea {...field} className="max-w-md min-h-[100px]" placeholder="Briefly describe what this workspace is for." />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="pt-4 border-t border-border/50">
                <Button type="submit" disabled={updateWorkspace.isPending}>
                  {updateWorkspace.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card className="bg-card/50 backdrop-blur-sm border-border/50 border-destructive/20 mt-8">
        <CardHeader>
          <CardTitle className="text-destructive">Danger Zone</CardTitle>
          <CardDescription>
            Irreversible and destructive actions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-4 bg-destructive/5 rounded-lg border border-destructive/20">
            <div>
              <h4 className="font-medium text-foreground">Delete Workspace</h4>
              <p className="text-sm text-muted-foreground">Permanently remove this workspace and all its data.</p>
            </div>
            <Button variant="destructive">Delete Workspace</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
