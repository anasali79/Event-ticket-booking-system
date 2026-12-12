import mongoose, { Schema } from 'mongoose';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from '../helpers/db';

interface ProbeDoc {
  label: string;
}

const ProbeSchema = new Schema<ProbeDoc>({
  label: { type: String, required: true },
});

const ProbeModel =
  (mongoose.models.DatabaseProbe as mongoose.Model<ProbeDoc> | undefined) ??
  mongoose.model<ProbeDoc>('DatabaseProbe', ProbeSchema);

describe('Database connection integration (real MongoDB)', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  }, 15000);

  afterEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('should persist documents to real MongoDB and isolate tests via collection cleanup', async () => {
    // Arrange & Act
    await ProbeModel.create({ label: 'phase-1-probe' });
    const countAfterInsert = await ProbeModel.countDocuments();

    // Assert
    expect(mongoose.connection.readyState).toBe(1);
    expect(countAfterInsert).toBe(1);
  });

  it('should start with an empty collection after the previous test cleanup', async () => {
    // Act
    const countInNextTest = await ProbeModel.countDocuments();

    // Assert
    expect(countInNextTest).toBe(0);
  });

  it('should be idempotent when connectDatabase is called while already connected', async () => {
    // Act & Assert
    await expect(setupTestDatabase()).resolves.toBeUndefined();
    expect(mongoose.connection.readyState).toBe(1);
  });
});
