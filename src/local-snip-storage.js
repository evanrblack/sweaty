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
        created_at TEXT NOT NULL,
        source_url TEXT,
        start_seconds REAL,
        end_seconds REAL,
        guild_id TEXT,
        channel_id TEXT
      )
    `);

    this.#migrateSchema();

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
    const normalized = this.#normalizeMetadata(metadata);

    const fd = fs.openSync(filepath, 'wx');
    let inserted = false;
    try {
      db.prepare(
        `INSERT INTO snips (
           name, created_by_id, created_by_username, created_at,
           source_url, start_seconds, end_seconds, guild_id, channel_id
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        name,
        normalized.createdById,
        normalized.createdByUsername,
        normalized.createdAt,
        normalized.sourceUrl,
        normalized.startSeconds,
        normalized.endSeconds,
        normalized.guildId,
        normalized.channelId,
      );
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
        `SELECT
           created_by_id, created_by_username, created_at,
           source_url, start_seconds, end_seconds, guild_id, channel_id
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
      sourceUrl: row.source_url,
      startSeconds: row.start_seconds,
      endSeconds: row.end_seconds,
      guildId: row.guild_id,
      channelId: row.channel_id,
    };
  }

  setMetadata(name, metadata = {}) {
    this.#validateName(name);
    if (!this.#map.has(name)) {
      throw new Error(`Snip does not exist: ${name}`);
    }

    const normalized = this.#normalizeMetadata(metadata);

    this.#getDb()
      .prepare(
        `INSERT INTO snips (
           name, created_by_id, created_by_username, created_at,
           source_url, start_seconds, end_seconds, guild_id, channel_id
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(name) DO UPDATE SET
           created_by_id = excluded.created_by_id,
           created_by_username = excluded.created_by_username,
           created_at = excluded.created_at,
           source_url = excluded.source_url,
           start_seconds = excluded.start_seconds,
           end_seconds = excluded.end_seconds,
           guild_id = excluded.guild_id,
           channel_id = excluded.channel_id`,
      )
      .run(
        name,
        normalized.createdById,
        normalized.createdByUsername,
        normalized.createdAt,
        normalized.sourceUrl,
        normalized.startSeconds,
        normalized.endSeconds,
        normalized.guildId,
        normalized.channelId,
      );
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

  #migrateSchema() {
    const columns = new Set(
      this.#getDb()
        .prepare('PRAGMA table_info(snips)')
        .all()
        .map((row) => row.name),
    );
    const expected = {
      source_url: 'TEXT',
      start_seconds: 'REAL',
      end_seconds: 'REAL',
      guild_id: 'TEXT',
      channel_id: 'TEXT',
    };
    for (const [name, type] of Object.entries(expected)) {
      if (!columns.has(name)) {
        this.#getDb().exec(`ALTER TABLE snips ADD COLUMN ${name} ${type}`);
      }
    }
  }

  #normalizeMetadata(metadata) {
    const creator = this.#normalizeCreator(metadata.createdBy);
    const createdAt =
      metadata.createdAt instanceof Date
        ? metadata.createdAt.toISOString()
        : String(metadata.createdAt ?? new Date().toISOString());
    return {
      createdById: creator.id,
      createdByUsername: creator.username,
      createdAt,
      sourceUrl: this.#normalizeString(metadata.sourceUrl),
      startSeconds: this.#normalizeNumber(metadata.startSeconds),
      endSeconds: this.#normalizeNumber(metadata.endSeconds),
      guildId: this.#normalizeString(metadata.guildId),
      channelId: this.#normalizeString(metadata.channelId),
    };
  }

  #normalizeString(value) {
    return value == null ? null : String(value);
  }

  #normalizeNumber(value) {
    if (value == null || value === '') {
      return null;
    }
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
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
