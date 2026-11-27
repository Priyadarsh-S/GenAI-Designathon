import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { AdminChallengesPage } from '@/pages/AdminChallengesPage';
import { AuthPage } from '@/pages/AuthPage';
import { CandidateChallengesPage } from '@/pages/CandidateChallengesPage';
import { EvaluatorAnalyticsPage } from '@/pages/EvaluatorAnalyticsPage';
import { EvaluatorScorecardDetailPage } from '@/pages/EvaluatorScorecardDetailPage';
import { EvaluatorScorecardsPage } from '@/pages/EvaluatorScorecardsPage';
import { WorkspacePage } from '@/pages/WorkspacePage';
import type { UserRole } from '@/types/api';

function defaultHomeForRole(role: UserRole): string {
  if (role === 'evaluator') return '/evaluator';
  if (role === 'admin') return '/admin/challenges';
  return '/challenges';
}

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center text-sm text-muted">
        Restoring session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={defaultHomeForRole(user.role)} replace />;
  }

  return <>{children}</>;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center text-sm text-muted">
        Initializing AetherEval...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={defaultHomeForRole(user.role)} replace />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<AuthPage />} />

          {/* Candidate & Shared Assessment Routes */}
          <Route
            path="/challenges"
            element={
              <ProtectedRoute allowedRoles={['candidate', 'admin']}>
                <CandidateChallengesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/session/:sessionId"
            element={
              <ProtectedRoute allowedRoles={['candidate', 'evaluator', 'admin']}>
                <WorkspacePage />
              </ProtectedRoute>
            }
          />

          {/* Evaluator Routes */}
          <Route
            path="/evaluator"
            element={
              <ProtectedRoute allowedRoles={['evaluator', 'admin']}>
                <EvaluatorScorecardsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/evaluator/scorecards/:sessionId"
            element={
              <ProtectedRoute allowedRoles={['evaluator', 'admin']}>
                <EvaluatorScorecardDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/evaluator/analytics"
            element={
              <ProtectedRoute allowedRoles={['evaluator', 'admin']}>
                <EvaluatorAnalyticsPage />
              </ProtectedRoute>
            }
          />

          {/* Admin Routes */}
          <Route
            path="/admin/challenges"
            element={
              <ProtectedRoute allowedRoles={['admin', 'evaluator']}>
                <AdminChallengesPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
