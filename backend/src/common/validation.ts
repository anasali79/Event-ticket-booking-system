import mongoose from 'mongoose';
import { ERROR_CODES } from './constants';
import { ValidationError } from './errors';

const OBJECT_ID_HEX_PATTERN = /^[0-9a-fA-F]{24}$/;

/**
 * Validates that an identifier is a strict 24-character hexadecimal MongoDB ObjectId string.
 * Rejects 12-character arbitrary strings that `mongoose.isValidObjectId` alone accepts.
 *
 * @param id - Candidate identifier string (e.g. from route params).
 * @param resourceLabel - Resource name included in the validation error message.
 * @throws {ValidationError} When the identifier is malformed.
 */
export function assertValidObjectId(id: string, resourceLabel = 'resource'): void {
  const isValidHexObjectId =
    typeof id === 'string' && mongoose.isValidObjectId(id) && OBJECT_ID_HEX_PATTERN.test(id);

  if (!isValidHexObjectId) {
    throw new ValidationError(`Invalid ${resourceLabel} ID`, ERROR_CODES.VALIDATION_ERROR);
  }
}
