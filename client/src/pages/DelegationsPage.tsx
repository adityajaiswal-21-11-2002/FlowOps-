import { useCallback, useEffect, useState } from "react";
import { reviewsApi, ApiError, workspacesApi } from "../api";
import { useAuth } from "../hooks/useAuth";
import { ApprovalDelegation } from "../types";
import { roleLabel } from "../utils/roleLabels";

interface WorkspaceUserOption {
  user_id: string;
  full_name: string;
  email: string;
  role: string;
}

export function DelegationsPage() {
  const { currentWorkspace, user } = useAuth();
  const [delegations, setDelegations] = useState<ApprovalDelegation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState("");
  const [delegateOptions, setDelegateOptions] = useState<WorkspaceUserOption[]>([]);

  const loadDelegations = useCallback(async () => {
    if (!currentWorkspace) return;
    setLoading(true);
    setError("");
    try {
      const result = await reviewsApi.listDelegations(currentWorkspace.id);
      setDelegations(result as ApprovalDelegation[]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load delegations");
    } finally {
      setLoading(false);
    }
  }, [currentWorkspace]);

  const loadDelegateOptions = useCallback(async () => {
    if (!currentWorkspace) return;
    try {
      const result = await workspacesApi.getMembers(currentWorkspace.id);
      const allUsers = (result as { data: WorkspaceUserOption[] }).data;
      setDelegateOptions(allUsers ?? []);
    } catch {
      setDelegateOptions([]);
    }
  }, [currentWorkspace]);

  useEffect(() => {
    loadDelegations();
  }, [loadDelegations]);

  useEffect(() => {
    loadDelegateOptions();
  }, [loadDelegateOptions]);

  const canManage = ["owner", "reviewer"].includes(currentWorkspace?.role ?? "");

  if (!currentWorkspace) {
    return (
      <div className="page-body">
        <div className="empty-state">
          <h3>Select a Workspace</h3>
          <p>Pick a workspace to manage delegations.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Delegations</h1>
          <div className="text-sm text-gray" style={{ marginTop: "2px" }}>
            Delegate your review authority temporarily
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={loadDelegations}>
            Refresh
          </button>
          <button
            className="btn btn-primary"
            disabled={!canManage}
            onClick={() => setShowCreate(true)}
          >
            New delegation
          </button>
        </div>
      </div>
      <div className="page-body">
        {!canManage && (
          <div className="alert alert-info">
            Only Workspace Leads and Review Specialists can create delegations.
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}
        <div className="card">
          {loading ? (
            <div className="loading">Loading...</div>
          ) : delegations.length === 0 ? (
            <div className="empty-state">
              <h3>No delegations found</h3>
              <p>Create a delegation to allow another user to vote on your behalf.</p>
            </div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Delegate</th>
                    <th>Reason</th>
                    <th>Valid until</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {delegations.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <div>{d.delegate_name ?? "—"}</div>
                        <div className="text-sm text-gray">{d.delegate_email ?? "—"}</div>
                      </td>
                      <td className="text-gray">{d.reason ?? "—"}</td>
                      <td className="text-gray">
                        {d.valid_until ? new Date(d.valid_until).toLocaleString() : "No expiry"}
                      </td>
                      <td>
                        <span className={`badge ${d.is_active ? "badge-green" : "badge-gray"}`}>
                          {d.is_active ? "Active" : "Revoked"}
                        </span>
                      </td>
                      <td className="text-gray">{new Date(d.created_at).toLocaleDateString()}</td>
                      <td>
                        <button
                          className="btn btn-sm btn-danger"
                          disabled={!d.is_active}
                          onClick={async () => {
                            try {
                              await reviewsApi.revokeDelegation(currentWorkspace.id, d.id);
                              await loadDelegations();
                            } catch (err) {
                              setError(
                                err instanceof ApiError
                                  ? err.message
                                  : "Failed to revoke delegation",
                              );
                            }
                          }}
                        >
                          Revoke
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
        <CreateDelegationModal
          workspaceId={currentWorkspace.id}
          currentUserId={user?.id}
          options={delegateOptions}
          onClose={() => setShowCreate(false)}
          onCreated={async () => {
            setShowCreate(false);
            await loadDelegations();
          }}
        />
      )}
    </>
  );
}

function CreateDelegationModal({
  workspaceId,
  currentUserId,
  options,
  onClose,
  onCreated,
}: {
  workspaceId: string;
  currentUserId?: string;
  options: WorkspaceUserOption[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    delegate_email: "",
    valid_until_date: "",
    valid_until_time: "",
    reason: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const validUntil =
        form.valid_until_date && form.valid_until_time
          ? new Date(`${form.valid_until_date}T${form.valid_until_time}`).toISOString()
          : undefined;

      await reviewsApi.createDelegation(workspaceId, {
        delegate_email: form.delegate_email,
        valid_until: validUntil,
        reason: form.reason || undefined,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create delegation");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Create Delegation</h2>
        <div className="alert alert-info" style={{ marginBottom: "12px" }}>
          Delegation allows another user to cast review votes on your behalf.
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Delegate user</label>
            <select
              value={form.delegate_email}
              onChange={(e) =>
                setForm((f) => ({ ...f, delegate_email: e.target.value }))
              }
              required
              autoFocus
            >
              <option value="">Select an eligible workspace member</option>
              {options
                .filter((u) => !currentUserId || u.user_id !== currentUserId)
                .map((u) => (
                  <option key={u.user_id} value={u.email}>
                    {u.full_name} ({u.email}) — {roleLabel(u.role)}
                  </option>
                ))}
            </select>
          </div>
          <div className="grid-2" style={{ gap: "12px" }}>
            <div className="form-group">
              <label>Valid until date (optional)</label>
              <input
                type="date"
                value={form.valid_until_date}
                onChange={(e) =>
                  setForm((f) => ({ ...f, valid_until_date: e.target.value }))
                }
              />
            </div>
            <div className="form-group">
              <label>Valid until time (optional)</label>
              <input
                type="time"
                value={form.valid_until_time}
                onChange={(e) =>
                  setForm((f) => ({ ...f, valid_until_time: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="form-group">
            <label>Reason (optional)</label>
            <textarea
              rows={3}
              value={form.reason}
              onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            />
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Creating..." : "Create delegation"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


