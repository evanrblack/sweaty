import { env } from 'node:process';

export const config = {
  discord: {
    token: env.DISCORD_TOKEN,
    appID: env.DISCORD_APP_ID,
  },
};
