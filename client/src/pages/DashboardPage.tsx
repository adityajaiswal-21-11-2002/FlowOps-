import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { recordsApi, reviewsApi } from '../api';
import { roleLabel } from '../utils/roleLabels';

export function DashboardPage() {
  const { currentWorkspace, user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ records: 0, pendingApprovals: 0 });

  useEffect(() => {
    if (!currentWorkspace) return;
    Promise.all([
      recordsApi.list(currentWorkspace.id, { limit: 1 }),
      reviewsApi.list(currentWorkspace.id, { status: 'pending', page: 1 }),
    ]).then(([records, approvals]) => {
      setStats({
        records: (records as { pagination: { total: number } }).pagination.total,
        pendingApprovals: (approvals as { pagination: { total: number } }).pagination.total,
      });
    }).catch(() => {});
  }, [currentWorkspace]);

  if (!currentWorkspace) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '80vh' }}>
        <div style={{ textAlign: 'center' }}>
        <h2 style={{ fontSize: '24px', marginBottom: '8px' }}>Welcome back, {user?.full_name}.</h2>
          <p style={{ color: 'var(--gray-600)' }}>Choose a workspace from the top bar to continue.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Overview</h1>
          <div className="text-sm text-gray" style={{ marginTop: "2px" }}>
            Workspace: {currentWorkspace.name}
          </div>
        </div>
        <span className="badge badge-blue">{roleLabel(currentWorkspace.role)}</span>
      </div>
      <div className="page-body">
        <div className="grid-3" style={{ marginBottom: "24px" }}>
          <div
            className="card stat-card stat-card-primary"
            style={{ cursor: "pointer" }}
            onClick={() => navigate("/records")}
          >
            <div style={{ fontSize: "12px", color: "var(--gray-600)", marginBottom: "6px" }}>
              Portfolio size
            </div>
            <div style={{ fontSize: "34px", fontWeight: "700", color: "var(--primary)" }}>
              {stats.records}
            </div>
            <div className="text-gray text-sm">Records currently tracked</div>
          </div>
          <div
            className="card stat-card stat-card-warning"
            style={{ cursor: "pointer" }}
            onClick={() => navigate("/approvals?status=pending")}
          >
            <div style={{ fontSize: "12px", color: "var(--gray-600)", marginBottom: "6px" }}>
              Team workload
            </div>
            <div
              style={{
                fontSize: "34px",
                fontWeight: "700",
                color: stats.pendingApprovals > 0 ? "#b45309" : "var(--gray-400)",
              }}
            >
              {stats.pendingApprovals}
            </div>
            <div className="text-gray text-sm">Requests waiting for review</div>
          </div>
          <div
            className="card stat-card stat-card-success"
            style={{ cursor: "pointer" }}
            onClick={() => navigate("/process_templates")}
          >
            <div style={{ fontSize: "12px", color: "var(--gray-600)", marginBottom: "6px" }}>
              Process control
            </div>
            <div style={{ fontSize: "34px", fontWeight: "700", color: "var(--success)" }}>⚙</div>
            <div className="text-gray text-sm">Open template library</div>
          </div>
        </div>

        <div className="grid-2" style={{ marginBottom: "24px", alignItems: "start" }}>
          <div className="card">
            <div className="card-title">Quick Actions</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <button className="btn btn-primary" onClick={() => navigate("/records?create=1")}>
                New record
              </button>
              <button className="btn btn-ghost" onClick={() => navigate("/records")}>
                Browse records
              </button>
              <button
                className="btn btn-primary"
                disabled={currentWorkspace.role !== "owner"}
                onClick={() => navigate("/process_templates?create=1")}
              >
                New template
              </button>
              <button className="btn btn-ghost" onClick={() => navigate("/approvals?status=pending")}>
                Review queue
              </button>
            </div>
          </div>
          <div className="card">
            <div className="card-title">Guidance</div>
            <ul className="text-sm text-gray" style={{ margin: 0, paddingLeft: "18px", lineHeight: 1.8 }}>
              <li>Use templates to standardize stage rules.</li>
              <li>Use record transitions to progress business flow.</li>
              <li>Review queue shows requests that need decisions.</li>
            </ul>
          </div>
        </div>

        <div className="alert alert-info">
          <strong>Access level:</strong> You are a <strong>{roleLabel(currentWorkspace.role)}</strong> in <strong>{currentWorkspace.name}</strong>.{' '}
          {currentWorkspace.role === 'owner' && 'You can manage templates, memberships, and review operations.'}
          {currentWorkspace.role === 'reviewer' && 'You can evaluate and vote on review requests.'}
          {currentWorkspace.role === 'contributor' && 'You can create records and progress them through stages.'}
          {currentWorkspace.role === 'observer' && 'You have read-only access.'}
        </div>
      </div>
    </>
  );
}
