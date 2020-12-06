const Koa = require('koa');
const app = new Koa();

const { listObjects } = require('./s3');

function generateRow(entry) {
  return `
    <tr>
      <td>${entry.key.replace('.opus', '')}</td>
      <td>
        <audio controls preload="none">
          <source src="${entry.url}" type="audio/ogg">
        </audio>
      </td>
    </tr>
  `;
}

app.use(async (ctx) => {
  const snips = await listObjects();
  ctx.body = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Sweaty</title>
      </head>
      <body>
        <h1>Snips</h1>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Audio</th>
            </tr>
          </thead>
          <tbody>
            ${snips.map(generateRow).join('\n')}
          </tbody>
        </table>
      </body>
    </html>
  `;
});

app.listen(8080);
