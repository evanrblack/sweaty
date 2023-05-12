import { env } from 'node:process';

export const config = {
  discord: {
    clientToken: env.DISCORD_CLIENT_TOKEN,
  },
};
