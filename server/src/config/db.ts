import mongoose, { ClientSession } from 'mongoose';
import { env } from './env';

export async function connectDB(uri?: string): Promise<void> {
  const targetUri = uri || env.MONGODB_URI;
  mongoose.set('strictQuery', true);
  await mongoose.connect(targetUri);
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}

/**
 * Runs an operation inside a MongoDB transaction when connected to a replica set
 * (e.g. MongoDB Atlas). Gracefully falls back to non-transactional execution on
 * standalone instances or in-memory single-node test servers where transactions
 * are unsupported.
 */
export async function withOptionalTransaction<T>(
  work: (session: ClientSession | null) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    try {
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      const codeName = (err as { codeName?: string })?.codeName;
      if (
        codeName === 'IllegalOperation' ||
        msg.includes('Transaction numbers are only allowed on a replica set member') ||
        msg.includes('replica set')
      ) {
        return await work(null);
      }
      throw err;
    }
  } finally {
    await session.endSession();
  }
}
