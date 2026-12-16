import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppLayout } from '@/src/components/layout/AppLayout';
import { AuthProvider, useAuth } from '@/src/contexts/AuthContext';
import { AdminAnalyticsPage } from '@/src/pages/admin/AdminAnalyticsPage';
import { AdminAssignmentsPage } from '@/src/pages/admin/AdminAssignmentsPage';
import { AdminComplaintDetailPage } from '@/src/pages/admin/AdminComplaintDetailPage';
import { AdminComplaintsPage } from '@/src/pages/admin/AdminComplaintsPage';
import { AdminDashboardPage } from '@/src/pages/admin/AdminDashboardPage';
import { AdminIncidentDetailPage } from '@/src/pages/admin/AdminIncidentDetailPage';
import { AdminIncidentsPage } from '@/src/pages/admin/AdminIncidentsPage';
import { AdminSettingsPage } from '@/src/pages/admin/AdminSettingsPage';
import { LoginPage } from '@/src/pages/auth/LoginPage';
import { RegisterPage } from '@/src/pages/auth/RegisterPage';
import { ComplaintDetailPage } from '@/src/pages/student/ComplaintDetailPage';
import { MyComplaintsPage } from '@/src/pages/student/MyComplaintsPage';
import { StudentDashboardPage } from '@/src/pages/student/StudentDashboardPage';
import { StudentProfilePage } from '@/src/pages/student/StudentProfilePage';
import { SubmitComplaintPage } from '@/src/pages/student/SubmitComplaintPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RootRedirect() {
  const { user, isLoading, isAuthenticated } = useAuth();
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-[#3B82F6]" />
      </div>
    );
  }
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  return (
    <Navigate
      to={user.role === 'admin' ? '/admin/dashboard' : '/student/dashboard'}
      replace
    />
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Student Portal */}
            <Route element={<AppLayout requiredRole="student" />}>
              <Route path="/student/dashboard" element={<StudentDashboardPage />} />
              <Route path="/student/submit" element={<SubmitComplaintPage />} />
              <Route path="/student/complaints" element={<MyComplaintsPage />} />
              <Route
                path="/student/complaints/:id"
                element={<ComplaintDetailPage />}
              />
              <Route path="/student/profile" element={<StudentProfilePage />} />
            </Route>

            {/* Administrator Operations Portal */}
            <Route element={<AppLayout requiredRole="admin" />}>
              <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
              <Route path="/admin/complaints" element={<AdminComplaintsPage />} />
              <Route
                path="/admin/complaints/:id"
                element={<AdminComplaintDetailPage />}
              />
              <Route path="/admin/incidents" element={<AdminIncidentsPage />} />
              <Route
                path="/admin/incidents/:id"
                element={<AdminIncidentDetailPage />}
              />
              <Route path="/admin/assignments" element={<AdminAssignmentsPage />} />
              <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
              <Route path="/admin/settings" element={<AdminSettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Toaster
            position="bottom-right"
            richColors
            toastOptions={{
              style: {
                fontFamily: 'DM Sans, system-ui, sans-serif',
              },
            }}
          />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
