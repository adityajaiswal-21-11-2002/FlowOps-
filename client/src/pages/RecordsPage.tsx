import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ApiError, recordsApi, templatesApi } from "../api";
import { useAuth } from "../hooks/useAuth";
import { PaginatedResult, RecordEntity, Template } from "../types";
import { stateBadgeClass } from "../utils/stateBadges";

export function RecordsPage() {
  const { currentWorkspace } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [result, setResult] = useState<PaginatedResult<RecordEntity> | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [templateFilter, setTemplateFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const loadRecords = useCallback(async () => {
    if (!currentWorkspace) return;
    setLoading(true);
    try {
      const res = await recordsApi.list(currentWorkspace.id, {
        page,
        search: search || undefined,
        template_id: templateFilter || undefined,
      });
      setResult(res as PaginatedResult<RecordEntity>);
    } finally {
      setLoading(false);
    }
  }, [currentWorkspace, page, search, templateFilter]);

  useEffect(() => {
    if (!currentWorkspace) return;
    templatesApi
      .list(currentWorkspace.id, { page: 1 })
      .then((r) => setTemplates(r.data as Template[]))
      .catch(() => undefined);
  }, [currentWorkspace]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (
      params.get("create") === "1" &&
      ["owner", "contributor", "reviewer"].includes(currentWorkspace?.role ?? "")
    ) {
      setShowCreate(true);
    }
  }, [location.search, currentWorkspace]);

  if (!currentWorkspace) {
    return (
      <div className="page-body">
        <div className="empty-state">
          <h3>Select a Workspace</h3>
          <p>Choose a workspace from the sidebar to view records.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Records</h1>
          <div className="text-sm text-gray" style={{ marginTop: "2px" }}>
            Track business entities across lifecycle stages
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={loadRecords}>
            Refresh list
          </button>
          {["owner", "contributor", "reviewer"].includes(currentWorkspace.role ?? "") && (
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
              Create record
            </button>
          )}
        </div>
      </div>
      <div className="page-body">
        <div className="card" style={{ marginBottom: "16px" }}>
          <div className="flex gap-3">
            <input
              placeholder="Search records..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{
                flex: 1,
                padding: "8px 12px",
                border: "1px solid var(--gray-200)",
                borderRadius: "6px",
              }}
            />
            <select
              value={templateFilter}
              onChange={(e) => {
                setTemplateFilter(e.target.value);
                setPage(1);
              }}
              style={{ padding: "8px 12px", border: "1px solid var(--gray-200)", borderRadius: "6px" }}
            >
              <option value="">All templates</option>
              {templates.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="card">
          {loading ? (
            <div className="loading">Loading...</div>
          ) : !result?.data.length ? (
            <div className="empty-state">
              <h3>No records found</h3>
              <p>Create your first record to get started.</p>
            </div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Template</th>
                    <th>Stage</th>
                    <th>Created by</th>
                    <th>Updated at</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((record) => (
                    <tr key={record.id}>
                      <td>{record.title}</td>
                      <td>
                        <span className="badge badge-blue">{record.template_name ?? "—"}</span>
                      </td>
                      <td>
                        <span className={`badge ${stateBadgeClass(record.current_state_name)}`}>
                          {record.current_state_name}
                        </span>
                      </td>
                      <td>{record.created_by_user_id_name}</td>
                      <td className="text-gray">{new Date(record.updated_at).toLocaleDateString()}</td>
                      <td>
                        <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/records/${record.id}`)}>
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
        <CreateRecordModal
          workspaceId={currentWorkspace.id}
          templates={templates}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            loadRecords();
          }}
        />
      )}
    </>
  );
}

function CreateRecordModal({
  workspaceId,
  templates,
  onClose,
  onCreated,
}: {
  workspaceId: string;
  templates: Template[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    template_id: templates[0]?.id ?? "",
    title: "",
    description: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.template_id) {
      setError("Select a template");
      return;
    }
    setLoading(true);
    try {
      await recordsApi.create(workspaceId, {
        template_id: form.template_id,
        title: form.title,
        description: form.description || undefined,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create record");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Create Record</h2>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Template</label>
            <select
              value={form.template_id}
              onChange={(e) => setForm((f) => ({ ...f, template_id: e.target.value }))}
              required
            >
              {templates.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={3}
            />
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Creating..." : "Create record"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
