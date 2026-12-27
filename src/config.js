import { env } from 'node:process';

export const config = {
  discord: {
    token: env.SWEATY_DISCORD_TOKEN,
    appID: env.SWEATY_DISCORD_APP_ID,
  },
  storageDir: env.SWEATY_SNIP_STORAGE_DIR ?? '/var/lib/sweaty',
};
