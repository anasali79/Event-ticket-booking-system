import type { Request, Response } from 'express';
import type { EventImageService } from './eventImage.service';

/**
 * Thin HTTP controller handling event cover image uploads and public binary image delivery.
 */
export class EventImageController {
  constructor(private readonly eventImageService: EventImageService) {}

  /**
   * Handles `POST /api/events/upload-image` and responds with HTTP 201 and uploaded image metadata.
   */
  public uploadImage = async (req: Request, res: Response): Promise<void> => {
    const metadata = await this.eventImageService.uploadImage(req.file?.buffer);
    res.status(201).json({ data: metadata });
  };

  /**
   * Handles `GET /api/events/images/:id` and serves the persisted image binary publicly.
   */
  public getImage = async (req: Request, res: Response): Promise<void> => {
    const image = await this.eventImageService.getImageById(req.params.id);
    res.setHeader('Content-Type', image.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.status(200).send(image.data);
  };
}
