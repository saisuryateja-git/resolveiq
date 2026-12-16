import { apiClient, AUTH_TOKEN_KEY, isRemoteApiConfigured } from '@/src/services/api';
import { mockService } from '@/src/mocks/mockService';
import {
  AIAnalysisStatus,
  AnalyticsOverview,
  AssignmentStatus,
  ComplaintStatus,
  DepartmentAnalytics,
  DepartmentId,
  IncidentStatus,
  PriorityLevel,
  TrendPoint,
} from '@/src/types';
import { getDepartmentLabel, getPriorityLabel } from '@/src/utils/formatters';

interface BackendOverviewOut {
  total_complaints: number;
  complaints_by_status: Record<ComplaintStatus, number>;
  complaints_by_priority: Partial<Record<PriorityLevel, number>>;
  complaints_by_department: Partial<Record<DepartmentId, number>>;
  ai_analysis: Record<AIAnalysisStatus, number>;
  total_incidents: number;
  incidents_by_status: Record<IncidentStatus, number>;
  total_assignments: number;
  assignments_by_status: Record<AssignmentStatus, number>;
  resolved_incidents: number;
  resolution_rate: number;
  average_resolution_hours: number | null;
}

interface BackendDepartmentsOut {
  departments: Array<{
    department: DepartmentId;
    complaints: number;
    incidents: number;
    open_incidents: number;
    resolved_incidents: number;
    assignments: number;
  }>;
}

interface BackendTrendsOut {
  days: number;
  from_date: string;
  to_date: string;
  series: Array<{
    date: string;
    complaints: number;
    incidents: number;
    resolved_incidents: number;
  }>;
}

function formatTrendLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export const analyticsService = {
  async getOverview(): Promise<AnalyticsOverview> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getAnalyticsOverview(token);
    }
    const { data } = await apiClient.get<BackendOverviewOut>('/api/analytics/overview');

    const priorities: PriorityLevel[] = ['critical', 'high', 'medium', 'low'];
    const priorityDistribution = priorities.map((p) => ({
      priority: p,
      label: getPriorityLabel(p),
      count: data.complaints_by_priority?.[p] ?? 0,
    }));

    const categoryDistribution = Object.entries(data.complaints_by_department || {}).map(
      ([dept, count]) => ({
        category: getDepartmentLabel(dept),
        count: count ?? 0,
      })
    );

    const openIncidents =
      (data.incidents_by_status?.open ?? 0) +
      (data.incidents_by_status?.in_progress ?? 0);

    return {
      totalComplaints: data.total_complaints ?? 0,
      complaintsByStatus: data.complaints_by_status,
      complaintsByPriority: data.complaints_by_priority || {},
      complaintsByDepartment: data.complaints_by_department || {},
      aiAnalysis: data.ai_analysis,
      totalIncidents: data.total_incidents ?? 0,
      incidentsByStatus: data.incidents_by_status,
      totalAssignments: data.total_assignments ?? 0,
      assignmentsByStatus: data.assignments_by_status,
      resolvedIncidents: data.resolved_incidents ?? 0,
      resolutionRate: data.resolution_rate ?? 0,
      averageResolutionHours: data.average_resolution_hours ?? null,
      openIncidents,
      criticalIncidents: data.complaints_by_priority?.critical ?? 0,
      priorityDistribution,
      categoryDistribution,
    };
  },

  async getDepartments(): Promise<DepartmentAnalytics[]> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getDepartmentAnalytics(token);
    }
    const { data } = await apiClient.get<BackendDepartmentsOut>(
      '/api/analytics/departments'
    );
    return (data.departments || []).map((d) => ({
      department: d.department,
      complaints: d.complaints ?? 0,
      incidents: d.incidents ?? 0,
      openIncidents: d.open_incidents ?? 0,
      resolvedIncidents: d.resolved_incidents ?? 0,
      assignments: d.assignments ?? 0,
    }));
  },

  async getTrends(days = 14): Promise<TrendPoint[]> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getTrends(token);
    }
    const { data } = await apiClient.get<BackendTrendsOut>('/api/analytics/trends', {
      params: { days },
    });
    return (data.series || []).map((point) => ({
      date: point.date,
      period: formatTrendLabel(point.date),
      complaints: point.complaints ?? 0,
      incidents: point.incidents ?? 0,
      resolvedIncidents: point.resolved_incidents ?? 0,
    }));
  },
};
