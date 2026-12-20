import { ConfigError, loadConfig } from "./config.ts";
import { startServer } from "./middle/server.ts";

try {
  startServer(loadConfig());
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
