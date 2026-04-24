export type WorkspaceRole = 'owner' | 'contributor' | 'reviewer' | 'observer';
export type ApprovalStrategy = 'none' | 'single' | 'all' | 'quorum';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'superseded';
export type VoteDecision = 'approved' | 'rejected';
export type AuditAction =
  | 'user.registered'
  | 'user.logged_in'
  | 'workspace.created'
  | 'workspace.membership_added'
  | 'workspace.membership_updated'
  | 'template.created'
  | 'template.updated'
  | 'template.state_added'
  | 'template.transition_added'
  | 'record.created'
  | 'record.transition_requested'
  | 'record.transitioned'
  | 'approval_request.created'
  | 'approval_request.cancelled'
  | 'approval_vote.cast'
  | 'approval_request.resolved'
  | 'delegation.created'
  | 'delegation.revoked';

export interface User {
  id: string;
  email: string;
  full_name: string;
  created_at: Date;
  updated_at: Date;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  created_at: Date;
  updated_at: Date;
}

export interface WorkspaceMembership {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  created_at: Date;
  updated_at: Date;
}

export interface Template {
  id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  version: number;
  is_active: boolean;
  created_by_user_id: string;
  created_at: Date;
  updated_at: Date;
}

export interface TemplateState {
  id: string;
  template_id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  is_initial: boolean;
  is_terminal: boolean;
  position_order: number;
  created_at: Date;
}

export interface TemplateTransition {
  id: string;
  template_id: string;
  workspace_id: string;
  from_stage_id: string;
  to_stage_id: string;
  name: string | null;
  requires_approval: boolean;
  approval_strategy: ApprovalStrategy;
  quorum_count: number | null;
  allowed_roles: WorkspaceRole[] | null;
  created_at: Date;
}

export interface RecordEntity {
  id: string;
  workspace_id: string;
  template_id: string;
  current_stage_id: string;
  title: string;
  description: string | null;
  metadata: Record<string, unknown>;
  version: number;
  created_by_user_id: string;
  created_at: Date;
  updated_at: Date;
}

export interface ApprovalRequest {
  id: string;
  workspace_id: string;
  record_id: string;
  transition_id: string;
  requested_by_user_id: string;
  status: ApprovalStatus;
  idempotency_key: string | null;
  required_approvals_snapshot: number | null;
  resolved_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface ApprovalVote {
  id: string;
  approval_request_id: string;
  workspace_id: string;
  voter_id: string;
  delegated_from_id: string | null;
  decision: VoteDecision;
  comment: string | null;
  created_at: Date;
}

export interface ApprovalDelegation {
  id: string;
  workspace_id: string;
  delegator_id: string;
  delegate_id: string;
  valid_from: Date;
  valid_until: Date | null;
  is_active: boolean;
  reason: string | null;
  created_at: Date;
}

export interface AuditLog {
  id: string;
  workspace_id: string | null;
  actor_id: string | null;
  action: AuditAction;
  entity_type: string | null;
  entity_id: string | null;
  before_state: Record<string, unknown> | null;
  after_state: Record<string, unknown> | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: Date;
}

// Request context attached to Express requests
export interface RequestContext {
  userId: string;
  workspaceId?: string;
  workspaceRole?: WorkspaceRole;
}

