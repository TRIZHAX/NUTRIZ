import { createApp } from '../server/src/app.js';

// Vercel invokes this Express application for /api/* requests.
const app = createApp();
export default app;
