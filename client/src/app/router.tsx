import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useSession } from "../hooks/useSession";
import { AppShell } from "../components/AppShell";
import { LoginPage } from "../pages/LoginPage";
import { RegisterPage } from "../pages/RegisterPage";
import { DashboardPage } from "../pages/DashboardPage";
import { RecordsPage } from "../pages/RecordsPage";
import { RecordDetailPage } from "../pages/RecordDetailPage";
import { ApprovalsPage } from "../pages/ApprovalsPage";
import { ApprovalDetailPage } from "../pages/ApprovalDetailPage";
import { TemplatesPage } from "../pages/TemplatesPage";
import { TemplateDetailPage } from "../pages/TemplateDetailPage";
import { AuditPage } from "../pages/AuditPage";
import { MembersPage } from "../pages/MembersPage";
import { CreateWorkspacePage } from "../pages/CreateWorkspacePage";
import { DelegationsPage } from "../pages/DelegationsPage";

function SessionGate({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useSession();
  if (isLoading) return <div className="loading">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function ApplicationRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/"
          element={
            <SessionGate>
              <AppShell />
            </SessionGate>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="records" element={<RecordsPage />} />
          <Route path="records/:recordId" element={<RecordDetailPage />} />
          <Route path="approvals" element={<ApprovalsPage />} />
          <Route path="approvals/:requestId" element={<ApprovalDetailPage />} />
          <Route path="process_templates" element={<TemplatesPage />} />
          <Route path="process_templates/:templateId" element={<TemplateDetailPage />} />
          <Route path="audit" element={<AuditPage />} />
          <Route path="delegations" element={<DelegationsPage />} />
          <Route path="contributors" element={<MembersPage />} />
          <Route path="workspaces/new" element={<CreateWorkspacePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
