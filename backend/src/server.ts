import path from 'path';
import dotenv from 'dotenv';
import { createApp } from './app';
import { SystemClock } from './common/clock';
import { connectDatabase, disconnectDatabase } from './config/database';
import { parseEnv } from './config/env';
import { AuthService } from './modules/auth/auth.service';
import { BcryptPasswordHasher } from './modules/auth/passwordHasher';
import { JwtTokenService } from './modules/auth/tokenService';
import { MongoBookingRepository } from './modules/bookings/booking.repository';
import { BookingService } from './modules/bookings/booking.service';
import { MongoEventRepository } from './modules/events/event.repository';
import { EventService } from './modules/events/event.service';
import { MongoEventImageRepository } from './modules/events/eventImage.repository';
import { EventImageService } from './modules/events/eventImage.service';
import { MongoUserRepository } from './modules/users/user.repository';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function bootstrap(): Promise<void> {
  const env = parseEnv(process.env);
  await connectDatabase(env.MONGODB_URI);

  const clock = new SystemClock();
  const userRepository = new MongoUserRepository();
  const passwordHasher = new BcryptPasswordHasher(env.BCRYPT_ROUNDS);
  const tokenService = new JwtTokenService(
    { secret: env.JWT_SECRET, expiresIn: env.JWT_EXPIRES_IN },
    clock,
  );
  const authService = new AuthService(userRepository, passwordHasher, tokenService, clock);
  const eventRepository = new MongoEventRepository();
  const bookingRepository = new MongoBookingRepository();
  const eventImageRepository = new MongoEventImageRepository();
  const eventService = new EventService(eventRepository, clock, bookingRepository);
  const eventImageService = new EventImageService(eventImageRepository, clock);
  const bookingService = new BookingService(bookingRepository, eventRepository, clock);

  const app = createApp({
    env,
    clock,
    authService,
    tokenService,
    eventService,
    eventImageService,
    bookingService,
  });

  const server = app.listen(env.PORT, () => {
    console.log(`Server listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (): Promise<void> => {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    void shutdown();
  });
  process.on('SIGTERM', () => {
    void shutdown();
  });
}

void bootstrap().catch((error: unknown) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
