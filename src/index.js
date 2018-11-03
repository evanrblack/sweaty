const util = require('util');
const Discord = require('discord.js');

const config = require('./config');
const { snip } = require('./snipper');
const { getReadStream } = require('./s3');

const snipRegExp = /^!snip (.+) (.+) (.+) (.+)$/;
const playRegExp = /^!play ([a-z0-9-]+)$/;

const client = new Discord.Client();
client.on('message', async (message) => {
  const snipMatch = message.content.match(snipRegExp);
  const playMatch = message.content.match(playRegExp);

  if (snipMatch) {
    const [_, url, from, to, name] = snipMatch;
    try {
      message.channel.send(`Attempting to snip ${name}...`);
      await snip(url, from, to, name);
      message.channel.send(`Finished snipping ${name}!`);
    } catch (e) {
      message.channel.send(`ERROR: ${e.message}`);
    }
  }

  if (playMatch) {
    if (!message.guild) return;
    if (!message.member.voiceChannel) return;

    const connection = await message.member.voiceChannel.join();
    const stream = await getReadStream(`${playMatch[1]}.opus`);
    const dispatcher = connection.playStream(stream);
    // fix for delayed audio
    dispatcher.on('start', () => connection.player.streamingData.pausedTime = 0);
    // dispatcher.on('end', () => console.log('done'));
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
