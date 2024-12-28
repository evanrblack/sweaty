import {
  createAudioPlayer,
  createAudioResource,
  getVoiceConnection,
  getVoiceConnections,
  joinVoiceChannel,
  VoiceConnectionStatus,
  NoSubscriberBehavior,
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
    this.#audioPlayer = createAudioPlayer({
      behaviors: {
        noSubscriber: NoSubscriberBehavior.Stop,
      },
    });
  }

  async start() {
    await this.#client.login(this.#token);
  }

  async stop() {
    await this.#client.destroy();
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
        case 'restart':
          await this.#handleRestart(interaction);
          break;
        default:
          throw new Error(`Unsupported command: ${interaction.commandName}`);
      }
    } catch (error) {
      await interaction.reply({ content: error.message });
    }
  }

  /**
   * @todo Connection state handling, disconnects, etc.
   */
  async #handlePlay(interaction) {
    this.#audioPlayer.stop();
    const voice = interaction.member.voice;
    let connection = getVoiceConnections().get(voice.guild.id);
    if (!connection) {
      const connection = joinVoiceChannel({
        channelId: voice.channelId,
        guildId: voice.guild.id,
        adapterCreator: voice.guild.voiceAdapterCreator,
        selfMute: false,
      });
      connection.subscribe(this.#audioPlayer);
    }

    let name = interaction.options.getString('name');

    if (name.includes('*')) {
      const query = name.split('*')[0];
      const names = this.#snipStorage.listNames(query);
      const index = Math.floor(names.length * Math.random());
      name = names[index];
    }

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

  async #handleRestart(interaction) {
    await interaction.reply({ content: `Goodbye, cruel world!` });
    process.exit(1);
  }
}
