import type { UploadRefusal } from "@/middle/storage/limits";

export const TITLE_MAX = 120;
export const ABOUT_MAX = 500;

export const NO_FILE = "Choose a file first.";
export const NO_ABOUT = "Say what you did, so your group and your teacher know what they’re looking at.";
export const TOO_LONG = `Keep the name under ${TITLE_MAX} characters and the description under ${ABOUT_MAX}.`;
export const FULL = "Your space for uploads is full. Delete something you uploaded before, then try again.";
export const HAS_PLACE =
  "That photo also says where it was taken, and this browser couldn’t take that out. Upload a screenshot of it instead.";
export const DEMO = "This is a demo, so nothing can be uploaded here.";

export const REFUSALS: Record<UploadRefusal, string> = {
  empty: "That file is empty. Choose another one.",
  too_large: "That file is over 4 MB. Take a photo of it, or save a smaller version.",
  unsupported_type: "That kind of file doesn’t work here. Use a photo, a PDF, or a Word or PowerPoint file.",
};
