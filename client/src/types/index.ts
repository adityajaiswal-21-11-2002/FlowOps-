export type WorkspaceRole = 'owner' | 'contributor' | 'reviewer' | 'observer';
export type ApprovalStrategy = 'none' | 'single' | 'all' | 'quorum';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'superseded';
export type VoteDecision = 'approved' | 'rejected';

export interface User {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
}

export interface WorkspaceMembership {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  role?: WorkspaceRole;
}

export interface TemplateState {
  id: string;
  template_id: string;
  name: string;
  is_initial: boolean;
  is_terminal: boolean;
  position_order: number;
}

export interface TemplateTransition {
  id: string;
  template_id: string;
  from_stage_id: string;
  to_stage_id: string;
  to_state_name?: string;
  name: string | null;
  requires_approval: boolean;
  approval_strategy: ApprovalStrategy;
  quorum_count: number | null;
}

export interface Template {
  id: string;
  name: string;
  description: string | null;
  version: number;
  is_active: boolean;
  created_by_user_id_name?: string;
}

export interface RecordEntity {
  id: string;
  title: string;
  description: string | null;
  current_stage_id: string;
  current_state_name: string;
  is_terminal?: boolean;
  template_id: string;
  template_name?: string;
  created_by_user_id_name: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface ApprovalRequest {
  id: string;
  record_id: string;
  record_title?: string;
  transition_id: string;
  to_state_name?: string;
  requested_by_user_id: string;
  requester_name?: string;
  status: ApprovalStatus;
  created_at: string;
  resolved_at?: string | null;
  approval_strategy?: ApprovalStrategy;
  quorum_count?: number | null;
}

export interface ApprovalVote {
  id: string;
  voter_id: string;
  voter_name: string;
  voter_email: string;
  delegated_from_name?: string;
  decision: VoteDecision;
  comment: string | null;
  created_at: string;
}

export interface ApprovalDelegation {
  id: string;
  workspace_id: string;
  delegator_id: string;
  delegate_id: string;
  delegate_email?: string;
  delegate_name?: string;
  valid_from: string;
  valid_until?: string | null;
  is_active: boolean;
  reason?: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  action: string;
  actor_id: string | null;
  actor_name?: string;
  entity_type: string | null;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AuthState {
  user: User | null;
  token: string | null;
  currentWorkspace: Workspace | null;
}
