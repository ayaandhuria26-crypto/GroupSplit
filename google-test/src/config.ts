export type GoogleConfig = {
  clientId: string;
  clientSecret: string;
  apiKey: string;
  projectNumber: string;
  redirectUri: string;
};

export type AppConfig = {
  port: number;
  google: GoogleConfig;
};

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

const PORT = 3000;

const REQUIRED_VARS = [
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_API_KEY",
  "GOOGLE_PROJECT_NUMBER",
] as const;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const missing = REQUIRED_VARS.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    throw new ConfigError(
      `Missing in .env.local: ${missing.join(", ")}.\n` +
        "Fill them in, save the file, and run npm start again.",
    );
  }

  return {
    port: PORT,
    google: {
      clientId: env.GOOGLE_CLIENT_ID!.trim(),
      clientSecret: env.GOOGLE_CLIENT_SECRET!.trim(),
      apiKey: env.GOOGLE_API_KEY!.trim(),
      projectNumber: env.GOOGLE_PROJECT_NUMBER!.trim(),
      redirectUri: env.GOOGLE_REDIRECT_URI?.trim() || `http://localhost:${PORT}/callback`,
    },
  };
}
