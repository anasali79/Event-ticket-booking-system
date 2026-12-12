import { ERROR_CODES } from '../../../src/common/constants';
import { ValidationError } from '../../../src/common/errors';
import { assertValidObjectId } from '../../../src/common/validation';

describe('assertValidObjectId', () => {
  it('should pass for valid 24-character hex ObjectId strings', () => {
    expect(() => assertValidObjectId('507f1f77bcf86cd799439011')).not.toThrow();
    expect(() => assertValidObjectId('507F1F77BCF86CD799439011')).not.toThrow();
  });

  it('should throw 400 ValidationError for malformed, empty, non-hex, or 12-char non-hex strings', () => {
    const invalidIds = [
      '',
      '   ',
      'not-an-id',
      '123',
      'abcdefghijkl', // 12 ASCII chars: mongoose.isValidObjectId returns true unless 24-hex is enforced
      '507f1f77bcf86cd79943901g',
      '507f1f77bcf86cd799439011a',
    ];

    for (const id of invalidIds) {
      try {
        assertValidObjectId(id, 'event');
        fail(`Expected ValidationError for id "${id}"`);
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        expect((error as ValidationError).statusCode).toBe(400);
        expect((error as ValidationError).code).toBe(ERROR_CODES.VALIDATION_ERROR);
      }
    }
  });
});
