import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../api';
import { User, Workspace } from '../types';
import {
  clearToken,
  loadToken,
  loadWorkspace,
  saveToken,
  saveWorkspace,
} from "../state/sessionStore";

interface AuthContextType {
  user: User | null;
  token: string | null;
  currentWorkspace: Workspace | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName: string) => Promise<void>;
  logout: () => void;
  setCurrentWorkspace: (workspace: Workspace | null) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(loadToken());
  const [currentWorkspace, setCurrentWorkspaceState] = useState<Workspace | null>(loadWorkspace);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (token) {
      authApi.me()
        .then((u) => setUser(u as User))
        .catch(() => {
          clearToken();
          setToken(null);
        })
        .finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, [token]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await authApi.login({ email, password });
    saveToken(result.token);
    setToken(result.token);
    setUser(result.user as User);
  }, []);

  const register = useCallback(async (email: string, password: string, fullName: string) => {
    const result = await authApi.register({ email, password, full_name: fullName });
    saveToken(result.token);
    setToken(result.token);
    setUser(result.user as User);
  }, []);

  const logout = useCallback(() => {
    clearToken();
    saveWorkspace(null);
    setToken(null);
    setUser(null);
    setCurrentWorkspaceState(null);
  }, []);

  const setCurrentWorkspace = useCallback((workspace: Workspace | null) => {
    setCurrentWorkspaceState(workspace);
    saveWorkspace(workspace);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, currentWorkspace, isLoading, login, register, logout, setCurrentWorkspace }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
