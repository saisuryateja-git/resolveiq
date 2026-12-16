import { apiClient, AUTH_TOKEN_KEY, isRemoteApiConfigured } from '@/src/services/api';
import { BackendComplaint, mapComplaint } from '@/src/services/mappers';
import { mockService } from '@/src/mocks/mockService';
import {
  AIAnalysisStatus,
  Complaint,
  ComplaintStatus,
  CreateComplaintPayload,
  DepartmentId,
  PaginatedResponse,
  PriorityLevel,
  UpdateComplaintPayload,
} from '@/src/types';

export interface ListComplaintsParams {
  status?: ComplaintStatus;
  ai_status?: AIAnalysisStatus;
  priority?: PriorityLevel;
  department?: DepartmentId;
  incident_id?: string;
  limit?: number;
  offset?: number;
}

export const complaintsService = {
  async createComplaint(payload: CreateComplaintPayload): Promise<Complaint> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.createComplaint(payload, token);
    }
    const { data } = await apiClient.post<BackendComplaint>('/api/complaints', {
      title: payload.title,
      description: payload.description,
      location: payload.location,
    });
    return mapComplaint(data);
  },

  async getComplaints(params?: ListComplaintsParams): Promise<Complaint[]> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getComplaints(token);
    }
    const { data } = await apiClient.get<PaginatedResponse<BackendComplaint>>(
      '/api/complaints',
      {
        params: {
          limit: 100,
          offset: 0,
          ...params,
        },
      }
    );
    return (data.items || []).map(mapComplaint);
  },

  async getComplaintById(id: string): Promise<Complaint> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getComplaintById(id, token);
    }
    const { data } = await apiClient.get<BackendComplaint>(`/api/complaints/${id}`);
    return mapComplaint(data);
  },

  async updateComplaint(
    id: string,
    payload: UpdateComplaintPayload
  ): Promise<Complaint> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.updateComplaint(id, payload, token);
    }
    const { data } = await apiClient.patch<BackendComplaint>(
      `/api/complaints/${id}`,
      payload
    );
    return mapComplaint(data);
  },

  async deleteComplaint(id: string): Promise<void> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.deleteComplaint(id, token);
    }
    await apiClient.delete(`/api/complaints/${id}`);
  },

  async retryAnalysis(id: string): Promise<Complaint> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.retryAnalysis(id, token);
    }
    const { data } = await apiClient.post<BackendComplaint>(
      `/api/complaints/${id}/analyze`
    );
    return mapComplaint(data);
  },
};
