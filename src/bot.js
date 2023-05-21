import {
  createAudioPlayer,
  createAudioResource,
  entersState,
  getVoiceConnection,
  joinVoiceChannel,
  VoiceConnectionStatus,
} from '@discordjs/voice';
import { Client, Events, GatewayIntentBits } from 'discord.js';

export class Bot {
  #token;
  #snipper;
  #snipStorage;
  #client;
  #audioPlayer;

  constructor({ token, snipper, snipStorage }) {
    this.#token = token;
    this.#snipper = snipper;
    this.#snipStorage = snipStorage;
    this.#client = new Client({
      intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
    });
    this.#client.on(
      Events.InteractionCreate,
      this.#handleInteraction.bind(this)
    );
    this.#audioPlayer = createAudioPlayer();
  }

  async start() {
    await this.#client.login(this.#token);
  }

  async #handleInteraction(interaction) {
    if (!interaction.isChatInputCommand()) {
      return;
    }

    try {
      switch (interaction.commandName) {
        case 'play':
          await this.#handlePlay(interaction);
          break;
        // case 'snip':
        //   await this.#handleSnip(interaction);
        // break
        default:
          throw new Error(`Unsupported command: ${interaction.commandName}`);
      }
    } catch (error) {
      await interaction.reply({ content: error.message });
    }
  }

  async #handlePlay(interaction) {
    const voice = interaction.member.voice;
    let connection = getVoiceConnection(voice.guild.id);
    if (!connection) {
      connection = joinVoiceChannel({
        channelId: voice.channelId,
        guildId: voice.guild.id,
        adapterCreator: voice.guild.voiceAdapterCreator,
      });
      connection.subscribe(this.#audioPlayer);
    }
    const name = interaction.options.getString('name');
    const resource = createAudioResource(
      this.#snipStorage.createReadStream(name)
    );
    this.#audioPlayer.play(resource);
    await interaction.reply({ content: `Playing ${name}` });
  }

  async #handleSnip(interaction) {
    // reply first
    // followup after
  }
}
