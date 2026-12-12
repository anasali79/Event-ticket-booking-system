import path from 'path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../../src/config/database';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

/**
 * Connects to the real MongoDB test database specified by MONGODB_URI_TEST.
 * Fails loudly if MONGODB_URI_TEST is missing instead of falling back to an in-memory DB.
 */
export async function setupTestDatabase(): Promise<void> {
  const testUri = process.env.MONGODB_URI_TEST?.trim();
  if (!testUri) {
    throw new Error(
      'MONGODB_URI_TEST is not set in backend/.env. Provide a real MongoDB test URI before running integration tests.',
    );
  }
  await connectDatabase(testUri);
}

/**
 * Deletes all documents from every collection in the active test database to keep tests isolated.
 */
export async function clearTestDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 1) {
    return;
  }
  const { collections } = mongoose.connection;
  const deletions = Object.values(collections).map((collection) => collection.deleteMany({}));
  await Promise.all(deletions);
}

/**
 * Disconnects Mongoose from the test database after suites complete.
 */
export async function teardownTestDatabase(): Promise<void> {
  await disconnectDatabase();
}
