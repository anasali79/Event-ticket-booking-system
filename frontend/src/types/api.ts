export type UserRole = 'user' | 'admin';

export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre' | 'other';

export const EVENT_CATEGORIES: readonly EventCategory[] = [
  'concert',
  'conference',
  'sports',
  'theatre',
  'other',
] as const;

export type BookingStatus = 'confirmed' | 'cancelled';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UploadedEventImage {
  id: string;
  imageUrl: string;
  contentType: string;
  sizeBytes: number;
}

export interface EventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  dateTime: string;
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  pricePerTicket: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt?: string;
}

export interface BookingWithEvent extends Booking {
  event: EventSummary;
  canCancel: boolean;
}

export interface ApiSuccessResponse<T> {
  data: T;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: EventCategory | '';
  startDate?: string;
  endDate?: string;
  minPrice?: string | number;
  maxPrice?: string | number;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  imageUrl?: string;
}

export type UpdateEventPayload = Partial<Omit<CreateEventPayload, 'seatsAvailable' | 'imageUrl'>> & {
  imageUrl?: string | null;
};
