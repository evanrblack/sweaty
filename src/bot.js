import {
  AudioPlayerStatus,
  createAudioPlayer,
  createAudioResource,
  entersState,
  joinVoiceChannel,
  VoiceConnectionStatus
} from '@discordjs/voice';
import { Client, GatewayIntentBits } from 'discord.js';
import process from 'process';

import CONFIG from './config.js';
import { getReadStream, listObjects } from './s3.js';
import { createSnip, renameSnip, deleteSnip } from './snipper.js';

const SNIP_REG_EXP = /^!snip (.+) (.+) (.+) (.+)$/;
const RENAME_REG_EXP = /^!rename (.+) (.+)$/;
const DELETE_REG_EXP = /^!delete ([a-z0-9-]+)$/;
const PLAY_REG_EXP = /^!play ([a-z0-9-]+) ?([a-z0-9-]+)?$/;
const KILL_REG_EXP = /^!kill/;

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.MessageContent,
  ],
});
const audioPlayer = new createAudioPlayer();

client.on('messageCreate', async (message) => {
  const snipMatch = message.content.match(SNIP_REG_EXP);
  const renameMatch = message.content.match(RENAME_REG_EXP);
  const deleteMatch = message.content.match(DELETE_REG_EXP);
  const playMatch = message.content.match(PLAY_REG_EXP);
  const killMatch = message.content.match(KILL_REG_EXP);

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
    const channel = message.member.voice.channel;
    if (!channel) return;

    if (Math.random() > 0.96) {
      await message.channel.send(`IN QUEUE: ${Math.floor(Math.random() * 10) * 1000} PLAYERS AHEAD OF YOU`);
      return;
    }

    const connection = await joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
    });
    connection.subscribe(audioPlayer);
    const snipName = playMatch[1];
    let filename;
    if (snipName === 'random') {
      let entries = await listObjects();
      if (playMatch[2]) {
        const filtered = entries.filter(entry => entry.key.includes(playMatch[2]));
        entries = filtered.length > 0 ? filtered : entries;
      }
      const index = Math.floor(entries.length * Math.random());
      const entry = entries[index];
      await message.channel.send(`Playing ${entry.key.replace('.opus', '')}`);
      filename = entry.key;
    } else {
      filename = `${snipName}.opus`;
    }

    try {
      const stream = await getReadStream(filename);
      console.log(new Date(), `Got stream for ${filename}`);
      const audioResource = createAudioResource(stream);
      audioPlayer.play(audioResource);
      await entersState(audioPlayer, AudioPlayerStatus.Playing, 5000);
      console.log(new Date(), `Playing ${filename}`);
    } catch (err) {
      console.error(err);
    }
  }

  if (killMatch) {
    await message.channel.send('Goodbye cruel world!');
    process.exit(1);
  }
});

client.on('ready', () => {
  console.log('Ready');
});

client.on('error', (error) => {
  console.error(error);
});

process.on('SIGINT', async () => {
  await client.destroy();
  process.exit(0);
});

client.login(CONFIG.discord.clientToken);
