import { isUuid } from "@/middle/projects/validation";

// The files of a demo don't exist at Google, and their ids say so. An id from
// Google could start with "demo-" by chance, so the uuid after it counts too.
const START = "demo-";

export function demoFileId(uuid: string): string {
  return START + uuid;
}

export function isDemoFileId(fileId: string): boolean {
  return fileId.startsWith(START) && isUuid(fileId.slice(START.length));
}
