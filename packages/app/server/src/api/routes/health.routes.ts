import express from 'express';
import { appInfo, checkHealth } from '../controllers/health.controller.js';

const healthRoutes = express.Router();

healthRoutes.get('/', checkHealth);
healthRoutes.get('/app', appInfo);

export default healthRoutes;
