import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { WorkspaceSelector } from "./WorkspaceSelector";

export function AppShell() {
  const { user, currentWorkspace, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="top-shell">
      <header className="top-header">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <h2 className="text-lg font-semibold">FlowOps Workspace</h2>
          <span className="text-sm top-muted">{user?.full_name}</span>
          <div className="ml-auto min-w-[280px]">
            <WorkspaceSelector />
          </div>
          <button
            className="top-logout"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>
      </header>
      {currentWorkspace && (
        <nav className="top-nav">
          <div className="mx-auto flex max-w-7xl items-center gap-1 px-4 py-2">
            <NavLink
              to="/records"
              className={({ isActive }) =>
                `top-nav-link ${isActive ? "active" : ""}`
              }
            >
              Records
            </NavLink>
            <NavLink
              to="/approvals"
              className={({ isActive }) =>
                `top-nav-link ${isActive ? "active" : ""}`
              }
            >
              Reviews
            </NavLink>
            <NavLink
              to="/process_templates"
              className={({ isActive }) =>
                `top-nav-link ${isActive ? "active" : ""}`
              }
            >
              Templates
            </NavLink>
            <NavLink
              to="/audit"
              className={({ isActive }) =>
                `top-nav-link ${isActive ? "active" : ""}`
              }
            >
              Activity
            </NavLink>
            <NavLink
              to="/delegations"
              className={({ isActive }) =>
                `top-nav-link ${isActive ? "active" : ""}`
              }
            >
              Delegations
            </NavLink>
            {currentWorkspace.role === "owner" && (
              <NavLink
                to="/contributors"
                className={({ isActive }) =>
                  `top-nav-link ${isActive ? "active" : ""}`
                }
              >
                Team
              </NavLink>
            )}
          </div>
        </nav>
      )}
      <main className="mx-auto w-full max-w-7xl">
        <Outlet />
      </main>
    </div>
  );
}
