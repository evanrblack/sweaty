const child_process = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const util = require('util');
const ytdl = require('ytdl-core');

const { objectExists, uploadObject, renameObject, deleteObject } = require('./s3');

const tempDir = path.join(os.tmpdir(), 'sweaty-audio');
if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir);
}
const audioDir = 'audio';

const pAccess = util.promisify(fs.access);
const pUnlink = util.promisify(fs.unlink);
const pExecFile = util.promisify(child_process.execFile);
const timeRegExp = /^(\d+):(\d{2})$/
const nameRegExp = /^[a-z0-9-]+$/;

async function fileExists(p) {
  try {
    await pAccess(p);
    return true;
  } catch (e) {
    return false;
  }
}

function getTime(timeStr) {
  const match = timeRegExp.exec(timeStr);
  if (match) {
    return parseInt(match[1]) * 60 + parseInt(match[2]);
  } else {
    return parseInt(timeStr);
  }
}

async function createSnip(url, from, to, name) {
  from = getTime(from);
  to = getTime(to);

  if (!url || !ytdl.validateURL(url)) {
    throw new Error('Invalid URL');
  }

  if (Number.isNaN(from) || Number.isNaN(to) || from >= to) {
    throw new Error('Invalid timespan')
  }

  if (!name || !name.match(nameRegExp)) {
    throw new Error('Invalid name');
  }

  const snipName = `${name}.opus`;
  if (await objectExists(snipName)) {
    throw new Error(`Snip named ${name} already exists`);
  }

  const info = await ytdl.getInfo(url);
  const format = ytdl.chooseFormat(info.formats, { quality: 'highestaudio' });
  const rawName = `${info.videoDetails.videoId}.${format.container}`;
  const rawPath = path.join(tempDir, rawName);
  const processedName = `${Date.now()}.opus`;
  const processedPath = path.join(tempDir, processedName);

  const rawExists = await fileExists(rawPath);
  if (!rawExists) {
    const readStream = ytdl.downloadFromInfo(info, { format });
    const writeStream = fs.createWriteStream(rawPath);
    const closePromise = new Promise((resolve, reject) => {
      writeStream.on('close', () => resolve());
    });
    readStream.pipe(writeStream);
    await closePromise;
  }

  await trim(rawPath, from, to, processedPath);
  const body = fs.createReadStream(processedPath);
  await uploadObject(snipName, body);
  await pUnlink(processedPath);
}

async function deleteSnip(name) {
  const snipName = `${name}.opus`;
  if (!(await objectExists(snipName))) {
    throw new Error(`Snip named ${name} doesn't exist`);
  }
  await deleteObject(`${name}.opus`);
}

async function renameSnip(from, to) {
  const fromKey = `${from}.opus`;
  const toKey = `${to}.opus`;
  if (await objectExists(toKey)) {
    throw new Error(`Snip named ${to} already exists`);
  }
  await renameObject(fromKey, toKey);
}

async function trim(inPath, from, to, outPath) {
  try {
    const args = [
      '-i', inPath,
      '-ss', from,
      '-t', to - from,
      '-filter:a', 'loudnorm',
      '-vn',
      outPath
    ];
    await pExecFile('ffmpeg', args);
  } catch (e) {
    console.warn(e.message);
    throw new Error('Issue while trimming audio');
  }
}

module.exports = { createSnip, renameSnip, deleteSnip };
