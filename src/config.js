import process from 'process';

const CONFIG = {
  discord: {
    clientToken: process.env.DISCORD_CLIENT_TOKEN
  },
  aws: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION
  }
};

export default CONFIG;
