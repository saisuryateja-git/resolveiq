import { apiClient, AUTH_TOKEN_KEY, isRemoteApiConfigured } from '@/src/services/api';
import { BackendIncident, mapIncident } from '@/src/services/mappers';
import { mockService } from '@/src/mocks/mockService';
import {
  CreateIncidentPayload,
  DepartmentId,
  Incident,
  IncidentStatus,
  PaginatedResponse,
  PriorityLevel,
  UpdateIncidentStatusPayload,
} from '@/src/types';

export interface ListIncidentsParams {
  status?: IncidentStatus;
  department?: DepartmentId;
  priority?: PriorityLevel;
  limit?: number;
  offset?: number;
}

export const incidentsService = {
  async getIncidents(params?: ListIncidentsParams): Promise<Incident[]> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getIncidents(token);
    }
    const { data } = await apiClient.get<PaginatedResponse<BackendIncident>>(
      '/api/incidents',
      {
        params: {
          limit: 100,
          offset: 0,
          ...params,
        },
      }
    );
    return (data.items || []).map(mapIncident);
  },

  async getIncidentById(id: string): Promise<Incident> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getIncidentById(id, token);
    }
    const { data } = await apiClient.get<BackendIncident>(`/api/incidents/${id}`);
    return mapIncident(data);
  },

  async createIncident(payload: CreateIncidentPayload): Promise<Incident> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.createIncident(payload, token);
    }
    const { data } = await apiClient.post<BackendIncident>('/api/incidents', {
      title: payload.title,
      description: payload.description,
      category: payload.category || 'other',
      priority: payload.priority,
      department: payload.department,
      complaint_ids: payload.complaintIds,
    });
    return mapIncident(data);
  },

  async updateIncidentStatus(
    id: string,
    payload: UpdateIncidentStatusPayload
  ): Promise<Incident> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.updateIncidentStatus(id, payload, token);
    }
    const { data } = await apiClient.patch<BackendIncident>(
      `/api/incidents/${id}/status`,
      {
        status: payload.status,
        note: payload.note,
      }
    );
    return mapIncident(data);
  },
};
