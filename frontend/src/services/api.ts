import axios, { AxiosError } from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';

export const AUTH_TOKEN_KEY = 'resolveiq_auth_token';

export function isRemoteApiConfigured(): boolean {
  return API_BASE_URL.length > 0;
}

export interface ApiErrorField {
  field: string;
  message: string;
}

interface BackendErrorDetail {
  code?: string;
  message?: string;
  fields?: ApiErrorField[];
}

export class ApiError extends Error {
  status?: number;
  code?: string;
  fields?: ApiErrorField[];

  constructor(
    message: string,
    options?: {
      status?: number;
      code?: string;
      fields?: ApiErrorField[];
    }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options?.status;
    this.code = options?.code;
    this.fields = options?.fields;
  }
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL || undefined,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ detail?: BackendErrorDetail | string; message?: string; error?: string }>) => {
    const status = error.response?.status;
    const data = error.response?.data;
    const rawDetail = data?.detail;

    let code: string | undefined;
    let message: string;
    let fields: ApiErrorField[] | undefined;

    if (rawDetail && typeof rawDetail === 'object') {
      code = rawDetail.code;
      fields = Array.isArray(rawDetail.fields) ? rawDetail.fields : undefined;
      const baseMsg = rawDetail.message || 'Request failed';
      if (fields && fields.length > 0) {
        const fieldSummary = fields.map((f) => `${f.field}: ${f.message}`).join('; ');
        message = `${baseMsg} (${fieldSummary})`;
      } else {
        message = baseMsg;
      }
    } else if (typeof rawDetail === 'string') {
      message = rawDetail;
    } else {
      message =
        data?.message ||
        data?.error ||
        error.message ||
        'An unexpected network error occurred';
    }

    const requestUrl = error.config?.url || '';
    const isAuthEndpoint =
      requestUrl.includes('/api/auth/login') || requestUrl.includes('/api/auth/register');

    if (status === 401 && !isAuthEndpoint) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      if (
        typeof window !== 'undefined' &&
        window.location.pathname !== '/login' &&
        window.location.pathname !== '/register'
      ) {
        window.location.assign('/login');
      }
    }

    return Promise.reject(new ApiError(message, { status, code, fields }));
  }
);
