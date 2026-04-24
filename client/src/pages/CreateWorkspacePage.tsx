import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { workspacesApi, ApiError } from "../api";
import { useAuth } from "../hooks/useAuth";

export function CreateWorkspacePage() {
  const navigate = useNavigate();
  const { setCurrentWorkspace } = useAuth();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const created = await workspacesApi.create({ name, slug });
      setCurrentWorkspace({ ...created, role: "owner" });
      navigate("/records");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create workspace");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-body">
      <div className="card" style={{ maxWidth: 520 }}>
        <h2 className="card-title">Create Workspace</h2>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={onSubmit}>
          <div className="form-group">
            <label>Workspace name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
            />
          </div>
          <div className="form-group">
            <label>Slug</label>
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              required
              minLength={2}
            />
          </div>
          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? "Creating..." : "Create Workspace"}
          </button>
        </form>
      </div>
    </div>
  );
}
