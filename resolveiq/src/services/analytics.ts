import { apiClient, AUTH_TOKEN_KEY, isRemoteApiConfigured } from '@/src/services/api';
import { mockService } from '@/src/mocks/mockService';
import { AnalyticsOverview, DepartmentAnalytics, TrendPoint } from '@/src/types';

export const analyticsService = {
  async getOverview(): Promise<AnalyticsOverview> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getAnalyticsOverview(token);
    }
    const { data } = await apiClient.get<AnalyticsOverview>('/api/analytics/overview');
    return data;
  },

  async getDepartments(): Promise<DepartmentAnalytics[]> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getDepartmentAnalytics(token);
    }
    const { data } = await apiClient.get<DepartmentAnalytics[]>(
      '/api/analytics/departments'
    );
    return data;
  },

  async getTrends(): Promise<TrendPoint[]> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getTrends(token);
    }
    const { data } = await apiClient.get<TrendPoint[]>('/api/analytics/trends');
    return data;
  },
};
