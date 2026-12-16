import { apiClient, AUTH_TOKEN_KEY, isRemoteApiConfigured } from '@/src/services/api';
import { mockService } from '@/src/mocks/mockService';
import {
  CreateIncidentPayload,
  Incident,
  UpdateIncidentStatusPayload,
} from '@/src/types';

export const incidentsService = {
  async getIncidents(): Promise<Incident[]> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getIncidents(token);
    }
    const { data } = await apiClient.get<Incident[]>('/api/incidents');
    return data;
  },

  async getIncidentById(id: string): Promise<Incident> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getIncidentById(id, token);
    }
    const { data } = await apiClient.get<Incident>(`/api/incidents/${id}`);
    return data;
  },

  async createIncident(payload: CreateIncidentPayload): Promise<Incident> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.createIncident(payload, token);
    }
    const { data } = await apiClient.post<Incident>('/api/incidents', payload);
    return data;
  },

  async updateIncidentStatus(
    id: string,
    payload: UpdateIncidentStatusPayload
  ): Promise<Incident> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.updateIncidentStatus(id, payload, token);
    }
    const { data } = await apiClient.patch<Incident>(
      `/api/incidents/${id}/status`,
      payload
    );
    return data;
  },
};
