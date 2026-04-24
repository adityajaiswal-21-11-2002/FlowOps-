import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ApiError, recordsApi } from "../api";
import { useAuth } from "../hooks/useAuth";
import { ApprovalRequest, RecordEntity, TemplateTransition } from "../types";
import { stateBadgeClass } from "../utils/stateBadges";

interface RecordDetail {
  record: RecordEntity;
  transitions: TemplateTransition[];
  pendingApprovals: ApprovalRequest[];
}

export function RecordDetailPage() {
  const { recordId } = useParams<{ recordId: string }>();
  const { currentWorkspace } = useAuth();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<RecordDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [transitionError, setTransitionError] = useState("");
  const [transitioning, setTransitioning] = useState(false);
  const [transitionModal, setTransitionModal] = useState<{
    id: string;
    label: string;
    target: string;
    needsReview: boolean;
  } | null>(null);

  const loadRecord = async () => {
    if (!currentWorkspace || !recordId) return;
    try {
      const result = await recordsApi.get(currentWorkspace.id, recordId);
      setDetail(result as unknown as RecordDetail);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to load record");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecord();
  }, [currentWorkspace, recordId]);

  const handleTransition = async (transitionId: string) => {
    if (!currentWorkspace || !detail) return;
    const currentRecord = detail.record;
    setTransitioning(true);
    setTransitionError("");
    try {
      await recordsApi.transition(currentWorkspace.id, recordId!, {
        transition_id: transitionId,
        version: currentRecord.version,
        idempotency_key: `${recordId}-${transitionId}-${Date.now()}`,
      });
      await loadRecord();
    } catch (e) {
      setTransitionError(e instanceof ApiError ? e.message : "Transition failed");
    } finally {
      setTransitioning(false);
    }
  };

  if (loading) return <div className="loading">Loading...</div>;
  if (error) {
    return (
      <div className="page-body">
        <div className="alert alert-error">{error}</div>
      </div>
    );
  }
  if (!detail) return null;

  const record = detail.record;
  const { transitions, pendingApprovals } = detail;
  const roleCanAdvance = ["owner", "contributor", "reviewer"].includes(currentWorkspace?.role ?? "");

  return (
    <>
      <div className="page-header">
        <div>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate("/records")} style={{ marginBottom: "4px" }}>
            ← Back to Records
          </button>
          <h1>{record.title}</h1>
        </div>
        <span
          className={`badge ${stateBadgeClass(record.current_state_name)}`}
          style={{ fontSize: "14px", padding: "4px 12px" }}
        >
          {record.current_state_name}
        </span>
      </div>
      <div className="page-body">
        <div className="grid-2" style={{ gap: "16px", alignItems: "start" }}>
          <div>
            <div className="card">
              <div className="card-title">Record Summary</div>
              {record.description && <p className="text-gray" style={{ marginBottom: "16px" }}>{record.description}</p>}
              <table style={{ width: "100%" }}>
                <tbody>
                  <tr>
                    <td style={{ padding: "6px 0", color: "var(--gray-600)", width: "120px" }}>Template</td>
                    <td>
                      <span className="badge badge-blue">{record.template_name ?? "—"}</span>
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: "6px 0", color: "var(--gray-600)" }}>Submitted by</td>
                    <td>{record.created_by_user_id_name}</td>
                  </tr>
                  <tr>
                    <td style={{ padding: "6px 0", color: "var(--gray-600)" }}>Created at</td>
                    <td>{new Date(record.created_at).toLocaleString()}</td>
                  </tr>
                  <tr>
                    <td style={{ padding: "6px 0", color: "var(--gray-600)" }}>Revision</td>
                    <td>v{record.version}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {pendingApprovals.length > 0 && (
              <div className="card mt-4">
                <div className="card-title">Open Review Requests</div>
                {pendingApprovals.map((apr: ApprovalRequest) => (
                  <div key={apr.id} style={{ marginBottom: "8px" }}>
                    <div className="flex items-center justify-between">
                      <span className="badge status-pending">Waiting for review</span>
                      <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/approvals/${apr.id}`)}>
                        Open request
                      </button>
                    </div>
                    <div className="text-sm text-gray mt-2">Requested on {new Date(apr.created_at).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">Available Actions</div>
            {transitionError && <div className="alert alert-error">{transitionError}</div>}
            {transitions.length === 0 ? (
              <div className="empty-state" style={{ padding: "24px 0" }}>
                <p>No actions are available for this stage.</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {transitions.map((t: TemplateTransition) => (
                  <div
                    key={t.id}
                    style={{
                      border: "1px solid var(--gray-200)",
                      borderRadius: "6px",
                      padding: "12px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      background: t.requires_approval ? "var(--action-warning-bg)" : "var(--action-neutral-bg)",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: "500" }}>{t.name ?? `Move to ${t.to_state_name}`}</div>
                      <div className="text-sm text-gray" style={{ marginTop: "2px" }}>
                        Destination: <strong>{t.to_state_name}</strong>
                        {t.requires_approval && (
                          <span className="text-xs" style={{ marginLeft: "8px", color: "var(--gray-500)" }}>
                            Sends a review request before completion
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      className={`btn btn-sm ${t.requires_approval ? "btn-primary" : "btn-success"}`}
                      disabled={transitioning || pendingApprovals.length > 0 || !roleCanAdvance}
                      onClick={() =>
                        setTransitionModal({
                          id: t.id,
                          label: t.name ?? "Advance record",
                          target: t.to_state_name ?? "next stage",
                          needsReview: t.requires_approval,
                        })
                      }
                    >
                      {transitioning ? "Applying..." : t.requires_approval ? "Request review" : "Apply now"}
                    </button>
                  </div>
                ))}
              </div>
            )}
            {pendingApprovals.length > 0 && (
              <div className="alert alert-info mt-4">Actions are locked while a review request is open.</div>
            )}
            {!roleCanAdvance && (
              <div className="alert alert-info mt-4">
                Your current role can view records but cannot move them forward.
              </div>
            )}
          </div>
        </div>
      </div>
      {transitionModal && (
        <div className="modal-overlay" onClick={() => setTransitionModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Confirm Action</h2>
            <p className="text-gray" style={{ marginBottom: "16px" }}>
              You are about to run <strong>{transitionModal.label}</strong> and move this record to{" "}
              <strong>{transitionModal.target}</strong>.
              {transitionModal.needsReview &&
                " This will create a review request instead of finalizing immediately."}
            </p>
            {transitionError && <div className="alert alert-error" style={{ marginBottom: "12px" }}>{transitionError}</div>}
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setTransitionModal(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={transitioning}
                onClick={async () => {
                  const id = transitionModal.id;
                  setTransitionModal(null);
                  await handleTransition(id);
                }}
              >
                {transitioning ? "Applying..." : "Confirm action"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
