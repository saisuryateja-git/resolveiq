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
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import {
  useAnalyticsOverview,
  useDepartmentAnalytics,
  useTrendsAnalytics,
} from '@/src/hooks/usePortalData';
import { getDepartmentLabel } from '@/src/utils/formatters';

const PRIORITY_COLORS: Record<string, string> = {
  critical: '#DC2626',
  high: '#D97706',
  medium: '#3B82F6',
  low: '#64748B',
};

export function AdminAnalyticsPage() {
  const { data: overview, isLoading: loadingOverview } = useAnalyticsOverview();
  const { data: departments = [], isLoading: loadingDepts } = useDepartmentAnalytics();
  const { data: trends = [], isLoading: loadingTrends } = useTrendsAnalytics(14);

  if (loadingOverview || loadingDepts || loadingTrends) {
    return (
      <AnimatedPage>
        <DashboardSkeleton />
      </AnimatedPage>
    );
  }

  const departmentBreakdownData = overview?.categoryDistribution || [];
  const priorityData = (overview?.priorityDistribution || []).filter((p) => p.count > 0);
  const deptChartData = departments.map((d) => ({
    name: getDepartmentLabel(d.department),
    Open: d.openIncidents,
    Resolved: d.resolvedIncidents,
    Assignments: d.assignments,
  }));

  return (
    <AnimatedPage className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
          Operational Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Live metrics computed directly from PostgreSQL/SQLite complaints, incidents, and assignments.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-[#101828]">
            Triaged Complaints by Department
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Distribution across campus operational teams
          </p>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={departmentBreakdownData}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="category"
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
                <Bar dataKey="count" name="Complaints" fill="#101828" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-[#101828]">
            Priority Breakdown
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Severity distribution across triaged complaints
          </p>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={priorityData}
                  dataKey="count"
                  nameKey="label"
                  innerRadius={48}
                  outerRadius={74}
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
                className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-1.5 text-xs"
              >
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span
                    className="h-2 w-2 rounded-xs"
                    style={{ backgroundColor: PRIORITY_COLORS[p.priority] }}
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
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-[#101828]">
          Submission &amp; Resolution Volume
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Daily complaints, created incidents, and resolved incidents (last 14 days)
        </p>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trends} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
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
              />
              <Line
                type="monotone"
                dataKey="incidents"
                name="Incidents"
                stroke="#D97706"
                strokeWidth={2}
              />
              <Line
                type="monotone"
                dataKey="resolvedIncidents"
                name="Resolved"
                stroke="#16A34A"
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-[#101828]">
            Incidents by Department
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Open vs. resolved workload distribution
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={deptChartData}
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
                <Bar dataKey="Open" stackId="a" fill="#3B82F6" />
                <Bar dataKey="Resolved" stackId="a" fill="#16A34A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-200/90 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200/80">
            <h2 className="font-display text-base font-semibold text-[#101828]">
              Department Performance Summary
            </h2>
            <p className="text-xs text-slate-500">
              Live database totals across complaints, incidents, and assignments
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-6 pr-3">Department</th>
                  <th className="py-2.5 px-3 text-right">Complaints</th>
                  <th className="py-2.5 px-3 text-right">Open</th>
                  <th className="py-2.5 px-3 text-right">Resolved</th>
                  <th className="py-2.5 pl-3 pr-6 text-right">Assignments</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {departments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                      No department metrics recorded yet.
                    </td>
                  </tr>
                ) : (
                  departments.map((d) => (
                    <tr key={d.department} className="hover:bg-slate-50/70">
                      <td className="py-3 pl-6 pr-3 font-medium text-[#101828]">
                        {getDepartmentLabel(d.department)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-700">
                        {d.complaints}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-blue-700">
                        {d.openIncidents}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-emerald-700 font-semibold">
                        {d.resolvedIncidents}
                      </td>
                      <td className="py-3 pl-3 pr-6 text-right font-mono text-xs tabular-nums text-slate-500">
                        {d.assignments}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AnimatedPage>
  );
}
