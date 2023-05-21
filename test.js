import { LocalSnipStorage } from './src/local-snip-storage.js';

const snipStorage = new LocalSnipStorage();
await snipStorage.initialize();

snipStorage.listNames();
