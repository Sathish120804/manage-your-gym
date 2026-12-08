import { createApp } from './app';
import { connectDB } from './config/db';
import { env } from './config/env';
import { ensurePermissionsSeeded, ensureSubscriptionPlansSeeded } from './services/bootstrap.service';
import { startScheduledJobs } from './services/scheduler.service';

async function bootstrap() {
  await connectDB();
  await ensurePermissionsSeeded();
  await ensureSubscriptionPlansSeeded();
  startScheduledJobs();

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`[Manage Your Gym] Server listening on http://localhost:${env.PORT}`);
    console.log(`[Manage Your Gym] Swagger docs at http://localhost:${env.PORT}/api/docs`);
  });
}

bootstrap().catch((err) => {
  console.error('[Server Startup Error]', err);
  process.exit(1);
});
