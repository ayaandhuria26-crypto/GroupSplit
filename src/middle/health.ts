export type Health = {
  status: "ok";
  time: string;
};

// Pinged daily by the GitHub Actions keep-alive. Will also touch the database
// once Supabase is connected, so the free project doesn't pause.
export function getHealth(): Health {
  return { status: "ok", time: new Date().toISOString() };
}
