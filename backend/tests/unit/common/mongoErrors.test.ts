import { ERROR_CODES } from '../../../src/common/constants';
import { ConflictError } from '../../../src/common/errors';
import { isDuplicateKeyError, rethrowDuplicateKeyConflict } from '../../../src/common/mongoErrors';

describe('mongoErrors', () => {
  describe('isDuplicateKeyError', () => {
    it('should return false for null, primitives, objects without code, and non-11000 errors', () => {
      expect(isDuplicateKeyError(null)).toBe(false);
      expect(isDuplicateKeyError(undefined)).toBe(false);
      expect(isDuplicateKeyError('duplicate')).toBe(false);
      expect(isDuplicateKeyError(11000)).toBe(false);
      expect(isDuplicateKeyError(new Error('Generic failure'))).toBe(false);
      expect(isDuplicateKeyError({ code: 121 })).toBe(false);
      expect(isDuplicateKeyError({ code: 'ECONNREFUSED' })).toBe(false);
    });

    it('should detect 11000 errors with optional keyPattern field matching', () => {
      expect(isDuplicateKeyError({ code: 11000 })).toBe(true);
      expect(isDuplicateKeyError({ code: 11000 }, 'email')).toBe(true);
      expect(isDuplicateKeyError({ code: 11000, keyPattern: { email: 1 } }, 'email')).toBe(true);
      expect(isDuplicateKeyError({ code: 11000, keyPattern: { eventCode: 1 } }, 'email')).toBe(
        false,
      );
    });
  });

  describe('rethrowDuplicateKeyConflict', () => {
    it('should throw ConflictError with provided message and code for matching 11000 error', () => {
      const duplicateErr = { code: 11000, keyPattern: { eventCode: 1 } };

      expect(() =>
        rethrowDuplicateKeyConflict(
          duplicateErr,
          'Event code already exists',
          ERROR_CODES.DUPLICATE_EVENT_CODE,
          'eventCode',
        ),
      ).toThrow(ConflictError);

      try {
        rethrowDuplicateKeyConflict(
          duplicateErr,
          'Event code already exists',
          ERROR_CODES.DUPLICATE_EVENT_CODE,
          'eventCode',
        );
      } catch (err) {
        expect(err).toMatchObject({
          statusCode: 409,
          code: ERROR_CODES.DUPLICATE_EVENT_CODE,
          message: 'Event code already exists',
        });
      }
    });

    it('should rethrow non-duplicate or non-matching errors unchanged', () => {
      const dbTimeout = new Error('MongoNetworkTimeoutError');
      const otherCodeErr = { code: 121, message: 'Document failed validation' };
      const differentKeyErr = { code: 11000, keyPattern: { slug: 1 } };

      expect(() =>
        rethrowDuplicateKeyConflict(
          dbTimeout,
          'Email is already registered',
          ERROR_CODES.EMAIL_ALREADY_REGISTERED,
          'email',
        ),
      ).toThrow(dbTimeout);

      try {
        rethrowDuplicateKeyConflict(
          otherCodeErr,
          'Email is already registered',
          ERROR_CODES.EMAIL_ALREADY_REGISTERED,
          'email',
        );
      } catch (err) {
        expect(err).toBe(otherCodeErr);
      }

      try {
        rethrowDuplicateKeyConflict(
          differentKeyErr,
          'Email is already registered',
          ERROR_CODES.EMAIL_ALREADY_REGISTERED,
          'email',
        );
      } catch (err) {
        expect(err).toBe(differentKeyErr);
      }
    });
  });
});
