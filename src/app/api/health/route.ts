import { getHealth } from "@/middle/health";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(getHealth());
}
