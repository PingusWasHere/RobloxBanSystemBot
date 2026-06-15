import { createApplication } from './application.js';
import { loadConfig } from './config/env.js';

const config = loadConfig();
const application = await createApplication(config);

let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  application.context.logger.info({ signal }, 'Stopping bot');
  await application.stop();
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

application.start().catch(async (error) => {
  application.context.logger.fatal(
    { error: { message: error.message, stack: error.stack } },
    'Startup failed',
  );
  await application.stop();
  process.exitCode = 1;
});
