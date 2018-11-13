const Koa = require('koa');
const app = new Koa();

const { listObjects } = require('./s3');

async function generateListItem(entry) {
  return `
    <li>
      <strong>${entry.key}</strong>
      <audio controls>
        <source src="${entry.url}" type="audio/ogg">
      </audio>
    </li>
  `;
}

app.use(async (ctx) => {
  const snips = await listObjects();
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Sweaty</title>
      </head>
      <body>
        ${snips.map(generateListItem).join('\n')}
      </body>
    </html>
  `;
});

app.listen(8080);
