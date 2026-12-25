import type { Upload } from "@/backend/uploads/queries";
import { isPicture } from "@/middle/storage/limits";

export type UploadView = {
  id: string;
  title: string;
  about: string;
  name: string;
  // Their place in the group, which gives them their colour. -1 for someone who left.
  index: number;
  isViewer: boolean;
  createdAt: string;
  // Opens the file, and shows it when it is a picture.
  href: string;
  isPicture: boolean;
};

// base is the address the files are under, like /projects/1234/files/uploads.
export function uploadViews(
  uploads: readonly Upload[],
  members: readonly { userId: string; name: string }[],
  viewerId: string | null,
  base: string,
): UploadView[] {
  return uploads.map((upload) => {
    const index = members.findIndex(({ userId }) => userId === upload.userId);
    return {
      id: upload.id,
      title: upload.title,
      about: upload.about,
      name: members[index]?.name ?? "Former member",
      index,
      isViewer: upload.userId === viewerId,
      createdAt: upload.createdAt,
      href: `${base}/${upload.id}`,
      isPicture: isPicture(upload.mimeType),
    };
  });
}
