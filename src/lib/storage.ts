import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { onVercel, storageDriver } from "./env";
import { AppError } from "./errors";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB

/** Directory for locally stored uploads (persist and back it up when self-hosting). */
export function localUploadDir(): string {
  return path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads"));
}

export const UPLOAD_CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export interface StoredFile {
  url: string;
}

function validate(file: File) {
  if (!ALLOWED_TYPES[file.type]) throw new AppError("Only JPG, PNG, WEBP or GIF images are allowed");
  if (file.size > MAX_UPLOAD_BYTES) throw new AppError("Images must be 4MB or smaller");
}

async function saveLocal(file: File, folder: string): Promise<StoredFile> {
  if (onVercel()) {
    // Serverless functions have a read-only filesystem: uploads would be lost.
    throw new AppError("Image storage is not configured. Connect a Vercel Blob store (or Cloudinary) to this project.");
  }
  const ext = ALLOWED_TYPES[file.type];
  const dir = path.join(localUploadDir(), folder);
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  // Served by src/app/media/[...path]/route.ts (files added to public/ after a
  // production build are not served by Next.js, so uploads live outside it).
  return { url: `/media/${folder}/${name}` };
}

async function saveCloudinary(file: File, folder: string): Promise<StoredFile> {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !key || !secret) throw new AppError("Cloudinary is not configured");

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const fullFolder = `agatesedge/${folder}`;
  // Signature = sha1 of alphabetically sorted params + api secret
  const signature = createHash("sha1")
    .update(`folder=${fullFolder}&timestamp=${timestamp}${secret}`)
    .digest("hex");

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", key);
  form.append("timestamp", timestamp);
  form.append("folder", fullFolder);
  form.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) throw new AppError("Image upload failed");
  const data = (await res.json()) as { secure_url: string };
  return { url: data.secure_url };
}

async function saveVercelBlob(file: File, folder: string): Promise<StoredFile> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new AppError("Vercel Blob is not configured (BLOB_READ_WRITE_TOKEN missing)");
  try {
    const blob = await put(`agatesedge/${folder}/${randomUUID()}.${ALLOWED_TYPES[file.type]}`, file, {
      access: "public",
      contentType: file.type,
      addRandomSuffix: false,
    });
    return { url: blob.url };
  } catch (error) {
    console.error("[storage] Vercel Blob upload failed", error);
    throw new AppError("Image upload failed. Please try again.");
  }
}

/** Stores an uploaded image and returns its public URL. */
export async function saveImage(file: File, folder: "products" | "stores"): Promise<StoredFile> {
  validate(file);
  switch (storageDriver()) {
    case "vercel-blob":
      return saveVercelBlob(file, folder);
    case "cloudinary":
      return saveCloudinary(file, folder);
    default:
      return saveLocal(file, folder);
  }
}

/** Extracts non-empty File entries from a multipart form field. */
export function filesFromForm(formData: FormData, field: string): File[] {
  return formData
    .getAll(field)
    .filter((v): v is File => typeof v === "object" && v !== null && "size" in v && (v as File).size > 0);
}
