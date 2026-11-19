/**
 * Browser-side image preparation for uploads. Hosting platforms such as Vercel
 * limit request bodies (~4.5 MB), so photos are resized and re-encoded as WebP
 * before they are sent with a form. Falls back to the original file on any error.
 */
export const MAX_FORM_UPLOAD_BYTES = 4 * 1024 * 1024;

export async function compressImage(
  file: File,
  { maxDimension = 1600, quality = 0.82 }: { maxDimension?: number; quality?: number } = {},
): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.webp`, { type: "image/webp", lastModified: Date.now() });
  } catch {
    return file;
  }
}

/** Compresses the files picked in an <input type="file"> and puts them back into the input. */
export async function compressInputFiles(input: HTMLInputElement, limit = Infinity): Promise<File[]> {
  const picked = Array.from(input.files ?? []).slice(0, limit);
  const files = await Promise.all(picked.map((f) => compressImage(f)));
  const transfer = new DataTransfer();
  files.forEach((f) => transfer.items.add(f));
  input.files = transfer.files;
  return files;
}
