import { SlashCommandBuilder } from '@discordjs/builders';

const snipCommand = new SlashCommandBuilder()
  .setName('snip')
  .setDescription('Creates a snip.')
  .addStringOption((option) =>
    option.setName('url').setDescription('The URL of the YouTube video.')
  )
  .addStringOption((option) =>
    option
      .setName('start')
      .setDescription('The start time as seconds or a timestamp.')
  )
  .addStringOption((option) =>
    option
      .setName('end')
      .setDescription('The end time as seconds or a timestamp.')
  )
  .addStringOption((option) =>
    option.setName('name').setDescription('The name to give the snip.')
  );

export class Bot {}
