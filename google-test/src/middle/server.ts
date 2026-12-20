import { createServer } from "node:http";
import type { AppConfig } from "../config.ts";
import { GoogleApiError } from "../backend/googleClient.ts";
import { errorPage, type Reply } from "./http.ts";
import { createRoutes } from "./routes.ts";

export function startServer(config: AppConfig) {
  const routes = createRoutes(config);

  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", `http://localhost:${config.port}`);
    const handler = routes.get(url.pathname);

    let reply: Reply;
    try {
      reply = handler ? await handler(url) : errorPage(404, "Page not found", "That page doesn't exist.");
    } catch (error) {
      console.error(error);
      const message = error instanceof GoogleApiError ? error.summary : String(error);
      reply = errorPage(500, "Something went wrong", message);
    }

    response.writeHead(reply.status, reply.headers);
    response.end(reply.body);
  });

  server.listen(config.port, "localhost", () => {
    console.log(`Google test running: open http://localhost:${config.port} in your browser`);
  });

  return server;
}
