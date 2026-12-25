import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3001;
const host = process.env.HOST || '127.0.0.1';
createApp().listen(port, host, (err?: Error) => {
  if (err) { console.error(`Could not start on port ${port}: ${err.message}`); process.exit(1); }
  console.log(`NUTRIX AI server running at http://localhost:${port}`);
});
