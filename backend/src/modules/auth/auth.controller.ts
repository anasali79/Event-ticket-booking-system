import type { Request, Response } from 'express';
import type { AuthService } from './auth.service';
import type { LoginInput, RegisterInput } from './validators';

/**
 * Thin HTTP controller translating auth Express requests to AuthService calls.
 */
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Handles `POST /api/auth/register` and responds with HTTP 201 and `{ data: { user, token } }`.
   */
  public register = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as RegisterInput;
    const result = await this.authService.register(input);
    res.status(201).json({ data: result });
  };

  /**
   * Handles `POST /api/auth/login` and responds with HTTP 200 and `{ data: { user, token } }`.
   */
  public login = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as LoginInput;
    const result = await this.authService.login(input);
    res.status(200).json({ data: result });
  };
}
