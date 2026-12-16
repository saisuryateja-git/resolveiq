import { cloneElement, useState } from 'react';
import { Navigate, useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AppSidebar } from '@/src/components/layout/AppSidebar';
import { TopNavigation } from '@/src/components/layout/TopNavigation';
import { useAuth } from '@/src/contexts/AuthContext';
import { UserRole } from '@/src/types';

interface AppLayoutProps {
  requiredRole: UserRole;
}

export function AppLayout({ requiredRole }: AppLayoutProps) {
  const { user, isLoading, isAuthenticated } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const outlet = useOutlet();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-[#3B82F6]" />
          <p className="text-xs font-medium text-slate-500">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== requiredRole) {
    const fallback =
      user.role === 'admin' ? '/admin/dashboard' : '/student/dashboard';
    return <Navigate to={fallback} replace />;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#101828]">
      <AppSidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="lg:pl-64 flex min-h-screen flex-col">
        <TopNavigation onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl">
            <AnimatePresence mode="wait">
              {outlet ? cloneElement(outlet, { key: location.pathname }) : null}
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}
