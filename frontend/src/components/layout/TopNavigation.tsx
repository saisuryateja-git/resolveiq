import { Menu, Plus } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/src/components/ui/button';
import { NotificationCenter } from '@/src/components/layout/NotificationCenter';
import { useAuth } from '@/src/contexts/AuthContext';

interface TopNavigationProps {
  onOpenMobileMenu: () => void;
}

function getBreadcrumbs(pathname: string, role?: 'student' | 'admin'): string[] {
  const root = role === 'admin' ? 'Operations' : 'Resident Portal';
  if (pathname.includes('/dashboard')) return [root, 'Dashboard'];
  if (pathname.includes('/submit')) return [root, 'Submit Complaint'];
  if (pathname.includes('/complaints/')) {
    return [root, role === 'admin' ? 'All Complaints' : 'My Complaints', 'Details'];
  }
  if (pathname.includes('/complaints')) {
    return [root, role === 'admin' ? 'All Complaints' : 'My Complaints'];
  }
  if (pathname.includes('/incidents/')) return [root, 'Incidents', 'Incident Detail'];
  if (pathname.includes('/incidents')) return [root, 'Incidents'];
  if (pathname.includes('/assignments')) return [root, 'Assignments'];
  if (pathname.includes('/analytics')) return [root, 'Analytics'];
  if (pathname.includes('/settings')) return [root, 'Settings'];
  if (pathname.includes('/profile')) return [root, 'Profile'];
  return [root];
}

export function TopNavigation({ onOpenMobileMenu }: TopNavigationProps) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const crumbs = getBreadcrumbs(location.pathname, user?.role);

  const showStudentAction =
    user?.role === 'student' &&
    location.pathname !== '/student/submit' &&
    location.pathname !== '/student/dashboard' &&
    location.pathname !== '/student/complaints';

  const showAdminAction =
    user?.role === 'admin' &&
    location.pathname !== '/admin/incidents' &&
    location.pathname !== '/admin/dashboard';

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/90 bg-white/95 backdrop-blur-xs px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden shrink-0"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
          {crumbs.map((crumb, idx) => (
            <span key={crumb} className="flex items-center gap-2 min-w-0">
              {idx > 0 && (
                <span className="text-slate-300" aria-hidden="true">
                  /
                </span>
              )}
              <span
                className={
                  idx === crumbs.length - 1
                    ? 'font-medium text-[#101828] truncate'
                    : 'text-slate-500 hidden sm:inline truncate'
                }
              >
                {crumb}
              </span>
            </span>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <NotificationCenter />

        {showStudentAction && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/student/submit')}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">New Complaint</span>
            <span className="sm:hidden">Report</span>
          </Button>
        )}

        {showAdminAction && (
          <Button
            variant="default"
            size="sm"
            onClick={() => navigate('/admin/incidents')}
          >
            <span className="hidden sm:inline">Manage Incidents</span>
            <span className="sm:hidden">Incidents</span>
          </Button>
        )}
      </div>
    </header>
  );
}
