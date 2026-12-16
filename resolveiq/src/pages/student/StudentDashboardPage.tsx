import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  Wrench,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { ComplaintCard } from '@/src/components/complaints/ComplaintCard';
import { StatCard } from '@/src/components/dashboard/StatCard';
import { EmptyState } from '@/src/components/feedback/EmptyState';
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import { Button } from '@/src/components/ui/button';
import { useAuth } from '@/src/contexts/AuthContext';
import { useComplaints } from '@/src/hooks/usePortalData';
import { formatRelativeTime, getStatusLabel } from '@/src/utils/formatters';

export function StudentDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: complaints = [], isLoading, error, refetch } = useComplaints();

  const stats = useMemo(() => {
    const total = complaints.length;
    const pending = complaints.filter(
      (c) => c.status === 'submitted' || c.status === 'ai_analysed'
    ).length;
    const inProgress = complaints.filter(
      (c) => c.status === 'assigned' || c.status === 'in_progress'
    ).length;
    const resolved = complaints.filter((c) => c.status === 'resolved').length;
    return { total, pending, inProgress, resolved };
  }, [complaints]);

  const distributionData = useMemo(() => {
    return [
      { name: 'Pending Triage', value: stats.pending, color: '#D97706' },
      { name: 'Active / In Progress', value: stats.inProgress, color: '#3B82F6' },
      { name: 'Resolved', value: stats.resolved, color: '#16A34A' },
    ].filter((d) => d.value > 0);
  }, [stats]);

  const recentNotifications = useMemo(() => {
    return complaints
      .flatMap((c) =>
        c.statusHistory.map((h) => ({
          id: `${c.id}-${h.id}`,
          complaintId: c.id,
          referenceCode: c.referenceCode,
          title: c.title,
          label: h.label,
          status: h.status,
          timestamp: h.timestamp,
        }))
      )
      .sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )
      .slice(0, 5);
  }, [complaints]);

  if (isLoading) {
    return (
      <AnimatedPage>
        <DashboardSkeleton />
      </AnimatedPage>
    );
  }

  if (error) {
    return (
      <AnimatedPage>
        <div className="rounded-xl border border-red-200 bg-white p-6 text-center">
          <p className="text-sm font-medium text-red-700">
            Unable to load your dashboard: {error.message}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-4">
            Retry
          </Button>
        </div>
      </AnimatedPage>
    );
  }

  return (
    <AnimatedPage className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
            Welcome back, {user?.fullName?.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.hostelBlock || 'University Housing'}
            {user?.roomNumber ? ` · Room ${user.roomNumber}` : ''} · Track maintenance requests and incident updates.
          </p>
        </div>

        <Button variant="primary" onClick={() => navigate('/student/submit')}>
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          Submit Complaint
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Complaints"
          value={stats.total}
          helperText="Submitted from your account"
          icon={ClipboardList}
          tone="neutral"
          onClick={() => navigate('/student/complaints')}
        />
        <StatCard
          label="Pending Triage"
          value={stats.pending}
          helperText="Awaiting department assignment"
          icon={Clock}
          tone="amber"
          onClick={() => navigate('/student/complaints?status=pending')}
        />
        <StatCard
          label="In Progress"
          value={stats.inProgress}
          helperText="Assigned to campus technicians"
          icon={Wrench}
          tone="blue"
          onClick={() => navigate('/student/complaints?status=in_progress')}
        />
        <StatCard
          label="Resolved"
          value={stats.resolved}
          helperText="Completed and verified"
          icon={CheckCircle2}
          tone="green"
          onClick={() => navigate('/student/complaints?status=resolved')}
        />
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Recent Complaints */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#101828]">
              Recent Complaints
            </h2>
            {complaints.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/student/complaints')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {complaints.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No complaints submitted yet"
              description="Report any plumbing, electrical, Wi-Fi, furniture, or housekeeping issue in your hostel room or corridor."
              actionLabel="Submit First Complaint"
              onAction={() => navigate('/student/submit')}
            />
          ) : (
            <div className="space-y-3">
              {complaints.slice(0, 4).map((c, idx) => (
                <ComplaintCard
                  key={c.id}
                  complaint={c}
                  index={idx}
                  onSelect={(id) => navigate(`/student/complaints/${id}`)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Status Distribution & Recent Notifications */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200/90 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-[#101828]">
              Status Distribution
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Breakdown of your reported hostel issues
            </p>

            {distributionData.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">
                Status breakdown will appear once you submit a complaint.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={distributionData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={44}
                        outerRadius={68}
                        paddingAngle={3}
                      >
                        {distributionData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-2.5">
                  {distributionData.map((entry) => (
                    <div
                      key={entry.name}
                      className="flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 text-slate-600">
                        <span
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: entry.color }}
                        />
                        <span>{entry.name}</span>
                      </div>
                      <span className="font-mono font-semibold tabular-nums text-[#101828]">
                        {entry.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-[#101828]">
                  Recent Notifications
                </h2>
              </div>
            </div>

            {recentNotifications.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Updates will appear here as complaints progress.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentNotifications.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`/student/complaints/${n.complaintId}`)}
                      className="flex w-full items-start justify-between gap-3 py-3 text-left transition-colors hover:bg-slate-50/70 rounded-md px-1 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-[#101828] truncate">
                          {n.label}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {n.referenceCode} · {getStatusLabel(n.status)}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-slate-400 shrink-0">
                        {formatRelativeTime(n.timestamp)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </AnimatedPage>
  );
}
