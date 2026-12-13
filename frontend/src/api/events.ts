import type { AxiosInstance } from 'axios';
import type {
  ApiSuccessResponse,
  Booking,
  CreateEventPayload,
  Event,
  EventSearchParams,
  UpdateEventPayload,
  UploadedEventImage,
} from '../types/api';
import { apiClient } from './client';

export async function listEventsApi(client: AxiosInstance = apiClient): Promise<Event[]> {
  const response = await client.get<ApiSuccessResponse<Event[]>>('/events');
  return response.data.data;
}

export async function searchEventsApi(
  params: EventSearchParams,
  client: AxiosInstance = apiClient,
): Promise<Event[]> {
  const cleanedParams: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      cleanedParams[key] = value;
    }
  }
  const response = await client.get<ApiSuccessResponse<Event[]>>('/events/search', {
    params: cleanedParams,
  });
  return response.data.data;
}

export async function createEventApi(
  payload: CreateEventPayload,
  client: AxiosInstance = apiClient,
): Promise<Event> {
  const response = await client.post<ApiSuccessResponse<Event>>('/events', payload);
  return response.data.data;
}

export async function updateEventApi(
  eventId: string,
  payload: UpdateEventPayload,
  client: AxiosInstance = apiClient,
): Promise<Event> {
  const response = await client.put<ApiSuccessResponse<Event>>(`/events/${eventId}`, payload);
  return response.data.data;
}

export async function deleteEventApi(
  eventId: string,
  client: AxiosInstance = apiClient,
): Promise<void> {
  await client.delete(`/events/${eventId}`);
}

export async function addSeatsApi(
  eventId: string,
  seats: number,
  client: AxiosInstance = apiClient,
): Promise<Event> {
  const response = await client.post<ApiSuccessResponse<Event>>(`/events/${eventId}/add-seats`, {
    seats,
  });
  return response.data.data;
}

export async function bookEventApi(
  eventId: string,
  tickets: number,
  client: AxiosInstance = apiClient,
): Promise<Booking> {
  const response = await client.post<ApiSuccessResponse<Booking>>(`/events/${eventId}/book`, {
    tickets,
  });
  return response.data.data;
}

/**
 * Uploads an event cover image file (PNG/JPEG/WebP) as multipart form data for admin event creation/editing.
 */
export async function uploadEventImageApi(
  file: File,
  client: AxiosInstance = apiClient,
): Promise<UploadedEventImage> {
  const formData = new FormData();
  formData.append('image', file);
  const response = await client.post<ApiSuccessResponse<UploadedEventImage>>(
    '/events/upload-image',
    formData,
  );
  return response.data.data;
}
