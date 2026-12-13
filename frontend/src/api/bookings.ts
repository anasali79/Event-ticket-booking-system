import type { AxiosInstance } from 'axios';
import type { ApiSuccessResponse, Booking, BookingWithEvent } from '../types/api';
import { apiClient } from './client';

export async function listMyBookingsApi(
  client: AxiosInstance = apiClient,
): Promise<BookingWithEvent[]> {
  const response = await client.get<ApiSuccessResponse<BookingWithEvent[]>>('/bookings/me');
  return response.data.data;
}

export async function cancelBookingApi(
  bookingId: string,
  client: AxiosInstance = apiClient,
): Promise<Booking> {
  const response = await client.post<ApiSuccessResponse<Booking>>(`/bookings/${bookingId}/cancel`);
  return response.data.data;
}
