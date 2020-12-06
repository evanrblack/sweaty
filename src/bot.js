const util = require('util');
const Discord = require('discord.js');

const config = require('./config');
const { createSnip, renameSnip, deleteSnip } = require('./snipper');
const { getReadStream, listObjects } = require('./s3');

const snipRegExp = /^!snip (.+) (.+) (.+) (.+)$/;
const renameRegExp = /^!rename (.+) (.+)$/;
const deleteRegExp = /^!delete ([a-z0-9-]+)$/;
const playRegExp = /^!play ([a-z0-9-]+)$/;
const killRegExp = /^!kill/;

const client = new Discord.Client();
client.on('message', async (message) => {
  const snipMatch = message.content.match(snipRegExp);
  const renameMatch = message.content.match(renameRegExp);
  const deleteMatch = message.content.match(deleteRegExp);
  const playMatch = message.content.match(playRegExp);
  const killMatch = message.content.match(killRegExp);

  if (snipMatch) {
    const [_, url, from, to, name] = snipMatch;
    try {
      await message.channel.send(`Attempting to snip ${name}...`);
      await createSnip(url, from, to, name);
      await message.channel.send(`Finished snipping ${name}!`);
    } catch (e) {
      await message.channel.send(`ERROR: ${e.message}`);
    }
  }

  if (renameMatch) {
    const [_, from, to] = renameMatch;
    try {
      await renameSnip(from, to);
      await message.channel.send(`Renamed ${from} to ${to}`);
    } catch (e) {
      await message.channel.send(`ERROR: ${e.message}`);
    }
  }

  if (deleteMatch) {
    if (!message.guild) return;
    if (message.guild.ownerID !== message.author.id) return;

    const name = deleteMatch[1];
    try {
      await deleteSnip(name);
      await message.channel.send(`Deleted ${name}!`);
    } catch (e) {
      await message.channel.send(`ERROR: ${e.message}`);
    }
  }

  if (playMatch) {
    if (!message.guild) return;
    if (!message.member.voice.channel) return;

    const connection = await message.member.voice.channel.join();
    const snipName = playMatch[1];
    let filename;
    if (snipName === 'random') {
      const entries = await listObjects();
      const index = Math.floor(entries.length * Math.random());
      const entry = entries[index];
      await message.channel.send(`Playing ${entry.key.replace('.opus', '')}`);
      filename = entry.key;
    } else {
      filename = `${snipName}.opus`;
    }
    const stream = await getReadStream(filename);
    console.log(new Date(), `Got stream for ${filename}`);
    connection.play(stream);
    console.log(new Date(), `Playing ${filename}`);
  }

  if (killMatch) {
    await message.channel.send('Goodbye cruel world!');
    process.exit(1);
  }
});

client.on('ready', () => {
  console.log('Ready');
});

process.on('SIGINT', async () => {
  await client.destroy();
  process.exit(0);
});

client.login(config.discord.clientToken);
