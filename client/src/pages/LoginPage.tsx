import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-box card">
        <h1>FlowOps Portal</h1>
        <p>Sign in to continue</p>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Signing in...' : 'Enter workspace'}
          </button>
        </form>
        <p className="text-sm text-gray mt-4" style={{ textAlign: 'center' }}>
          New here? <Link to="/register" style={{ color: 'var(--primary)' }}>Create profile</Link>
        </p>
        <div className="alert alert-info mt-4" style={{ fontSize: '12px' }}>
          <strong>Sample users:</strong><br />
          lead@novaops.io / Portal@2026! (Workspace Lead)<br />
          reviewer@novaops.io / Portal@2026! (Review Specialist)<br />
          member@novaops.io / Portal@2026! (Operations Member)
        </div>
      </div>
    </div>
  );
}
