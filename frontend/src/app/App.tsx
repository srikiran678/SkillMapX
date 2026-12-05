import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { LoadingState } from '@/components/ui'
import { AdminDashboardPage } from '@/features/admin/AdminDashboardPage'
import { CareerReportPage, ProgressAnalyticsPage } from '@/features/analytics/AnalyticsPages'
import { AssessmentResultsPage, AssessmentWorkspacePage } from '@/features/assessments/AssessmentPages'
import {
  AuthCallbackPage,
  ForgotPasswordPage,
  LandingPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from '@/features/auth/PublicPages'
import { CareerComparisonPage, CareerExplorerPage } from '@/features/careers/CareerPages'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { LearningDashboardPage, LearningTaskDetailPage } from '@/features/learning/LearningPages'
import { OnboardingPage } from '@/features/onboarding/OnboardingPage'
import { ProfilePage, SettingsPage } from '@/features/profile/ProfileSettingsPages'
import { ProjectRecommendationsPage, ProjectWorkspacePage } from '@/features/projects/ProjectPages'
import { SkillDetailPage, SkillMapPage } from '@/features/skills/SkillPages'
import { AuthProvider, useAuth } from '@/lib/authContext'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
})

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  if (isLoading) {
    return (
      <div className="min-h-dvh bg-[#060B18] p-8">
        <LoadingState label="Verifying SkillMap X session..." />
      </div>
    )
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { profile, isLoading } = useAuth()
  if (isLoading) return <LoadingState />
  if (!profile) return <Navigate to="/login" replace />
  if (profile.role !== 'admin') return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />

      <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/careers" element={<ProtectedRoute><CareerExplorerPage /></ProtectedRoute>} />
      <Route path="/careers/compare" element={<ProtectedRoute><CareerComparisonPage /></ProtectedRoute>} />
      <Route path="/skill-map" element={<ProtectedRoute><SkillMapPage /></ProtectedRoute>} />
      <Route path="/skills/:skillId" element={<ProtectedRoute><SkillDetailPage /></ProtectedRoute>} />
      <Route path="/assessments" element={<ProtectedRoute><AssessmentWorkspacePage /></ProtectedRoute>} />
      <Route path="/assessments/:assessmentId" element={<ProtectedRoute><AssessmentWorkspacePage /></ProtectedRoute>} />
      <Route path="/assessments/:attemptId/results" element={<ProtectedRoute><AssessmentResultsPage /></ProtectedRoute>} />
      <Route path="/learning" element={<ProtectedRoute><LearningDashboardPage /></ProtectedRoute>} />
      <Route path="/learning/tasks/:taskId" element={<ProtectedRoute><LearningTaskDetailPage /></ProtectedRoute>} />
      <Route path="/projects" element={<ProtectedRoute><ProjectRecommendationsPage /></ProtectedRoute>} />
      <Route path="/projects/:projectId" element={<ProtectedRoute><ProjectWorkspacePage /></ProtectedRoute>} />
      <Route path="/analytics" element={<ProtectedRoute><ProgressAnalyticsPage /></ProtectedRoute>} />
      <Route path="/report" element={<ProtectedRoute><CareerReportPage /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
      <Route path="/admin" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
