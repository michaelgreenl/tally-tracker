import express from 'express';
import cors from 'cors';
import { expressCorsOpts } from './cors.config.js';
import cookieParser from 'cookie-parser';

// The apps send only JSON. Without a form parser, an HTML form on another site cannot send a body that a route accepts.
const expressConfig = [cors(expressCorsOpts), express.json(), cookieParser()];

export default expressConfig;
