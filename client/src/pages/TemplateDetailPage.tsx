import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { templatesApi } from "../api";
import { useAuth } from "../hooks/useAuth";
import { Template, TemplateState, TemplateTransition } from "../types";
import { stateBadgeClass } from "../utils/stateBadges";

interface TemplateDetail {
  template: Template;
  states: TemplateState[];
  transitions: (TemplateTransition & { from_state_name: string; to_state_name: string })[];
}

export function TemplateDetailPage() {
  const { templateId } = useParams<{ templateId: string }>();
  const { currentWorkspace } = useAuth();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<TemplateDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentWorkspace || !templateId) return;
    templatesApi
      .get(currentWorkspace.id, templateId)
      .then((r) => setDetail(r as unknown as TemplateDetail))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [currentWorkspace, templateId]);

  if (loading) return <div className="loading">Loading...</div>;
  if (!detail) return null;

  const template = detail.template;
  const { states, transitions } = detail;

  return (
    <>
      <div className="page-header">
        <div>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => navigate("/process_templates")}
            style={{ marginBottom: "4px" }}
          >
            ← Back to Templates
          </button>
          <h1>{template.name}</h1>
        </div>
        <span className="badge badge-gray">v{template.version}</span>
      </div>
      <div className="page-body">
        {template.description && (
          <div className="alert alert-info" style={{ marginBottom: "16px" }}>
            {template.description}
          </div>
        )}
        <div className="grid-2" style={{ alignItems: "start" }}>
          <div className="card">
            <div className="card-title">Stages ({states.length})</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {states.map((s: TemplateState) => (
                <div
                  key={s.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "8px 12px",
                    background: "var(--gray-50)",
                    borderRadius: "6px",
                  }}
                >
                  <span>
                    <span className={`badge ${stateBadgeClass(s.name)}`} style={{ marginRight: "8px" }}>
                      {s.name}
                    </span>
                  </span>
                  <div style={{ display: "flex", gap: "4px" }}>
                    {s.is_initial && <span className="badge badge-blue">Start</span>}
                    {s.is_terminal && <span className="badge badge-green">End</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="card">
            <div className="card-title">Actions ({transitions.length})</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {transitions.map((t) => (
                <div key={t.id} style={{ padding: "8px 12px", background: "var(--gray-50)", borderRadius: "6px" }}>
                  <div style={{ fontWeight: "500", marginBottom: "4px" }}>
                    {t.name ?? `${t.from_state_name} → ${t.to_state_name}`}
                  </div>
                  <div className="text-sm text-gray">
                    {t.from_state_name} → {t.to_state_name}
                  </div>
                  {t.requires_approval && (
                    <div className="mt-2">
                      <span className="badge badge-yellow">
                        Requires {t.approval_strategy} review rule
                        {t.approval_strategy === "quorum" && ` (${t.quorum_count})`}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
