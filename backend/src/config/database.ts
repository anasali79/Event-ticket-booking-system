import dns from 'dns';
import mongoose from 'mongoose';

function ensureSrvDnsServers(uri: string): void {
  if (!uri.startsWith('mongodb+srv://')) {
    return;
  }
  const servers = dns.getServers();
  const hasOnlyLoopback =
    servers.length > 0 && servers.every((server) => server === '127.0.0.1' || server === '::1');
  if (hasOnlyLoopback) {
    // Windows c-ares can default to loopback DNS without a local resolver, breaking mongodb+srv lookups.
    dns.setServers(['1.1.1.1', '8.8.8.8']);
  }
}

/**
 * Establishes a Mongoose connection to the configured MongoDB URI.
 *
 * @param uri - MongoDB connection string (local Docker, local daemon, or Atlas).
 */
export async function connectDatabase(uri: string): Promise<void> {
  if (!uri.trim()) {
    throw new Error('MongoDB connection URI must not be empty');
  }

  if (mongoose.connection.readyState === 1) {
    return;
  }

  ensureSrvDnsServers(uri);
  await mongoose.connect(uri);
}

/**
 * Cleanly closes the active Mongoose database connection when connected or connecting.
 */
export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
}
