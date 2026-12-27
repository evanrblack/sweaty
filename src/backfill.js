import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { REST, Routes } from 'discord.js';

import { config } from './config.js';
import { LocalSnipStorage } from './local-snip-storage.js';

const SNIP_REGEX = /^!snip\s+(\S+)\s+(\S+)\s+(\S+)\s+([a-z0-9-]+)\s*$/;
// Slash commands replaced the legacy !snip bot in May 2023.
const DEFAULT_BEFORE = '2023-05-21T16:42:03.000Z';
const DISCORD_EPOCH = 1420070400000n;

function toSnowflake(value) {
  if (/^\d{17,20}$/.test(value)) {
    return value;
  }

  const ms = Date.parse(value);
  if (Number.isNaN(ms)) {
    throw new Error(`Invalid --before timestamp or snowflake: ${value}`);
  }
  if (ms < Number(DISCORD_EPOCH)) {
    throw new Error(`Timestamp is before Discord's epoch: ${value}`);
  }

  return ((BigInt(ms) - DISCORD_EPOCH) << 22n).toString();
}

async function fetchAllMessages(rest, channelId, { before } = {}) {
  const messages = [];
  let cursor = before ? toSnowflake(before) : undefined;

  while (true) {
    const query = new URLSearchParams({ limit: '100' });
    if (cursor) {
      query.set('before', cursor);
    }

    const page = await rest.get(Routes.channelMessages(channelId), { query });
    if (!Array.isArray(page) || page.length === 0) {
      break;
    }

    messages.push(...page);
    if (messages.length % 1000 < 100) {
      console.error(`Fetched ${messages.length} messages...`);
    }

    if (page.length < 100) {
      break;
    }
    cursor = page[page.length - 1].id;
  }

  return messages.reverse();
}

export function parseEvents(messages) {
  const events = [];
  let contentMessages = 0;

  for (const message of messages) {
    if (message.author?.bot) continue;

    const content =
      typeof message.content === 'string' ? message.content.trim() : '';
    if (content) {
      contentMessages++;
    }

    const snipMatch = content.match(SNIP_REGEX);
    if (snipMatch) {
      events.push({
        type: 'snip',
        name: snipMatch[4],
        createdBy: {
          id: message.author.id,
          username: message.author.username ?? message.author.global_name,
        },
        createdAt: normalizeTimestamp(message.timestamp),
      });
    }
  }

  return { events, contentMessages };
}

export function buildBackfillMap(events) {
  const metadataByName = new Map();
  const counts = { snips: 0 };

  for (const event of events) {
    if (event.type === 'snip') {
      metadataByName.set(event.name, {
        createdBy: event.createdBy,
        createdAt: event.createdAt,
      });
      counts.snips++;
    }
  }

  return { metadataByName, counts };
}

function normalizeTimestamp(timestamp) {
  const ms = Date.parse(timestamp);
  return Number.isNaN(ms) ? String(timestamp) : new Date(ms).toISOString();
}

async function main() {
  const { values, positionals } = parseArgs({
    options: {
      channel: { type: 'string', short: 'c' },
      before: { type: 'string' },
      overwrite: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
    },
    allowPositionals: true,
  });

  const channelId = values.channel ?? positionals[0];
  if (!channelId) {
    throw new Error(
      'Usage: node src/backfill.js --channel <channel-id> [--before <timestamp|snowflake>] [--dry-run] [--overwrite]',
    );
  }
  const before = values.before ?? DEFAULT_BEFORE;
  if (!config.discord.token) {
    throw new Error('SWEATY_DISCORD_TOKEN is not set.');
  }

  const storage = new LocalSnipStorage(config.storageDir);
  await storage.initialize();

  try {
    const currentNames = new Set(storage.listNames());
    const rest = new REST().setToken(config.discord.token);
    console.log(`Scanning messages before ${before}.`);
    const messages = await fetchAllMessages(rest, channelId, { before });
    const { events, contentMessages } = parseEvents(messages);

    console.log(
      `Fetched ${messages.length} message(s) from channel ${channelId}.`,
    );
    if (messages.length > 0 && contentMessages === 0) {
      console.warn(
        'No message content was returned. Enable the Message Content intent for the bot in the Discord Developer Portal.',
      );
    }

    const { metadataByName, counts } = buildBackfillMap(events);
    console.log(`Found ${counts.snips} !snip command(s).`);

    const dryRun = values['dry-run'] ?? false;
    let updated = 0;
    let skippedExisting = 0;
    let skippedMissing = 0;

    for (const [name, metadata] of metadataByName) {
      if (!currentNames.has(name)) {
        skippedMissing++;
        continue;
      }

      const existing = storage.getMetadata(name);
      if (existing && !values.overwrite) {
        skippedExisting++;
        continue;
      }

      if (dryRun) {
        const who =
          metadata.createdBy.username ?? metadata.createdBy.id ?? 'unknown';
        console.log(
          `[dry-run] ${name}: ${who} (${metadata.createdBy.id}) at ${metadata.createdAt}`,
        );
      } else {
        storage.setMetadata(name, metadata);
      }
      updated++;
    }

    console.log(
      `${dryRun ? 'Would update' : 'Updated'} ${updated} snip(s); skipped ${skippedExisting} already tracked and ${skippedMissing} no longer present.`,
    );

    const untracked = storage
      .listNames()
      .filter(
        (name) => !metadataByName.has(name) && !storage.getMetadata(name),
      );
    if (untracked.length > 0) {
      console.log(
        `${untracked.length} existing snip(s) still have no matching !snip command.`,
      );
    }
  } finally {
    storage.close();
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
