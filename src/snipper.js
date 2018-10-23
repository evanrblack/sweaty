const ffmpeg = require('ffmpeg');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ytdl = require('ytdl-core');
const util = require('util');

const tempDir = path.join(os.tmpdir(), 'sweaty-audio');
if (!fs.existsSync(tempDir)) {
  fs.mkdir(tempDir);
}
const audioDir = 'audio';

const pAccess = util.promisify(fs.access);
const nameRegExp = /^[a-z0-9-]+$/;

async function fileExists(p) {
  let exists = false;
  try {
    await pAccess(p);
    exists = true;
  } catch(e) {
    // noop
  }
  return exists;
}

async function snip(url, from, to, name) {
  from = parseInt(from);
  to = parseInt(to);

  if (!url || !ytdl.validateURL(url)) {
    throw new Error('Invalid URL');
  }

  if (Number.isNaN(from) || Number.isNaN(to) || from >= to) {
    throw new Error('Invalid timespan')
  }

  if (!name || !name.match(nameRegExp)) {
    throw new Error('Invalid name');
  }

  const outPath = path.join(audioDir, `${name}.opus`);
  if (await fileExists(outPath)) {
    throw new Error(`Snippet named ${name} already exists`);
  }

  const info = await ytdl.getInfo(url);
  const format = ytdl.chooseFormat(info.formats, { quality: 'highestaudio' });
  const filename = `${info.video_id}.${format.container}`;
  const filepath = path.join(tempDir, filename);

  const exists = await fileExists(filepath);

  if (!exists) {
    const readStream = ytdl.downloadFromInfo(info, { format });
    const writeStream = fs.createWriteStream(filepath);
    /*
    readStream.on('progress', (chunk, downloaded, length) => {
      console.debug({ chunk, downloaded, length });
    });
    */
    const closePromise = new Promise((resolve, reject) => {
      writeStream.on('close', () => resolve());
    });
    readStream.pipe(writeStream);
    await closePromise;
  }

  await trim(filepath, from, to, outPath);
}

async function trim(inPath, from, to, outPath) {
  const audio = await (new ffmpeg(inPath));
  audio.setVideoStartTime(from);
  audio.setVideoDuration(to - from);
  await audio.save(outPath);
}

module.exports = { snip };
