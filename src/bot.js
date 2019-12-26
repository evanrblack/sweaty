const util = require('util');
const Discord = require('discord.js');

const config = require('./config');
const { createSnip, deleteSnip } = require('./snipper');
const { getReadStream, listObjects } = require('./s3');

const snipRegExp = /^!snip (.+) (.+) (.+) (.+)$/;
const deleteRegExp = /^!delete ([a-z0-9-]+)$/;
const playRegExp = /^!play ([a-z0-9-]+)$/;

const client = new Discord.Client();
client.on('message', async (message) => {
  const snipMatch = message.content.match(snipRegExp);
  const deleteMatch = message.content.match(deleteRegExp);
  const playMatch = message.content.match(playRegExp);

  if (snipMatch) {
    const [_, url, from, to, name] = snipMatch;
    try {
      message.channel.send(`Attempting to snip ${name}...`);
      await createSnip(url, from, to, name);
      message.channel.send(`Finished snipping ${name}!`);
    } catch (e) {
      message.channel.send(`ERROR: ${e.message}`);
    }
  }

  if (deleteMatch) {
    if (!message.guild) return;
    if (message.guild.ownerID !== message.author.id) return;

    const name = deleteMatch[1];
    try {
      await deleteSnip(name);
      message.channel.send(`Deleted ${name}!`);
    } catch (e) {
      message.channel.send(`ERROR: ${e.message}`);
    }
  }

  if (playMatch) {
    if (!message.guild) return;
    if (!message.member.voiceChannel) return;

    const connection = await message.member.voiceChannel.join();
    const snipName = playMatch[1];
    let filename;
    if (snipName === 'random') {
      const entries = await listObjects();
      const index = Math.floor(entries.length * Math.random());
      const entry = entries[index];
      message.channel.send(`Playing ${entry.key.replace('.opus', '')}`);
      filename = entry.key;
    } else {
      filename = `${snipName}.opus`;
    }
    const stream = await getReadStream(filename);
    console.log(new Date(), `Got stream for ${filename}`);
    const dispatcher = connection.playStream(stream, { seek: 0, volume: 1 });
    // fix for delayed audio
    // dispatcher.on('start', () => connection.player.streamingData.pausedTime = 0);
    dispatcher.on('start', () => console.log(new Date(), `Starting ${snipName}`));
    dispatcher.on('end', async () => {
      console.log(new Date(), `Ending ${snipName}`);
      await connection.disconnect();
    });
    dispatcher.on('error', e => console.log(e));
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
