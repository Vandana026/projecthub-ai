import { useState, useEffect, useCallback } from "react";

export interface AuthUser { 
  id: string; 
  username: string | null; 
  firstName: string | null; 
  lastName: string | null; 
  profileImageUrl: string | null; 
  email: string | null; 
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/user", { credentials: "include" })
      .then(r => r.json())
      .then((d: { isAuthenticated: boolean; user: AuthUser | null }) => { 
        if (!cancelled) { 
          setUser(d.user ?? null); 
          setIsLoading(false); 
        } 
      })
      .catch(() => { 
        if (!cancelled) { 
          setUser(null); 
          setIsLoading(false); 
        } 
      });
    return () => { cancelled = true; };
  }, []);

  const login = useCallback(() => { 
    window.location.href = "/api/login?returnTo=/"; 
  }, []);
  
  const logout = useCallback(() => { 
    window.location.href = "/api/logout"; 
  }, []);

  return { user, isLoading, isAuthenticated: !!user, login, logout };
}
