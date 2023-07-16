import Koa from 'koa';

export class Web {
  #controller;
  #server;

  constructor() {
    this.#controller = new AbortController();
    this.#server = new Koa();

    this.#server.use(async (ctx) => {
      ctx.body = 'Hello world';
    });
  }

  start() {
    this.#server.listen({
      port: 8080,
      signal: this.#controller.signal,
    });
  }

  stop() {
    this.#controller.abort();
  }
}
