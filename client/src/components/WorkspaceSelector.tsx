import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { workspacesApi } from "../api";
import { useAuth } from "../hooks/useAuth";
import { Workspace } from "../types";
import { roleLabel } from "../utils/roleLabels";

export function WorkspaceSelector() {
  const { currentWorkspace, setCurrentWorkspace } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    workspacesApi
      .list({ limit: 50 })
      .then((res) => setWorkspaces(res.data as Workspace[]))
      .catch(() => setWorkspaces([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ padding: "8px 16px", color: "var(--gray-400)", fontSize: "12px" }}>
        Loading workspaces...
      </div>
    );
  }

  if (workspaces.length === 0) {
    return (
      <div style={{ padding: "8px 16px" }}>
        <Link to="/workspaces/new" style={{ color: "var(--primary)", fontSize: "12px" }}>
          + Start a workspace
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div
        style={{
          padding: "4px 16px",
          fontSize: "11px",
          color: "var(--gray-400)",
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          marginBottom: "4px",
        }}
      >
        Workspace
      </div>
      {workspaces.map((w) => (
        <div
          key={w.id}
          className={`workspace-option ${currentWorkspace?.id === w.id ? "selected" : ""}`}
          onClick={() => setCurrentWorkspace(w)}
        >
          <div className="name">{w.name}</div>
          <div className="role">{roleLabel((w as { role?: string }).role ?? "contributor")}</div>
        </div>
      ))}
    </div>
  );
}
