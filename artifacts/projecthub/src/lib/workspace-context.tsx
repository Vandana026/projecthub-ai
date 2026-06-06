import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useListWorkspaces, useCreateWorkspace, Workspace } from "@workspace/api-client-react";

interface WorkspaceContextType {
  activeWorkspaceId: number | null;
  activeWorkspace: Workspace | null;
  setActiveWorkspaceId: (id: number) => void;
  workspaces: Workspace[];
  isLoading: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState<number | null>(() => {
    const saved = localStorage.getItem("activeWorkspaceId");
    return saved ? parseInt(saved, 10) : null;
  });

  const { data: workspaces = [], isLoading } = useListWorkspaces();
  const createWorkspace = useCreateWorkspace();

  const setActiveWorkspaceId = (id: number) => {
    setActiveWorkspaceIdState(id);
    localStorage.setItem("activeWorkspaceId", id.toString());
  };

  useEffect(() => {
    if (!isLoading) {
      if (workspaces.length > 0) {
        if (!activeWorkspaceId || !workspaces.find(w => w.id === activeWorkspaceId)) {
          setActiveWorkspaceId(workspaces[0].id);
        }
      } else {
        // Create default workspace if none exists
        createWorkspace.mutate(
          { data: { name: "My Workspace", slug: "my-workspace" } },
          {
            onSuccess: (newWorkspace) => {
              setActiveWorkspaceId(newWorkspace.id);
            }
          }
        );
      }
    }
  }, [workspaces, isLoading, activeWorkspaceId, createWorkspace]);

  const activeWorkspace = workspaces.find(w => w.id === activeWorkspaceId) || null;

  return (
    <WorkspaceContext.Provider value={{ activeWorkspaceId, activeWorkspace, setActiveWorkspaceId, workspaces, isLoading }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (context === undefined) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return context;
}
