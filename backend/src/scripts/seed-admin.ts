import path from 'path';
import dotenv from 'dotenv';
import { SystemClock } from '../common/clock';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { parseEnv } from '../config/env';
import { seedAdmin } from '../modules/auth/adminSeeder';
import { BcryptPasswordHasher } from '../modules/auth/passwordHasher';
import { MongoUserRepository } from '../modules/users/user.repository';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function run(): Promise<void> {
  const env = parseEnv(process.env);
  await connectDatabase(env.MONGODB_URI);

  try {
    const result = await seedAdmin({
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
      userRepository: new MongoUserRepository(),
      passwordHasher: new BcryptPasswordHasher(env.BCRYPT_ROUNDS),
      clock: new SystemClock(),
    });

    if (result.created) {
      console.log(`Admin user created: ${result.user.email}`);
    } else {
      console.log(`Admin user already exists: ${result.user.email}`);
    }
  } finally {
    await disconnectDatabase();
  }
}

void run().catch((error: unknown) => {
  console.error('Admin seed failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
