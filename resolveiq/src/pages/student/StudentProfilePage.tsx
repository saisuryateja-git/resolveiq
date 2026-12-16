import { Building2, Mail, MapPin, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { Button } from '@/src/components/ui/button';
import { useAuth } from '@/src/contexts/AuthContext';
import { useComplaints } from '@/src/hooks/usePortalData';
import { formatShortDate } from '@/src/utils/formatters';

export function StudentProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { data: complaints = [] } = useComplaints();

  const resolvedCount = complaints.filter((c) => c.status === 'resolved').length;

  return (
    <AnimatedPage className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
          Resident Profile
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Your university housing registration details and complaint summary.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-6">
          <div className="flex items-center gap-4">
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-full object-cover border border-slate-200"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#101828] text-lg font-semibold text-white">
                {user?.fullName
                  ?.split(' ')
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
            )}
            <div>
              <h2 className="font-display text-xl font-semibold text-[#101828]">
                {user?.fullName}
              </h2>
              <p className="text-sm text-slate-500">
                Student Resident · Joined {formatShortDate(user?.createdAt)}
              </p>
            </div>
          </div>

          <Button variant="outline" size="sm" onClick={() => navigate('/student/submit')}>
            New Complaint
          </Button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">University Email</p>
              <p className="text-sm font-medium text-[#101828]">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <UserCircle2 className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Student ID</p>
              <p className="font-mono text-sm font-medium tabular-nums text-[#101828]">
                {user?.studentId || 'Registered Resident'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Assigned Hostel</p>
              <p className="text-sm font-medium text-[#101828]">
                {user?.hostelBlock || 'Not specified'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Room Number</p>
              <p className="text-sm font-medium text-[#101828]">
                {user?.roomNumber || 'Not specified'}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 rounded-lg border border-slate-200/80 bg-slate-50/60 p-4">
          <div>
            <p className="text-xs text-slate-500">Total Complaints Submitted</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-[#101828]">
              {complaints.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Resolved Requests</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-emerald-700">
              {resolvedCount}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Authenticated student session</span>
          </div>
          <Button variant="outline" size="sm" onClick={logout}>
            Sign Out
          </Button>
        </div>
      </div>
    </AnimatedPage>
  );
}
