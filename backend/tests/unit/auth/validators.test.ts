import express from 'express';
import request from 'supertest';
import { createErrorHandler } from '../../../src/middleware/errorHandler';
import { validateBody } from '../../../src/middleware/validate';
import { loginSchema, registerSchema } from '../../../src/modules/auth/validators';

describe('Auth Zod validators and validateBody middleware', () => {
  describe('registerSchema', () => {
    it('should accept valid registration input, trim/lowercase email, and strip extra fields like role', () => {
      // Arrange
      const payload = {
        name: '  Anas Ali  ',
        email: '  Anas.Ali@Example.COM  ',
        password: 'Password1',
        role: 'admin',
      };

      // Act
      const parsed = registerSchema.parse(payload);

      // Assert
      expect(parsed).toEqual({
        name: 'Anas Ali',
        email: 'anas.ali@example.com',
        password: 'Password1',
      });
      expect((parsed as Record<string, unknown>).role).toBeUndefined();
    });

    it('should reject invalid name lengths', () => {
      expect(() =>
        registerSchema.parse({ name: 'A', email: 'a@b.com', password: 'Password1' }),
      ).toThrow();
      expect(() =>
        registerSchema.parse({ name: 'a'.repeat(61), email: 'a@b.com', password: 'Password1' }),
      ).toThrow();
    });

    it('should reject passwords failing length or letter+digit rules', () => {
      const badPasswords = ['short1', 'a'.repeat(73), 'onlyletters', '12345678'];
      for (const password of badPasswords) {
        expect(() =>
          registerSchema.parse({ name: 'Anas', email: 'a@b.com', password }),
        ).toThrow();
      }
    });

    it('should reject missing fields, wrong types, and NoSQL operator objects', () => {
      expect(() => registerSchema.parse({})).toThrow();
      expect(() =>
        registerSchema.parse({ name: 123, email: 'a@b.com', password: 'Password1' }),
      ).toThrow();
      expect(() =>
        registerSchema.parse({ name: 'Anas', email: { $gt: '' }, password: 'Password1' }),
      ).toThrow();
      expect(() =>
        registerSchema.parse({ name: 'Anas', email: 'a@b.com', password: { $ne: '' } }),
      ).toThrow();
    });
  });

  describe('loginSchema', () => {
    it('should trim and lowercase valid login email while keeping non-empty password', () => {
      const parsed = loginSchema.parse({
        email: ' User@Example.com ',
        password: 'Password1',
      });

      expect(parsed).toEqual({
        email: 'user@example.com',
        password: 'Password1',
      });
    });

    it('should reject missing, non-string, or NoSQL operator payloads on login', () => {
      expect(() => loginSchema.parse({ email: { $gt: '' }, password: 'Password1' })).toThrow();
      expect(() => loginSchema.parse({ email: 'not-an-email', password: 'Password1' })).toThrow();
      expect(() => loginSchema.parse({ email: 'a@b.com', password: '' })).toThrow();
      expect(() => loginSchema.parse({ email: 'a@b.com', password: { $ne: null } })).toThrow();
    });
  });

  describe('validateBody middleware', () => {
    it('should attach parsed body on valid request and forward 400 VALIDATION_ERROR on invalid body', async () => {
      const app = express();
      app.use(express.json());
      app.post('/probe', validateBody(loginSchema), (req, res) => {
        res.status(200).json({ data: req.body });
      });
      app.use(createErrorHandler({ isProduction: true }));

      const okRes = await request(app)
        .post('/probe')
        .send({ email: '  USER@Example.COM ', password: 'Password1' });
      const badRes = await request(app)
        .post('/probe')
        .send({ email: { $gt: '' }, password: 'Password1' });

      expect(okRes.status).toBe(200);
      expect(okRes.body).toEqual({
        data: { email: 'user@example.com', password: 'Password1' },
      });
      expect(badRes.status).toBe(400);
      expect(badRes.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
