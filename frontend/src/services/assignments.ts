import { apiClient, AUTH_TOKEN_KEY, isRemoteApiConfigured } from '@/src/services/api';
import { mockService } from '@/src/mocks/mockService';
import {
  Assignment,
  CreateAssignmentPayload,
  UpdateAssignmentPayload,
} from '@/src/types';

export const assignmentsService = {
  async createAssignment(payload: CreateAssignmentPayload): Promise<Assignment> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.createAssignment(payload, token);
    }
    const { data } = await apiClient.post<Assignment>('/api/assignments', payload);
    return data;
  },

  async getAssignments(): Promise<Assignment[]> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getAssignments(token);
    }
    const { data } = await apiClient.get<Assignment[]>('/api/assignments');
    return data;
  },

  async updateAssignment(
    id: string,
    payload: UpdateAssignmentPayload
  ): Promise<Assignment> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.updateAssignment(id, payload, token);
    }
    const { data } = await apiClient.patch<Assignment>(`/api/assignments/${id}`, payload);
    return data;
  },
};
