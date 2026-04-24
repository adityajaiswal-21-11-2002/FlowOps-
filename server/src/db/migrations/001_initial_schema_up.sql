-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- USERS & AUTH
-- ============================================================
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);

-- ============================================================
-- WORKSPACES
-- ============================================================
CREATE TABLE workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_workspaces_slug ON workspaces(slug);

-- ============================================================
-- WORKSPACE MEMBERSHIPS (multi-workspace user roles)
-- ============================================================
DO $$
BEGIN
  CREATE TYPE workspace_role AS ENUM ('owner', 'contributor', 'reviewer', 'observer');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE workspace_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role workspace_role NOT NULL DEFAULT 'contributor',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, user_id)
);

CREATE INDEX idx_memberships_workspace ON workspace_memberships(workspace_id);
CREATE INDEX idx_memberships_user ON workspace_memberships(user_id);

-- ============================================================
-- TEMPLATES
-- ============================================================
CREATE TABLE process_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by_user_id UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_process_templates_workspace ON process_templates(workspace_id);
CREATE UNIQUE INDEX idx_process_templates_workspace_name ON process_templates(workspace_id, name) WHERE is_active = true;

-- ============================================================
-- TEMPLATE STATES
-- ============================================================
CREATE TABLE process_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES process_templates(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  is_initial BOOLEAN NOT NULL DEFAULT false,
  is_terminal BOOLEAN NOT NULL DEFAULT false,
  position_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (template_id, name)
);

CREATE INDEX idx_states_template ON process_stages(template_id);
CREATE INDEX idx_states_workspace ON process_stages(workspace_id);

-- ============================================================
-- TEMPLATE TRANSITIONS
-- ============================================================
DO $$
BEGIN
  CREATE TYPE approval_strategy AS ENUM ('none', 'single', 'all', 'quorum');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE process_moves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES process_templates(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  from_stage_id UUID NOT NULL REFERENCES process_stages(id) ON DELETE CASCADE,
  to_stage_id UUID NOT NULL REFERENCES process_stages(id) ON DELETE CASCADE,
  name VARCHAR(100),
  requires_approval BOOLEAN NOT NULL DEFAULT false,
  approval_strategy approval_strategy NOT NULL DEFAULT 'none',
  quorum_count INTEGER, -- used when strategy = 'quorum'
  allowed_roles workspace_role[], -- NULL means all roles allowed
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (template_id, from_stage_id, to_stage_id),
  CHECK (from_stage_id != to_stage_id),
  CHECK (
    (requires_approval = false AND approval_strategy = 'none') OR
    (requires_approval = true AND approval_strategy != 'none')
  ),
  CHECK (
    (approval_strategy != 'quorum') OR
    (approval_strategy = 'quorum' AND quorum_count IS NOT NULL AND quorum_count > 0)
  )
);

CREATE INDEX idx_transitions_template ON process_moves(template_id);
CREATE INDEX idx_transitions_from_state ON process_moves(from_stage_id);
CREATE INDEX idx_transitions_workspace ON process_moves(workspace_id);

-- ============================================================
-- RECORDS
-- ============================================================
CREATE TABLE records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  template_id UUID NOT NULL REFERENCES process_templates(id),
  current_stage_id UUID NOT NULL REFERENCES process_stages(id),
  title VARCHAR(500) NOT NULL,
  description TEXT,
  metadata JSONB DEFAULT '{}',
  version INTEGER NOT NULL DEFAULT 1, -- optimistic lock
  created_by_user_id UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_records_workspace ON records(workspace_id);
CREATE INDEX idx_records_template ON records(template_id);
CREATE INDEX idx_records_state ON records(current_stage_id);
CREATE INDEX idx_records_created_by_user_id ON records(created_by_user_id);

-- ============================================================
-- APPROVAL REQUESTS
-- ============================================================
DO $$
BEGIN
  CREATE TYPE approval_status AS ENUM ('pending', 'approved', 'rejected', 'cancelled', 'superseded');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE review_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  record_id UUID NOT NULL REFERENCES records(id) ON DELETE CASCADE,
  transition_id UUID NOT NULL REFERENCES process_moves(id),
  requested_by_user_id UUID NOT NULL REFERENCES users(id),
  status approval_status NOT NULL DEFAULT 'pending',
  idempotency_key VARCHAR(255),
  required_approvals_snapshot INTEGER,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, idempotency_key)
);

CREATE INDEX idx_review_requests_record ON review_requests(record_id);
CREATE INDEX idx_review_requests_workspace ON review_requests(workspace_id);
CREATE INDEX idx_review_requests_status ON review_requests(status);

-- ============================================================
-- APPROVAL VOTES
-- ============================================================
DO $$
BEGIN
  CREATE TYPE vote_decision AS ENUM ('approved', 'rejected');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE review_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_request_id UUID NOT NULL REFERENCES review_requests(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  voter_id UUID NOT NULL REFERENCES users(id),
  delegated_from_id UUID REFERENCES users(id), -- original reviewer if delegated
  decision vote_decision NOT NULL,
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (approval_request_id, voter_id) -- one vote per reviewer per request
);

CREATE INDEX idx_votes_request ON review_votes(approval_request_id);
CREATE INDEX idx_votes_voter ON review_votes(voter_id);

-- ============================================================
-- APPROVAL DELEGATIONS
-- ============================================================
CREATE TABLE review_delegations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  delegator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delegate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ, -- NULL = indefinite
  is_active BOOLEAN NOT NULL DEFAULT true,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (delegator_id != delegate_id),
  UNIQUE (workspace_id, delegator_id, delegate_id, is_active)
);

CREATE INDEX idx_delegations_delegator ON review_delegations(delegator_id, workspace_id);
CREATE INDEX idx_delegations_delegate ON review_delegations(delegate_id, workspace_id);
CREATE INDEX idx_delegations_active ON review_delegations(workspace_id, is_active) WHERE is_active = true;

-- ============================================================
-- AUDIT LOG (immutable)
-- ============================================================
DO $$
BEGIN
  CREATE TYPE audit_action AS ENUM (
  'user.registered',
  'user.logged_in',
  'workspace.created',
  'workspace.membership_added',
  'workspace.membership_updated',
  'template.created',
  'template.updated',
  'template.state_added',
  'template.transition_added',
  'record.created',
  'record.transition_requested',
  'record.transitioned',
  'approval_request.created',
  'approval_request.cancelled',
  'approval_vote.cast',
  'approval_request.resolved',
  'delegation.created',
  'delegation.revoked'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id), -- nullable for system events
  actor_id UUID REFERENCES users(id),
  action audit_action NOT NULL,
  entity_type VARCHAR(100),
  entity_id UUID,
  before_state JSONB,
  after_state JSONB,
  metadata JSONB DEFAULT '{}',
  ip_address INET,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Audit log is append-only - prevent updates and deletes via trigger
CREATE OR REPLACE FUNCTION prevent_audit_modification()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are immutable';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_no_update
  BEFORE UPDATE ON activity_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_modification();

CREATE TRIGGER audit_no_delete
  BEFORE DELETE ON activity_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_modification();

CREATE INDEX idx_audit_workspace ON activity_logs(workspace_id);
CREATE INDEX idx_audit_actor ON activity_logs(actor_id);
CREATE INDEX idx_audit_entity ON activity_logs(entity_type, entity_id);
CREATE INDEX idx_audit_action ON activity_logs(action);
CREATE INDEX idx_audit_created_at ON activity_logs(created_at DESC);

-- ============================================================
-- AUTO-UPDATE updated_at
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER workspaces_updated_at BEFORE UPDATE ON workspaces
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER memberships_updated_at BEFORE UPDATE ON workspace_memberships
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER process_templates_updated_at BEFORE UPDATE ON process_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER records_updated_at BEFORE UPDATE ON records
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER review_requests_updated_at BEFORE UPDATE ON review_requests
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
