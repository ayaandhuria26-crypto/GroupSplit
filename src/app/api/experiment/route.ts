import type { NextRequest } from "next/server";
import { answerRunner } from "@/middle/experiment/access";
import { experimentStatus } from "@/middle/experiment/projects";

export async function GET(request: NextRequest) {
  return answerRunner(request, experimentStatus);
}
