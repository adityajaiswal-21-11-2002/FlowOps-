import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth';
import { workspacesApi } from '../api';
import { PaginatedResult, WorkspaceMembership } from '../types';
import { ApiError } from '../api';
import { roleLabel } from '../utils/roleLabels';

export function MembersPage() {
  const { currentWorkspace } = useAuth();
  const [result, setResult] = useState<PaginatedResult<WorkspaceMembership & { email: string; full_name: string }> | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!currentWorkspace) return;
    setLoading(true);
    try {
      const res = await workspacesApi.getMembers(currentWorkspace.id);
      setResult(res as unknown as PaginatedResult<WorkspaceMembership & { email: string; full_name: string }>);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [currentWorkspace]);

  useEffect(() => { loadMembers(); }, [loadMembers]);

  const handleRoleChange = async (userId: string, role: string) => {
    if (!currentWorkspace) return;
    try {
      await workspacesApi.updateMember(currentWorkspace.id, userId, role);
      await loadMembers();
    } catch (e) {
      alert(e instanceof ApiError ? e.message : 'Failed to update role');
    }
  };

  if (!currentWorkspace) {
    return <div className="page-body"><div className="empty-state"><h3>Select a Workspace</h3></div></div>;
  }

  return (
    <>
      <div className="page-header">
        <h1>Team Access</h1>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>Invite Member</button>
      </div>
      <div className="page-body">
        <div className="card">
          {loading ? (
            <div className="loading">Loading...</div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Joined on</th>
                    <th>Access</th>
                  </tr>
                </thead>
                <tbody>
                  {result?.data.map((m: WorkspaceMembership & { email: string; full_name: string }) => (
                    <tr key={m.id}>
                      <td>{m.full_name}</td>
                      <td className="text-gray">{m.email}</td>
                      <td>
                        <span className={`badge badge-gray`}>{roleLabel(m.role)}</span>
                      </td>
                      <td className="text-gray">{new Date(m.created_at).toLocaleDateString()}</td>
                      <td>
                        <select
                          value={m.role}
                          onChange={e => handleRoleChange(m.user_id, e.target.value)}
                          style={{ padding: '4px 8px', border: '1px solid var(--gray-200)', borderRadius: '4px', fontSize: '12px' }}
                        >
                          <option value="owner">Workspace Lead</option>
                          <option value="reviewer">Review Specialist</option>
                          <option value="contributor">Operations Member</option>
                          <option value="observer">Read-Only Viewer</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showAdd && (
        <AddMemberModal
          workspaceId={currentWorkspace.id}
          onClose={() => setShowAdd(false)}
          onAdded={() => { setShowAdd(false); loadMembers(); }}
        />
      )}
    </>
  );
}

function AddMemberModal({ workspaceId, onClose, onAdded }: {
  workspaceId: string;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [form, setForm] = useState({ email: '', role: 'contributor' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await workspacesApi.addMember(workspaceId, form);
      onAdded();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to add contributor');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2>Invite Member</h2>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required autoFocus />
          </div>
          <div className="form-group">
            <label>Access level</label>
            <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
              <option value="owner">Workspace Lead</option>
              <option value="reviewer">Review Specialist</option>
              <option value="contributor">Operations Member</option>
              <option value="observer">Read-Only Viewer</option>
            </select>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Sending...' : 'Send invite'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

