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
    // The Render log of a deploy shows the first line when the signal reaches node. The second line shows how the
    // server stopped: after every connection closed, or at the timer. With no second line, something else stopped it.
    console.log('SIGTERM received. The server stops after the open requests finish.');
    let stopping = false;
    const stop = async (line: string) => {
        if (stopping) return;
        stopping = true;
        await flushSentry();
        console.log(line);
        process.exit(0);
    };
    setTimeout(() => void stop('Server stopped by the timer.'), 25_000).unref();
    io.close(() => void stop('Server stopped.'));
});
