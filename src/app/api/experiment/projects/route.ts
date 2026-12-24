import type { NextRequest } from "next/server";
import { answerRunner } from "@/middle/experiment/access";
import { makeProject } from "@/middle/experiment/projects";

export async function POST(request: NextRequest) {
  return answerRunner(request, async (accounts) => makeProject(accounts, await request.json()));
}
