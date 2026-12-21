// Environment variables, read lazily so pages that don't need Supabase
// (like the landing page) still build and run without them.

export class MissingEnvError extends Error {
  constructor(name: string) {
    super(`Missing environment variable ${name}. Add it to .env.local (locally) or the Vercel project settings.`);
    this.name = "MissingEnvError";
  }
}

export function required(name: string, value: string | undefined): string {
  if (!value?.trim()) throw new MissingEnvError(name);
  return value.trim();
}

// Safe to expose to the browser: the publishable key only grants what RLS allows.
// NEXT_PUBLIC_ variables must be referenced literally so Next can inline them.
export function publicSupabaseEnv() {
  return {
    url: required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    publishableKey: required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  };
}
