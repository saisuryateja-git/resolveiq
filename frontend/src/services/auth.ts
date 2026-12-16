import { apiClient, AUTH_TOKEN_KEY, isRemoteApiConfigured } from '@/src/services/api';
import { mockService } from '@/src/mocks/mockService';
import { AuthResponse, LoginPayload, RegisterPayload, User } from '@/src/types';

export const authService = {
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    if (!isRemoteApiConfigured()) {
      return mockService.register(payload);
    }
    const { data } = await apiClient.post<AuthResponse>('/api/auth/register', payload);
    return data;
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    if (!isRemoteApiConfigured()) {
      return mockService.login(payload);
    }
    const { data } = await apiClient.post<AuthResponse>('/api/auth/login', payload);
    return data;
  },

  async getMe(): Promise<User> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getMe(token);
    }
    const { data } = await apiClient.get<User>('/api/auth/me');
    return data;
  },
};
