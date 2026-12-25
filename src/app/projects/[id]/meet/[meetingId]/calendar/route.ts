import { NextResponse } from "next/server";
import { loadCalendarFile } from "@/middle/meetings/load";

type Params = { params: Promise<{ id: string; meetingId: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id, meetingId } = await params;
  const file = await loadCalendarFile(id, meetingId);
  if (!file) return new NextResponse("There is no such meeting.", { status: 404 });

  return new NextResponse(file, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="meeting.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
