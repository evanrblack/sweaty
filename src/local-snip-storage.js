import fs from 'node:fs';
import path from 'node:path';

export class LocalSnipStorage {
  #basepath;
  #map;

  constructor() {
    this.#basepath = 'snips/';
    this.#map = new Map();
  }

  async initialize() {
    await fs.promises.mkdir(this.#basepath, { recursive: true });
    await this.#refreshMap();
  }

  createWriteStream(name) {
    this.#validateName(name);
    if (this.#map.has(name)) {
      throw new Error(`Snip already exists: ${name}`);
    }
    return fs.createWriteStream(path.join(this.#basepath, name + '.opus'));
  }

  createReadStream(name) {
    this.#validateName(name);
    if (!this.#map.has(name)) {
      throw new Error(`Snip does not exist: ${name}`);
    }
    return fs.createReadStream(path.join(this.#basepath, name + '.opus'));
  }

  listNames(query) {
    const matched = [];
    for (const key of this.#map.keys()) {
      if (!query || key.startsWith(query)) {
        matched.push(key);
      }
    }
    return matched;
  }

  async #refreshMap() {
    const map = new Map();
    const files = await fs.promises.readdir(this.#basepath);
    for (const file of files) {
      if (file.endsWith('.opus')) {
        const key = file.replace('.opus', '');
        map.set(key, file);
      }
    }
    this.#map = map;
  }

  #validateName(name) {
    if (!/^[a-z0-9-]+$/.test(name)) {
      throw new Error(`Invalid snip name: ${name}`);
    }
  }
}
