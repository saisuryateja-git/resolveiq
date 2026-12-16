import { apiClient, AUTH_TOKEN_KEY, isRemoteApiConfigured } from '@/src/services/api';
import { BackendUser, mapUser } from '@/src/services/mappers';
import { mockService } from '@/src/mocks/mockService';
import { AuthResponse, LoginPayload, RegisterPayload, User } from '@/src/types';

interface BackendTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: BackendUser;
}

function mapAuthResponse(raw: BackendTokenResponse): AuthResponse {
  return {
    accessToken: raw.access_token,
    tokenType: raw.token_type,
    expiresIn: raw.expires_in,
    user: mapUser(raw.user),
  };
}

export const authService = {
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    if (!isRemoteApiConfigured()) {
      return mockService.register(payload);
    }
    const { data } = await apiClient.post<BackendTokenResponse>('/api/auth/register', {
      email: payload.email,
      password: payload.password,
      full_name: payload.fullName,
    });
    return mapAuthResponse(data);
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    if (!isRemoteApiConfigured()) {
      return mockService.login(payload);
    }
    const { data } = await apiClient.post<BackendTokenResponse>('/api/auth/login', {
      email: payload.email,
      password: payload.password,
    });
    return mapAuthResponse(data);
  },

  async getMe(): Promise<User> {
    if (!isRemoteApiConfigured()) {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return mockService.getMe(token);
    }
    const { data } = await apiClient.get<BackendUser>('/api/auth/me');
    return mapUser(data);
  },
};
