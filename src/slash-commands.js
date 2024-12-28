import { REST, Routes } from 'discord.js';
import { SlashCommandBuilder } from '@discordjs/builders';

import { config } from './config.js';

export const snipCommand = new SlashCommandBuilder()
  .setName('snip')
  .setDescription('Creates a snip.')
  .addStringOption((option) =>
    option
      .setName('url')
      .setDescription('The URL of the YouTube video.')
      .setRequired(true)
  )
  .addStringOption((option) =>
    option
      .setName('start')
      .setDescription('The start time as seconds or a timestamp.')
      .setRequired(true)
  )
  .addStringOption((option) =>
    option
      .setName('end')
      .setDescription('The end time as seconds or a timestamp.')
      .setRequired(true)
  )
  .addStringOption((option) =>
    option
      .setName('name')
      .setDescription('The name to give the snip.')
      .setRequired(true)
  );

export const playCommand = new SlashCommandBuilder()
  .setName('play')
  .setDescription('Play a snip.')
  .addStringOption((option) =>
    option
      .setName('name')
      .setDescription('The name of the snip.')
      .setRequired(true)
  );

export const restartCommand = new SlashCommandBuilder()
  .setName('restart')
  .setDescription('Restart Captain.');

export async function register() {
  const { token, appID } = config.discord;
  const rest = new REST();
  rest.setToken(token);
  const body = [
    snipCommand.toJSON(),
    playCommand.toJSON(),
    restartCommand.toJSON(),
  ];
  await rest.put(Routes.applicationCommands(appID), { body });
}
