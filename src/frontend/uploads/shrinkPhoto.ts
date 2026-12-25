const LONGEST_SIDE = 1600;
const SMALL_ENOUGH = 400 * 1024;

// A phone's photo can be 10 MB. This makes a copy of about 300 KB, which is
// still sharp on a big screen. It also leaves out where the photo was taken.
export async function shrinkPhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;

  const picture = await createImageBitmap(file).catch(() => null);
  // A kind of picture this browser can't open. The server says what is wrong with it.
  if (!picture) return file;

  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
  if (scale === 1 && file.size <= SMALL_ENOUGH && file.type !== "image/jpeg") return file;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d");
  if (!context) return file;
  // A see-through picture would turn black.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  return blob ? new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
}
