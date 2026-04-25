ALTER TABLE review_requests
ADD COLUMN IF NOT EXISTS required_approvals_snapshot INTEGER;
