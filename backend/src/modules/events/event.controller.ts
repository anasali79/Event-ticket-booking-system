import type { Request, Response } from 'express';
import type { EventSearchCriteria } from './event.repository';
import type { EventService } from './event.service';
import type { AddSeatsInput, CreateEventInput, UpdateEventInput } from './event.validators';

/**
 * Thin HTTP controller translating `/api/events` Express requests to EventService calls.
 */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  /**
   * Handles `POST /api/events` and responds with HTTP 201 and `{ data: event }`.
   */
  public create = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as CreateEventInput;
    const event = await this.eventService.createEvent(input);
    res.status(201).json({ data: event });
  };

  /**
   * Handles `GET /api/events` and responds with HTTP 200 and `{ data: events }`.
   */
  public listUpcoming = async (_req: Request, res: Response): Promise<void> => {
    const events = await this.eventService.listUpcomingEvents();
    res.status(200).json({ data: events });
  };

  /**
   * Handles `GET /api/events/search` and responds with HTTP 200 and `{ data: events }`.
   */
  public search = async (req: Request, res: Response): Promise<void> => {
    const criteria = req.validatedQuery as EventSearchCriteria;
    const events = await this.eventService.searchEvents(criteria);
    res.status(200).json({ data: events });
  };

  /**
   * Handles `PUT /api/events/:id` and responds with HTTP 200 and `{ data: event }`.
   */
  public update = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as UpdateEventInput;
    const event = await this.eventService.updateEvent(req.params.id, input);
    res.status(200).json({ data: event });
  };

  /**
   * Handles `DELETE /api/events/:id` and responds with HTTP 204 and an empty body.
   */
  public remove = async (req: Request, res: Response): Promise<void> => {
    await this.eventService.deleteEvent(req.params.id);
    res.status(204).send();
  };

  /**
   * Handles `POST /api/events/:id/add-seats` and responds with HTTP 200 and `{ data: event }`.
   */
  public addSeats = async (req: Request, res: Response): Promise<void> => {
    const { seats } = req.body as AddSeatsInput;
    const event = await this.eventService.addSeats(req.params.id, seats);
    res.status(200).json({ data: event });
  };
}
