const Koa = require('koa');
const app = new Koa();

const { listObjects } = require('./s3');

function generateRow(entry) {
  return `
    <tr>
      <td>
        <a href="${entry.url}">
          ${entry.key.replace('.opus', '')}
        </a>
      </td>
      <td>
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
        <script>
          document.addEventListener('click', event => {
            const t = event.target;
            if (t.tagName === 'A' && t.href) {
              event.preventDefault();
              const audio = document.createElement('audio');
              audio.controls = true;
              audio.src = t.href;
              t.parentNode.nextElementSibling.appendChild(audio);
              audio.play();
              t.href = '';
            }
            event.preventDefault();
          });
        </script>
      </body>
    </html>
  `;
});

app.listen(8080);
