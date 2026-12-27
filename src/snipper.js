import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { chooseFormat, parseVideoId, Quality, Ytdl } from '@distube/ytdl-core';

import { parseClipTime } from './time.js';

const pExecFile = promisify(execFile);
const tempDir = path.join(os.tmpdir(), 'sweaty-audio');
const MAX_SNIP_SECONDS = 60;

async function fileExists(filePath) {
  try {
    await fs.promises.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export class Snipper {
  #ytdl;

  constructor({ ytdl = new Ytdl() } = {}) {
    this.#ytdl = ytdl;
  }

  async #ensureTempDir() {
    await fs.promises.mkdir(tempDir, { recursive: true });
  }

  async #downloadRaw(info, format, rawPath) {
    if (await fileExists(rawPath)) {
      return;
    }

    await this.#ensureTempDir();
    const partPath = `${rawPath}.part`;
    try {
      await pipeline(
        this.#ytdl.download(info, { format }),
        fs.createWriteStream(partPath),
      );
      await fs.promises.rename(partPath, rawPath);
    } catch (error) {
      await fs.promises.rm(partPath, { force: true });
      throw error;
    }
  }

  async #trim(inPath, from, to, outPath) {
    try {
      await pExecFile('ffmpeg', [
        '-y',
        '-i',
        inPath,
        '-ss',
        String(from),
        '-t',
        String(to - from),
        '-filter:a',
        'loudnorm',
        '-vn',
        '-ac',
        '1',
        '-c:a',
        'libopus',
        '-b:a',
        '64k',
        '-f',
        'ogg',
        outPath,
      ]);
    } catch (error) {
      console.warn(error.message);
      throw new Error('Issue while trimming audio');
    }
  }

  /**
   * Downloads, trims, and normalizes a YouTube clip.
   * Returns a readable stream and a cleanup function for the temporary output.
   */
  async createSnip(url, start, end) {
    const from = parseClipTime(start);
    const to = parseClipTime(end);

    if (!url || !parseVideoId(url)) {
      throw new Error('Invalid URL');
    }

    if (
      !Number.isFinite(from) ||
      !Number.isFinite(to) ||
      from < 0 ||
      to <= from
    ) {
      throw new Error('Invalid timespan');
    }

    if (to - from > MAX_SNIP_SECONDS) {
      throw new Error('Snip is too long (maximum 1 minute)');
    }

    const info = await this.#ytdl.getInfo(url);
    if (from >= info.videoDetails.lengthSeconds) {
      throw new Error('Start time is past the end of the video');
    }

    const format = chooseFormat(info.formats, {
      quality: Quality.HighestAudio,
      filter: { hasAudio: true, hasVideo: false },
    });
    const rawPath = path.join(
      tempDir,
      `${info.videoDetails.id}.${format.itag}.${format.container}`,
    );
    await this.#downloadRaw(info, format, rawPath);

    await this.#ensureTempDir();
    const processedPath = path.join(
      tempDir,
      `${info.videoDetails.id}-${Date.now()}.opus`,
    );
    await this.#trim(rawPath, from, to, processedPath);

    return {
      stream: fs.createReadStream(processedPath),
      metadata: {
        sourceUrl: url,
        startSeconds: from,
        endSeconds: to,
      },
      cleanup: async () => {
        await fs.promises.rm(processedPath, { force: true });
      },
    };
  }
}
