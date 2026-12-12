import dns from 'dns';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../../../src/config/database';

describe('database connection helpers (unit)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should reject an empty MongoDB URI', async () => {
    await expect(connectDatabase('   ')).rejects.toThrow(/must not be empty/i);
  });

  it('should connect standard mongodb:// URIs without changing DNS servers', async () => {
    const connectSpy = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    const setServersSpy = jest.spyOn(dns, 'setServers');

    await connectDatabase('mongodb://localhost:27017/test');

    expect(setServersSpy).not.toHaveBeenCalled();
    expect(connectSpy).toHaveBeenCalledWith('mongodb://localhost:27017/test');
  });

  it('should configure public DNS for mongodb+srv:// when only loopback DNS is configured', async () => {
    const connectSpy = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    jest.spyOn(dns, 'getServers').mockReturnValue(['127.0.0.1']);
    const setServersSpy = jest.spyOn(dns, 'setServers').mockImplementation(() => undefined);

    await connectDatabase('mongodb+srv://user:pass@cluster0.example.mongodb.net/db');

    expect(setServersSpy).toHaveBeenCalledWith(['1.1.1.1', '8.8.8.8']);
    expect(connectSpy).toHaveBeenCalled();
  });

  it('should keep system DNS for mongodb+srv:// when non-loopback DNS servers are present', async () => {
    const connectSpy = jest.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    jest.spyOn(dns, 'getServers').mockReturnValue(['192.168.1.1']);
    const setServersSpy = jest.spyOn(dns, 'setServers').mockImplementation(() => undefined);

    await connectDatabase('mongodb+srv://user:pass@cluster0.example.mongodb.net/db');

    expect(setServersSpy).not.toHaveBeenCalled();
    expect(connectSpy).toHaveBeenCalled();
  });

  it('should skip disconnecting when already disconnected', async () => {
    const disconnectSpy = jest.spyOn(mongoose, 'disconnect').mockResolvedValue();

    await disconnectDatabase();

    expect(disconnectSpy).not.toHaveBeenCalled();
  });
});
