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
 * Returns the bundled editorial stage cover asset for an event category.
 */
export function getEventCoverImage(category: EventCategory): string {
  return CATEGORY_COVER_IMAGES[category] ?? otherCover;
}
