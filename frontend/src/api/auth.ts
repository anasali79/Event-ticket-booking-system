import type { AxiosInstance } from 'axios';
import type { ApiSuccessResponse, AuthResponse } from '../types/api';
import { apiClient } from './client';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export async function loginApi(
  payload: LoginPayload,
  client: AxiosInstance = apiClient,
): Promise<AuthResponse> {
  const response = await client.post<ApiSuccessResponse<AuthResponse>>('/auth/login', payload);
  return response.data.data;
}

export async function registerApi(
  payload: RegisterPayload,
  client: AxiosInstance = apiClient,
): Promise<AuthResponse> {
  const response = await client.post<ApiSuccessResponse<AuthResponse>>('/auth/register', payload);
  return response.data.data;
}
