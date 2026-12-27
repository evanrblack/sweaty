import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { config } from './config.js';

export class LocalSnipStorage {
  #basepath;
  #dbPath;
  #db;
  #map;

  constructor(basepath = config.storageDir) {
    this.#basepath = basepath;
    this.#dbPath = path.join(this.#basepath, '.metadata.db');
    this.#map = new Map();
  }

  async initialize() {
    await fs.promises.mkdir(this.#basepath, { recursive: true });

    this.#db?.close();
    this.#db = new DatabaseSync(this.#dbPath);
    this.#db.exec(`
      CREATE TABLE IF NOT EXISTS snips (
        name TEXT PRIMARY KEY,
        created_by_id TEXT,
        created_by_username TEXT,
        created_at TEXT NOT NULL
      )
    `);

    await this.#refreshMap();
  }

  close() {
    this.#db?.close();
    this.#db = null;
  }

  createWriteStream(name, metadata = {}) {
    this.#validateName(name);
    if (this.#map.has(name)) {
      throw new Error(`Snip already exists: ${name}`);
    }

    const db = this.#getDb();
    const file = name + '.opus';
    const filepath = path.join(this.#basepath, file);
    const creator = this.#normalizeCreator(metadata.createdBy);
    const createdAt =
      metadata.createdAt instanceof Date
        ? metadata.createdAt.toISOString()
        : String(metadata.createdAt ?? new Date().toISOString());

    const fd = fs.openSync(filepath, 'wx');
    let inserted = false;
    try {
      db.prepare(
        `INSERT INTO snips (name, created_by_id, created_by_username, created_at)
         VALUES (?, ?, ?, ?)`,
      ).run(name, creator.id, creator.username, createdAt);
      inserted = true;

      const stream = fs.createWriteStream(null, { fd });
      this.#map.set(name, file);
      return stream;
    } catch (error) {
      if (inserted) {
        try {
          db.prepare('DELETE FROM snips WHERE name = ?').run(name);
        } catch {
          // Preserve the original error.
        }
      }
      try {
        fs.closeSync(fd);
      } catch {
        // Preserve the original error.
      }
      try {
        fs.unlinkSync(filepath);
      } catch {
        // Preserve the original error.
      }
      throw error;
    }
  }

  createReadStream(name) {
    this.#validateName(name);
    if (!this.#map.has(name)) {
      throw new Error(`Snip does not exist: ${name}`);
    }
    return fs.createReadStream(path.join(this.#basepath, name + '.opus'));
  }

  getMetadata(name) {
    this.#validateName(name);
    if (!this.#map.has(name)) {
      throw new Error(`Snip does not exist: ${name}`);
    }

    const row = this.#getDb()
      .prepare(
        `SELECT created_by_id, created_by_username, created_at
         FROM snips WHERE name = ?`,
      )
      .get(name);
    if (!row) {
      return null;
    }

    const hasCreator =
      row.created_by_id !== null || row.created_by_username !== null;
    return {
      createdBy: hasCreator
        ? { id: row.created_by_id, username: row.created_by_username }
        : null,
      createdAt: row.created_at,
    };
  }

  setMetadata(name, metadata = {}) {
    this.#validateName(name);
    if (!this.#map.has(name)) {
      throw new Error(`Snip does not exist: ${name}`);
    }

    const creator = this.#normalizeCreator(metadata.createdBy);
    const createdAt =
      metadata.createdAt instanceof Date
        ? metadata.createdAt.toISOString()
        : String(metadata.createdAt ?? new Date().toISOString());

    this.#getDb()
      .prepare(
        `INSERT INTO snips (name, created_by_id, created_by_username, created_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(name) DO UPDATE SET
           created_by_id = excluded.created_by_id,
           created_by_username = excluded.created_by_username,
           created_at = excluded.created_at`,
      )
      .run(name, creator.id, creator.username, createdAt);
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

  #normalizeCreator(createdBy) {
    if (typeof createdBy === 'string') {
      return { id: createdBy, username: null };
    }
    if (createdBy && typeof createdBy === 'object') {
      const username = createdBy.username ?? createdBy.name;
      return {
        id: createdBy.id == null ? null : String(createdBy.id),
        username: username == null ? null : String(username),
      };
    }
    return { id: null, username: null };
  }

  #getDb() {
    if (!this.#db) {
      throw new Error('Snip storage is not initialized');
    }
    return this.#db;
  }

  #validateName(name) {
    if (!/^[a-z0-9-]+$/.test(name)) {
      throw new Error(`Invalid snip name: ${name}`);
    }
  }
}
