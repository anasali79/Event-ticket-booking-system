import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../../src/common/errors';
import { ERROR_CODES } from '../../../src/common/constants';

describe('AppError hierarchy', () => {
  it('should create AppError with statusCode, code, message, and optional details', () => {
    // Arrange & Act
    const details = { field: 'email' };
    const err = new AppError(422, 'UNPROCESSABLE', 'Invalid data', details);

    // Assert
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(422);
    expect(err.code).toBe('UNPROCESSABLE');
    expect(err.message).toBe('Invalid data');
    expect(err.details).toEqual(details);
  });

  it('should create ValidationError with 400 status and VALIDATION_ERROR default or custom code', () => {
    // Arrange & Act
    const defaultErr = new ValidationError('Invalid input');
    const customErr = new ValidationError('Bad ticket count', ERROR_CODES.INVALID_TICKET_COUNT, {
      min: 1,
    });

    // Assert
    expect(defaultErr).toBeInstanceOf(AppError);
    expect(defaultErr.statusCode).toBe(400);
    expect(defaultErr.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(customErr.code).toBe(ERROR_CODES.INVALID_TICKET_COUNT);
    expect(customErr.details).toEqual({ min: 1 });
  });

  it('should create UnauthorizedError with default and custom message/code', () => {
    const defaultErr = new UnauthorizedError();
    const customErr = new UnauthorizedError('Bad login', ERROR_CODES.INVALID_CREDENTIALS);
    expect(defaultErr).toBeInstanceOf(AppError);
    expect(defaultErr.statusCode).toBe(401);
    expect(defaultErr.message).toBe('Authentication required');
    expect(defaultErr.code).toBe(ERROR_CODES.UNAUTHORIZED);
    expect(customErr.code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
  });

  it('should create ForbiddenError with default and custom message/code', () => {
    const defaultErr = new ForbiddenError();
    const customErr = new ForbiddenError('Not owner', ERROR_CODES.NOT_BOOKING_OWNER);
    expect(defaultErr).toBeInstanceOf(AppError);
    expect(defaultErr.statusCode).toBe(403);
    expect(defaultErr.message).toBe('Access forbidden');
    expect(defaultErr.code).toBe(ERROR_CODES.FORBIDDEN);
    expect(customErr.code).toBe(ERROR_CODES.NOT_BOOKING_OWNER);
  });

  it('should create NotFoundError with default and custom message/code', () => {
    const defaultErr = new NotFoundError();
    const customErr = new NotFoundError('Event missing', ERROR_CODES.EVENT_NOT_FOUND);
    expect(defaultErr).toBeInstanceOf(AppError);
    expect(defaultErr.statusCode).toBe(404);
    expect(defaultErr.message).toBe('Resource not found');
    expect(defaultErr.code).toBe(ERROR_CODES.NOT_FOUND);
    expect(customErr.code).toBe(ERROR_CODES.EVENT_NOT_FOUND);
  });

  it('should create ConflictError with 409 status and default or custom code', () => {
    const defaultErr = new ConflictError('Conflict occurred');
    const customErr = new ConflictError('Sold out', ERROR_CODES.INSUFFICIENT_SEATS, { left: 0 });
    expect(defaultErr).toBeInstanceOf(AppError);
    expect(defaultErr.statusCode).toBe(409);
    expect(defaultErr.code).toBe(ERROR_CODES.CONFLICT);
    expect(customErr.code).toBe(ERROR_CODES.INSUFFICIENT_SEATS);
    expect(customErr.details).toEqual({ left: 0 });
  });
});
