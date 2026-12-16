import { apiClient, AUTH_TOKEN_KEY, isRemoteApiConfigured } from '@/src/services/api';
import { BackendAssignment, mapAssignment } from '@/src/services/mappers';
import { mockService } from '@/src/mocks/mockService';
import {
  Assignment,
  AssignmentStatus,
  CreateAssignmentPayload,
  PaginatedResponse,
  UpdateAssignmentPayload,
} from '@/src/types';

export interface ListAssignmentsParams {
  incident_id?: string;
  status?: AssignmentStatus;
  limit?: number;
  offset?: number;
}

export const assignmentsService = {
  async createAssignment(payload: CreateAssignmentPayload): Promise<Assignment> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.createAssignment(payload, token);
    }
    const { data } = await apiClient.post<BackendAssignment>('/api/assignments', {
      incident_id: payload.incidentId,
      assignee_name: payload.assigneeName,
      assignee_contact: payload.assigneeContact,
      assigned_to_user_id: payload.assignedToUserId,
      department: payload.department,
      notes: payload.notes,
    });
    return mapAssignment(data);
  },

  async getAssignments(params?: ListAssignmentsParams): Promise<Assignment[]> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getAssignments(token);
    }
    const { data } = await apiClient.get<PaginatedResponse<BackendAssignment>>(
      '/api/assignments',
      {
        params: {
          limit: 100,
          offset: 0,
          ...params,
        },
      }
    );
    return (data.items || []).map(mapAssignment);
  },

  async updateAssignment(
    id: string,
    payload: UpdateAssignmentPayload
  ): Promise<Assignment> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.updateAssignment(id, payload, token);
    }
    const body: Record<string, unknown> = {};
    if (payload.status !== undefined) body.status = payload.status;
    if (payload.assigneeName !== undefined) body.assignee_name = payload.assigneeName;
    if (payload.assigneeContact !== undefined)
      body.assignee_contact = payload.assigneeContact;
    if (payload.assignedToUserId !== undefined)
      body.assigned_to_user_id = payload.assignedToUserId;
    if (payload.department !== undefined) body.department = payload.department;
    if (payload.notes !== undefined) body.notes = payload.notes;

    const { data } = await apiClient.patch<BackendAssignment>(
      `/api/assignments/${id}`,
      body
    );
    return mapAssignment(data);
  },
};
