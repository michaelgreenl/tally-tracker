import config from './config/index.js';
import express from 'express';

const app = express();

// A request comes through Cloudflare and then Render's proxy. Each one adds the address that sent it the request,
// so the client is the second address from the end. With a count of 1, the rate limits counted Cloudflare
// addresses. docs/security-review.md has the check for this count.
app.set('trust proxy', 2);
app.use(config);

export default app;
