const util = require('util');
const Discord = require('discord.js');

const config = require('./config');
const { snip } = require('./snipper');

const snipRegExp = /^!snip (.+) (.+) (.+) (.+)$/;
const playRegExp = /^!play ([a-z-]+)$/;

const client = new Discord.Client();
client.on('message', async (message) => {
  if (!message.guild) return;
  if (!message.member.voiceChannel) return;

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
    message.member.voiceChannel.join().then(connection => {
      const dispatcher = connection.playFile(`./audio/${playMatch[1]}.opus`);
      // dispatcher.on('start', () => console.log('start'));
      // dispatcher.on('end', () => console.log('end'));
      dispatcher.on('error', e => console.log(e));
    });
  }
});

client.on('ready', () => {
  console.log('Ready');
});

client.login(config.discord.clientToken);
