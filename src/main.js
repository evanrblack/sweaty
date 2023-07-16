import process from 'node:process';

import { Bot } from './bot.js';
import { config } from './config.js';
import { LocalSnipStorage } from './local-snip-storage.js';
import { Snipper } from './snipper.js';
import { Web } from './web.js';

async function bootstrap() {
  const snipStorage = new LocalSnipStorage();
  await snipStorage.initialize();
  // const web = new Web({ storage });
  // await web.start();
  const snipper = new Snipper();
  const bot = new Bot({ token: config.discord.token, snipStorage, snipper });
  await bot.start();
  const web = new Web();
  web.start();
  process.on('SIGINT', async () => {
    await bot.stop();
    web.stop();
  });
}

bootstrap().catch((error) => console.error(error));
