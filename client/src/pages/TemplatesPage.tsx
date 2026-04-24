import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ApiError, templatesApi } from "../api";
import { useAuth } from "../hooks/useAuth";
import { PaginatedResult, Template } from "../types";

const FIXED_TEMPLATE_STATES = [
  {
    name: "Backlog",
    is_initial: true,
    is_terminal: false,
    position_order: 0,
  },
  {
    name: "Review",
    is_initial: false,
    is_terminal: false,
    position_order: 1,
  },
  {
    name: "Approved",
    is_initial: false,
    is_terminal: false,
    position_order: 2,
  },
  {
    name: "Implemented",
    is_initial: false,
    is_terminal: true,
    position_order: 3,
  },
  {
    name: "Rejected",
    is_initial: false,
    is_terminal: true,
    position_order: 4,
  },
] as const;

const FIXED_TEMPLATE_TRANSITIONS = [
  {
    from_state: "Backlog",
    to_state: "Review",
    name: "Start",
    requires_approval: false,
    approval_strategy: "none",
    allowed_roles: ["owner", "contributor"],
  },
  {
    from_state: "Review",
    to_state: "Approved",
    name: "Approve",
    requires_approval: true,
    approval_strategy: "single",
    allowed_roles: ["owner", "reviewer"],
  },
  {
    from_state: "Approved",
    to_state: "Implemented",
    name: "Implement",
    requires_approval: false,
    approval_strategy: "none",
    allowed_roles: ["owner", "contributor"],
  },
  {
    from_state: "Review",
    to_state: "Rejected",
    name: "Reject",
    requires_approval: true,
    approval_strategy: "single",
    allowed_roles: ["owner", "reviewer"],
  },
  {
    from_state: "Rejected",
    to_state: "Backlog",
    name: "Reopen",
    requires_approval: false,
    approval_strategy: "none",
    allowed_roles: ["owner", "contributor"],
  },
] as const;

export function TemplatesPage() {
  const { currentWorkspace } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [result, setResult] = useState<PaginatedResult<Template> | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const loadTemplates = useCallback(async () => {
    if (!currentWorkspace) return;
    setLoading(true);
    try {
      const res = await templatesApi.list(currentWorkspace.id);
      setResult(res as PaginatedResult<Template>);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [currentWorkspace]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("create") === "1" && currentWorkspace?.role === "owner") {
      setShowCreate(true);
    }
  }, [location.search, currentWorkspace]);

  if (!currentWorkspace) {
    return (
      <div className="page-body">
        <div className="empty-state">
          <h3>Select a Workspace</h3>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Templates</h1>
          <div className="text-sm text-gray" style={{ marginTop: "2px" }}>
            Define and manage your template blueprints
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={loadTemplates}>
            Refresh list
          </button>
          {currentWorkspace.role === "owner" && (
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
              Create template
            </button>
          )}
        </div>
      </div>
      <div className="page-body">
        <div className="card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "12px",
            }}
          >
            <div className="text-sm text-gray">
              {result?.pagination?.total ?? 0} templates in this workspace
            </div>
            {currentWorkspace.role === "owner" && (
              <button className="btn btn-sm btn-ghost" onClick={() => setShowCreate(true)}>
                + New
              </button>
            )}
          </div>
          {loading ? (
            <div className="loading">Loading...</div>
          ) : !result?.data.length ? (
            <div className="empty-state">
              <h3>No templates found</h3>
              {currentWorkspace.role === "owner" && <p>Create a template to get started.</p>}
            </div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Revision</th>
                    <th>Author</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((wf: Template) => (
                    <tr key={wf.id}>
                      <td>
                        <strong>{wf.name}</strong>
                      </td>
                      <td className="text-gray">{wf.description ?? "—"}</td>
                      <td>
                        <span className="badge badge-gray">v{wf.version}</span>
                      </td>
                      <td>
                        {(wf as { created_by_user_id_name?: string }).created_by_user_id_name ?? "—"}
                      </td>
                      <td>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => navigate(`/process_templates/${wf.id}`)}
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showCreate && (
        <CreateTemplateModal
          workspaceId={currentWorkspace.id}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            loadTemplates();
          }}
        />
      )}
    </>
  );
}

function CreateTemplateModal({
  workspaceId,
  onClose,
  onCreated,
}: {
  workspaceId: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await templatesApi.create(workspaceId, {
        name: form.name,
        description: form.description,
        states: FIXED_TEMPLATE_STATES,
        transitions: FIXED_TEMPLATE_TRANSITIONS,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create template");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Create Template</h2>
        <div className="alert alert-info" style={{ marginBottom: "16px" }}>
          This always generates the fixed flow: <strong>Backlog</strong> (Start) →{" "}
          <strong>Review</strong> → <strong>Approved</strong> →{" "}
          <strong>Implemented</strong> (End) and <strong>Rejected</strong> (End), with 5
          predefined actions.
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Starter layout</label>
            <select disabled value="fixed-backlog-review-flow">
              <option value="fixed-backlog-review-flow">Backlog {"->"} Review {"->"} Approved/Implemented or Rejected</option>
            </select>
          </div>
          <div className="form-group">
            <label>Template name</label>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>Template description</label>
            <input
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Creating..." : "Create template"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
