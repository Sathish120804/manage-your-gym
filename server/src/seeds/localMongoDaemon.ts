import fs from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import path from 'path';

async function startLocalMongo() {
  const dbPath = path.resolve(__dirname, '../../../.mongo-data');
  fs.mkdirSync(dbPath, { recursive: true });

  const server = await MongoMemoryServer.create({
    instance: {
      port: 27017,
      ip: '127.0.0.1',
      dbPath,
      storageEngine: 'wiredTiger',
    },
  });

  console.log(`[Local MongoDB] Running at ${server.getUri()} (data: ${dbPath})`);

  const shutdown = async () => {
    await server.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startLocalMongo().catch((err) => {
  console.error('[Local MongoDB Error]', err);
  process.exit(1);
});
