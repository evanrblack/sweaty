import process from 'node:process';

import { Bot } from './bot.js';
import { config } from './config.js';
import { LocalSnipStorage } from './local-snip-storage.js';
import { register } from './slash-commands.js';
import { Snipper } from './snipper.js';

async function bootstrap() {
  const snipStorage = new LocalSnipStorage(config.storageDir);
  await snipStorage.initialize();
  const snipper = new Snipper();
  const bot = new Bot({ token: config.discord.token, snipStorage, snipper });
  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    try {
      await bot.stop();
    } catch (error) {
      console.error(error);
    } finally {
      snipStorage.close();
    }
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  await register();
  await bot.start();
}

bootstrap().catch((error) => console.error(error));
