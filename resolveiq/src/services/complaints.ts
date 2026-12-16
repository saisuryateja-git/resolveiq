import { apiClient, AUTH_TOKEN_KEY, isRemoteApiConfigured } from '@/src/services/api';
import { mockService } from '@/src/mocks/mockService';
import { Complaint, CreateComplaintPayload } from '@/src/types';

export const complaintsService = {
  async createComplaint(payload: CreateComplaintPayload): Promise<Complaint> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.createComplaint(payload, token);
    }
    const { data } = await apiClient.post<Complaint>('/api/complaints', payload);
    return data;
  },

  async getComplaints(): Promise<Complaint[]> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getComplaints(token);
    }
    const { data } = await apiClient.get<Complaint[]>('/api/complaints');
    return data;
  },

  async getComplaintById(id: string): Promise<Complaint> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getComplaintById(id, token);
    }
    const { data } = await apiClient.get<Complaint>(`/api/complaints/${id}`);
    return data;
  },
};
