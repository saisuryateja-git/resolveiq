import { apiClient, AUTH_TOKEN_KEY, isRemoteApiConfigured } from '@/src/services/api';
import { BackendDuplicateMatch, mapDuplicateMatch } from '@/src/services/mappers';
import { mockService } from '@/src/mocks/mockService';
import { DuplicateMatch } from '@/src/types';

interface DuplicateMatchListResponse {
  matches: BackendDuplicateMatch[];
}

export const duplicatesService = {
  async detectDuplicates(complaintId: string): Promise<DuplicateMatch[]> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.detectDuplicates(complaintId, token);
    }
    const { data } = await apiClient.post<DuplicateMatchListResponse>(
      `/api/complaints/${complaintId}/duplicates/detect`
    );
    return (data.matches || []).map(mapDuplicateMatch);
  },

  async getDuplicates(complaintId: string): Promise<DuplicateMatch[]> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getDuplicates(complaintId, token);
    }
    const { data } = await apiClient.get<DuplicateMatchListResponse>(
      `/api/complaints/${complaintId}/duplicates`
    );
    return (data.matches || []).map(mapDuplicateMatch);
  },

  async reviewDuplicate(
    matchId: string,
    status: 'confirmed' | 'dismissed'
  ): Promise<DuplicateMatch> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.reviewDuplicate(matchId, status, token);
    }
    const { data } = await apiClient.patch<BackendDuplicateMatch>(
      `/api/duplicates/${matchId}`,
      { status }
    );
    return mapDuplicateMatch(data);
  },
};
