import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Building2,
  ClipboardList,
  FilePlus2,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldAlert,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '@/src/contexts/AuthContext';
import { cn } from '@/src/utils/cn';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
}

const STUDENT_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/student/dashboard', icon: LayoutDashboard },
  { label: 'Submit Complaint', to: '/student/submit', icon: FilePlus2 },
  { label: 'My Complaints', to: '/student/complaints', icon: ClipboardList },
  { label: 'Profile', to: '/student/profile', icon: UserCircle2 },
];

const ADMIN_NAV: NavItem[] = [
  { label: 'Operations', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'All Complaints', to: '/admin/complaints', icon: ClipboardList },
  { label: 'Incidents', to: '/admin/incidents', icon: ShieldAlert },
  { label: 'Assignments', to: '/admin/assignments', icon: FolderKanban },
  { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
];

interface AppSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AppSidebar({ mobileOpen, onCloseMobile }: AppSidebarProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const items = user?.role === 'admin' ? ADMIN_NAV : STUDENT_NAV;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/90">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200/80">
        <NavLink
          to={user?.role === 'admin' ? '/admin/dashboard' : '/student/dashboard'}
          onClick={onCloseMobile}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#101828] text-white">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-base font-bold tracking-tight text-[#101828]">
            ResolveIQ
          </span>
        </NavLink>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Role Section Label */}
      <div className="px-5 pt-5 pb-2">
        <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          {user?.role === 'admin' ? 'Operations Console' : 'Resident Portal'}
        </p>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 px-3 overflow-y-auto" aria-label="Primary navigation">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            location.pathname === item.to ||
            (item.to !== '/student/dashboard' &&
              item.to !== '/admin/dashboard' &&
              location.pathname.startsWith(item.to + '/'));

          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onCloseMobile}
              className={cn(
                'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap',
                isActive
                  ? 'text-[#101828]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-[#101828]'
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="sidebar-active-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-slate-100/90 border border-slate-200/70"
                  aria-hidden="true"
                />
              )}
              <Icon
                className={cn(
                  'relative z-10 h-4 w-4 shrink-0',
                  isActive ? 'text-[#3B82F6]' : 'text-slate-400'
                )}
                aria-hidden="true"
              />
              <span className="relative z-10">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="border-t border-slate-200/80 p-4">
        <div className="flex items-center gap-3">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.fullName}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#101828] text-xs font-semibold text-white shrink-0">
              {user?.fullName
                ?.split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-[#101828]">
              {user?.fullName}
            </p>
            <p className="truncate text-xs text-slate-500">
              {user?.role === 'admin'
                ? 'Hostel Administrator'
                : `${user?.hostelBlock || 'Hostel'} · ${user?.roomNumber || 'Resident'}`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#101828]/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <motion.aside
            initial={{ x: -264 }}
            animate={{ x: 0 }}
            exit={{ x: -264 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 h-full w-64"
          >
            {sidebarContent}
          </motion.aside>
        </div>
      )}
    </>
  );
}
