import { Bot } from './bot.js';
import { config } from './config.js';
import { LocalSnipStorage } from './local-snip-storage.js';
import { Web } from './web.js';

async function bootstrap() {
  const snipStorage = new LocalSnipStorage();
  const web = new Web(snipStorage);
  const bot = new Bot(snipStorage);
}

bootstrap().catch((error) => console.error(error));
