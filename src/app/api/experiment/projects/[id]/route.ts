import type { NextRequest } from "next/server";
import { answerRunner } from "@/middle/experiment/access";
import { changeProject, exportProject } from "@/middle/experiment/projects";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return answerRunner(request, (accounts) => exportProject(accounts, id));
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const { id } = await params;
  return answerRunner(request, async (accounts) => changeProject(accounts, id, await request.json()));
}
