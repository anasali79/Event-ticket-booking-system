import path from 'path';
import dotenv from 'dotenv';
import { SystemClock } from '../common/clock';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { parseEnv } from '../config/env';
import { MongoEventRepository } from '../modules/events/event.repository';
import { seedEvents } from '../modules/events/eventSeeder';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function run(): Promise<void> {
  const env = parseEnv(process.env);
  await connectDatabase(env.MONGODB_URI);

  try {
    const result = await seedEvents({
      eventRepository: new MongoEventRepository(),
      clock: new SystemClock(),
    });

    console.log(
      `Demo events seed complete: ${result.createdCount} created, ${result.skippedCount} skipped.`,
    );
  } finally {
    await disconnectDatabase();
  }
}

void run().catch((error: unknown) => {
  console.error('Demo events seed failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
