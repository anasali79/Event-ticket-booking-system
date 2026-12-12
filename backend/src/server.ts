import path from 'path';
import dotenv from 'dotenv';
import { createApp } from './app';
import { SystemClock } from './common/clock';
import { connectDatabase, disconnectDatabase } from './config/database';
import { parseEnv } from './config/env';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function bootstrap(): Promise<void> {
  const env = parseEnv(process.env);
  await connectDatabase(env.MONGODB_URI);

  const app = createApp({
    env,
    clock: new SystemClock(),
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
