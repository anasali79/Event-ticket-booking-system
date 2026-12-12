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

  it('should create ValidationError with 400 status and VALIDATION_ERROR default code', () => {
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

  it('should create UnauthorizedError with 401 status and UNAUTHORIZED default code', () => {
    const err = new UnauthorizedError('Authentication required');
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(401);
    expect(err.code).toBe(ERROR_CODES.UNAUTHORIZED);
  });

  it('should create ForbiddenError with 403 status and FORBIDDEN default code', () => {
    const err = new ForbiddenError('Access denied');
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe(ERROR_CODES.FORBIDDEN);
  });

  it('should create NotFoundError with 404 status and NOT_FOUND default code', () => {
    const err = new NotFoundError('Resource not found');
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe(ERROR_CODES.NOT_FOUND);
  });

  it('should create ConflictError with 409 status and CONFLICT default code', () => {
    const err = new ConflictError('Conflict occurred');
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(409);
    expect(err.code).toBe(ERROR_CODES.CONFLICT);
  });
});
