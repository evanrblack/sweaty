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

export const killCommand = new SlashCommandBuilder()
  .setName('kill')
  .setDescription('Kill Captain.');

export async function register() {
  const { token, appID } = config.discord;
  const rest = new REST();
  rest.setToken(token);
  const body = [snipCommand.toJSON(), playCommand.toJSON(), killCommand.toJSON()];
  await rest.put(Routes.applicationCommands(appID), { body });
}
