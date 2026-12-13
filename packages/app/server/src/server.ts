import dotenv from 'dotenv';
import { createServer } from 'http';
import { validateEnvironment } from './config/environment.js';
import { flushSentry, initSentry } from './monitoring/sentry.js';

// The file of the environment comes first, so its values win over the values in .env.
dotenv.config({ path: [`.env.${process.env.NODE_ENV || 'development'}`, '.env'], quiet: true });
validateEnvironment();
initSentry();

// Load modules that capture secrets or create database clients only after validation.
const [{ default: app }, { startCleanupJob }, { default: initializeIO }] = await Promise.all([
    import('./app.js'),
    import('./db/cron.js'),
    import('./socket/index.js'),
]);
const httpServer = createServer(app);
const io = initializeIO(httpServer);

app.set('io', io);

const PORT = process.env.PORT || 3000;

httpServer.listen(PORT, () => {
    console.log(`Server running on ${PORT}`);

    startCleanupJob();
});

// At a deploy, Render sends SIGTERM to the old server and stops it 30 seconds later. First, the open
// requests finish and Sentry sends the queued errors. The timer stops the server before Render does.
process.once('SIGTERM', () => {
    // The Render log of a deploy shows the first line when the signal reaches node, and the second line when the open
    // requests finished in time.
    console.log('SIGTERM received. The server stops after the open requests finish.');
    setTimeout(() => process.exit(0), 25_000).unref();
    io.close(async () => {
        await flushSentry();
        console.log('Server stopped.');
        process.exit(0);
    });
});
