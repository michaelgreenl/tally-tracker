import config from './config/index.js';
import express from 'express';

const app = express();

// Render sends each request through one proxy. The rate limits read the client IP that this proxy adds.
app.set('trust proxy', 1);
app.use(config);

export default app;
