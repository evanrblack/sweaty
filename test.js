import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LocalSnipStorage } from './src/local-snip-storage.js';

const storageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sweaty-test-'));
const snipStorage = new LocalSnipStorage(storageDir);
await snipStorage.initialize();

snipStorage.listNames();
snipStorage.close();
fs.rmSync(storageDir, { recursive: true, force: true });
