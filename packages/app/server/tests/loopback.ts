import { Server } from 'node:net';

// supertest opens each test server with listen(0), on all addresses, and sends its requests to
// 127.0.0.1. macOS can give such a server a port that another program uses on 127.0.0.1. That
// program then gets the requests of the test. A server on 127.0.0.1 only gets a port that is
// free there.
//
// supertest reads the port immediately. listen(0, '127.0.0.1') gets its port one tick later, so
// this calls _listen2, the function of Node that listen(0) calls. It opens the server immediately.
type TestServer = Server & { _listen2(address: string, port: number, addressType: 4): void };

const listen = Server.prototype.listen;

Server.prototype.listen = function (this: TestServer, ...args: unknown[]) {
    if (args.length !== 1 || args[0] !== 0) return listen.apply(this, args as [unknown]);
    this._listen2('127.0.0.1', 0, 4);
    return this;
} as typeof listen;
