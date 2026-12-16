import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  ShieldAlert,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { StatCard } from '@/src/components/dashboard/StatCard';
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { StatusBadge } from '@/src/components/feedback/StatusBadge';
import { Button } from '@/src/components/ui/button';
import {
  useAnalyticsOverview,
  useDepartmentAnalytics,
  useIncidents,
  useTrendsAnalytics,
} from '@/src/hooks/usePortalData';
import {
  formatRelativeTime,
  getDepartmentLabel,
  getStatusLabel,
} from '@/src/utils/formatters';

const PRIORITY_COLORS: Record<string, string> = {
  critical: '#DC2626',
  high: '#D97706',
  medium: '#3B82F6',
  low: '#64748B',
};

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const { data: overview, isLoading: loadingOverview } = useAnalyticsOverview();
  const { data: departments = [], isLoading: loadingDepts } = useDepartmentAnalytics();
  const { data: trends = [], isLoading: loadingTrends } = useTrendsAnalytics(14);
  const { data: incidents = [], isLoading: loadingIncidents } = useIncidents();

  if (loadingOverview || loadingDepts || loadingTrends || loadingIncidents) {
    return (
      <AnimatedPage>
        <DashboardSkeleton />
      </AnimatedPage>
    );
  }

  const urgentQueue = incidents
    .filter((i) => i.status === 'open' || i.status === 'in_progress')
    .slice(0, 5);

  const recentActivity = incidents
    .slice()
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 6);

  const departmentChartData = departments.map((d) => ({
    name: getDepartmentLabel(d.department),
    Active: d.openIncidents,
    Resolved: d.resolvedIncidents,
  }));

  const priorityData = (overview?.priorityDistribution || []).filter((p) => p.count > 0);

  return (
    <AnimatedPage className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
            Operations Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor incoming campus complaints, AI triage autonomy, and department resolution progress.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" onClick={() => navigate('/admin/analytics')}>
            View Analytics
          </Button>
          <Button variant="primary" onClick={() => navigate('/admin/incidents')}>
            Manage Incidents
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total Complaints"
          value={overview?.totalComplaints ?? 0}
          icon={ClipboardList}
          tone="neutral"
          onClick={() => navigate('/admin/complaints')}
        />
        <StatCard
          label="Open Incidents"
          value={overview?.openIncidents ?? 0}
          icon={ShieldAlert}
          tone="blue"
          onClick={() => navigate('/admin/incidents')}
        />
        <StatCard
          label="Critical Complaints"
          value={overview?.criticalIncidents ?? 0}
          icon={Flame}
          tone="red"
          onClick={() => navigate('/admin/incidents?priority=critical')}
        />
        <StatCard
          label="Resolved Incidents"
          value={overview?.resolvedIncidents ?? 0}
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Avg Resolution Time"
          value={
            overview?.averageResolutionHours !== null &&
            overview?.averageResolutionHours !== undefined
              ? Math.round(overview.averageResolutionHours)
              : 0
          }
          suffix={
            overview?.averageResolutionHours !== null &&
            overview?.averageResolutionHours !== undefined
              ? 'h'
              : '—'
          }
          helperText={
            overview?.averageResolutionHours !== null &&
            overview?.averageResolutionHours !== undefined
              ? `${overview.averageResolutionHours} hrs mean turnaround`
              : 'No resolved incidents yet'
          }
          icon={Clock}
          tone="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-xl border border-slate-200/90 bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-[#101828]">
                Complaint &amp; Resolution Trend
              </h2>
              <p className="text-xs text-slate-500">
                Daily complaint intake vs. resolved incidents (last 14 days)
              </p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="period"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="complaints"
                  name="Complaints"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="resolvedIncidents"
                  name="Resolved"
                  stroke="#16A34A"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-[#101828]">
            Priority Distribution
          </h2>
          <p className="text-xs text-slate-500">Triaged complaints by severity</p>

          {priorityData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-500">
              No triaged complaints yet.
            </div>
          ) : (
            <div className="mt-4">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={priorityData}
                      dataKey="count"
                      nameKey="label"
                      innerRadius={44}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {priorityData.map((item) => (
                        <Cell
                          key={item.priority}
                          fill={PRIORITY_COLORS[item.priority] || '#64748B'}
                        />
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
              <div className="mt-2 grid grid-cols-2 gap-2">
                {priorityData.map((p) => (
                  <div
                    key={p.priority}
                    className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-xs"
                  >
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <span
                        className="h-2 w-2 rounded-xs"
                        style={{
                          backgroundColor: PRIORITY_COLORS[p.priority] || '#64748B',
                        }}
                      />
                      {p.label}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#101828]">
                      {p.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-[#101828]">
            Department Workload
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Open vs. resolved incidents per campus team
          </p>

          {departmentChartData.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-slate-500">
              No department activity recorded yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={departmentChartData}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Active" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Resolved" fill="#16A34A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-200/90 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#101828]">
                Recent Incident Activity
              </h2>
              <p className="text-xs text-slate-500">
                Latest created and updated incidents
              </p>
            </div>
          </div>

          {recentActivity.length === 0 ? (
            <div className="flex h-52 items-center justify-center text-xs text-slate-500">
              No incidents recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentActivity.map((inc) => (
                <li key={inc.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/incidents/${inc.id}`)}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-slate-50/70 rounded-md px-1 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#101828]">
                        {inc.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {inc.referenceCode} · {getDepartmentLabel(inc.department)} ·{' '}
                        {getStatusLabel(inc.status)}
                      </p>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-400 shrink-0">
                      {formatRelativeTime(inc.updatedAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-[#101828]">
              Active Incident Queue
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/admin/incidents')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            All incidents
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 pl-6 pr-3">Reference</th>
                <th className="py-2.5 px-3">Incident</th>
                <th className="py-2.5 px-3">Linked</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 pr-6 text-right">Department</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {urgentQueue.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                    No active incidents in the queue.
                  </td>
                </tr>
              ) : (
                urgentQueue.map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => navigate(`/admin/incidents/${inc.id}`)}
                    className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 pl-6 pr-3 font-mono text-xs font-medium tabular-nums text-slate-700 whitespace-nowrap">
                      {inc.referenceCode}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#101828] max-w-[260px] truncate">
                      {inc.title}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {inc.complaints.length} report{inc.complaints.length === 1 ? '' : 's'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <PriorityBadge priority={inc.priority} />
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusBadge status={inc.status} />
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right text-xs text-slate-600 whitespace-nowrap">
                      {getDepartmentLabel(inc.department)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AnimatedPage>
  );
}
