import { pipeline } from 'node:stream/promises';
import {
  AudioPlayerStatus,
  createAudioPlayer,
  createAudioResource,
  entersState,
  joinVoiceChannel,
  NoSubscriberBehavior,
  StreamType,
  VoiceConnectionStatus,
} from '@discordjs/voice';
import { Client, Events, GatewayIntentBits } from 'discord.js';

const IDLE_DISCONNECT_MS = 5 * 60 * 1000;

export class Bot {
  #token;
  #snipper;
  #snipStorage;
  #client;
  #audioPlayer;
  #idleDisconnectListener;
  #idleDisconnectTimer;

  constructor({ token, snipper, snipStorage }) {
    this.#token = token;
    this.#snipper = snipper;
    this.#snipStorage = snipStorage;
    this.#client = new Client({
      intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
    });
    this.#client.on(
      Events.InteractionCreate,
      this.#handleInteraction.bind(this),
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
        case 'snip':
          await this.#handleSnip(interaction);
          break;
        case 'restart':
          await this.#handleRestart(interaction);
          break;
        default:
          throw new Error(`Unsupported command: ${interaction.commandName}`);
      }
    } catch (error) {
      const payload = { content: error.message };
      if (interaction.deferred) {
        await interaction.editReply(payload);
      } else if (interaction.replied) {
        await interaction.followUp(payload);
      } else {
        await interaction.reply(payload);
      }
    }
  }

  /**
   * @todo Connection state handling, disconnects, etc.
   */
  async #handlePlay(interaction) {
    const voice = interaction.member?.voice;
    if (!voice?.channelId) {
      throw new Error('You must be in a voice channel to play a snip.');
    }

    await interaction.deferReply();
    let name = interaction.options.getString('name');

    if (name.includes('*')) {
      const query = name.split('*')[0];
      const names = this.#snipStorage.listNames(query);
      if (names.length === 0) {
        throw new Error(`No snips match: ${query}`);
      }
      const index = Math.floor(names.length * Math.random());
      name = names[index];
    }

    const resource = createAudioResource(
      this.#snipStorage.createReadStream(name),
      { inputType: StreamType.OggOpus },
    );

    this.#clearIdleDisconnect();
    this.#audioPlayer.stop();
    const connection = joinVoiceChannel({
      channelId: voice.channelId,
      guildId: voice.guild.id,
      adapterCreator: voice.guild.voiceAdapterCreator,
      selfMute: false,
    });
    connection.subscribe(this.#audioPlayer);
    await entersState(connection, VoiceConnectionStatus.Ready, 15_000);

    const onIdle = () => {
      if (this.#idleDisconnectListener === onIdle) {
        this.#idleDisconnectListener = null;
      }
      this.#idleDisconnectTimer = setTimeout(() => {
        this.#idleDisconnectTimer = null;
        connection.destroy();
      }, IDLE_DISCONNECT_MS);
    };
    this.#idleDisconnectListener = onIdle;
    this.#audioPlayer.once(AudioPlayerStatus.Idle, onIdle);

    this.#audioPlayer.play(resource);
    await interaction.editReply({ content: `Playing ${name}` });
  }

  #clearIdleDisconnect() {
    if (this.#idleDisconnectListener) {
      this.#audioPlayer.off(
        AudioPlayerStatus.Idle,
        this.#idleDisconnectListener,
      );
      this.#idleDisconnectListener = null;
    }
    if (this.#idleDisconnectTimer) {
      clearTimeout(this.#idleDisconnectTimer);
      this.#idleDisconnectTimer = null;
    }
  }

  async #handleSnip(interaction) {
    const url = interaction.options.getString('url', true);
    const start = interaction.options.getString('start', true);
    const end = interaction.options.getString('end', true);
    const name = interaction.options.getString('name', true);

    if (this.#snipStorage.listNames().includes(name)) {
      throw new Error(`Snip named ${name} already exists`);
    }

    await interaction.deferReply();
    const { stream, metadata, cleanup } = await this.#snipper.createSnip(
      url,
      start,
      end,
    );
    try {
      await pipeline(
        stream,
        this.#snipStorage.createWriteStream(name, {
          createdBy: {
            id: interaction.user.id,
            username: interaction.user.username,
          },
          createdAt: new Date(),
          sourceUrl: metadata.sourceUrl,
          startSeconds: metadata.startSeconds,
          endSeconds: metadata.endSeconds,
          guildId: interaction.guildId,
          channelId: interaction.channelId,
        }),
      );
    } finally {
      await cleanup();
    }

    await interaction.editReply({ content: `Finished snipping ${name}!` });
  }

  async #handleRestart(interaction) {
    await interaction.reply({ content: `Goodbye, cruel world!` });
    process.exit(1);
  }
}
