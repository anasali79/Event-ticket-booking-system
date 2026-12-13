import { resolveApiOrigin } from '../api/client';
import concertCover from '../assets/events/concert.jpg';
import conferenceCover from '../assets/events/conference.jpg';
import otherCover from '../assets/events/other.jpg';
import sportsCover from '../assets/events/sports.jpg';
import theatreCover from '../assets/events/theatre.jpg';
import type { EventCategory } from '../types/api';

const CATEGORY_COVER_IMAGES: Record<EventCategory, string> = {
  concert: concertCover,
  conference: conferenceCover,
  sports: sportsCover,
  theatre: theatreCover,
  other: otherCover,
};

/**
 * Returns the custom uploaded/external cover URL resolved against the API origin when set,
 * otherwise falling back to the bundled editorial cover asset for the event category.
 */
export function getEventCoverImage(
  category: EventCategory,
  imageUrl?: string,
  rawApiBaseUrl: string | undefined = import.meta.env.VITE_API_URL,
): string {
  const trimmedUrl = imageUrl?.trim();
  if (trimmedUrl) {
    if (trimmedUrl.startsWith('/api/')) {
      return `${resolveApiOrigin(rawApiBaseUrl)}${trimmedUrl}`;
    }
    return trimmedUrl;
  }

  return CATEGORY_COVER_IMAGES[category] ?? otherCover;
}
