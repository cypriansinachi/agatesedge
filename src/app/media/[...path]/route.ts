/**
 * Serves images saved by the local storage driver: GET /media/<folder>/<uuid>.<ext>
 * Only used when STORAGE_DRIVER is local (development or self-hosting with a
 * persistent disk); Vercel deployments store images in Vercel Blob instead.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { localUploadDir, UPLOAD_CONTENT_TYPES } from "@/lib/storage";

const SAFE_NAME = /^[a-f0-9-]{36}\.(jpg|png|webp|gif)$/;
const FOLDERS = new Set(["products", "stores"]);

export async function GET(_request: Request, { params }: RouteContext<"/media/[...path]">) {
  const segments = (await params).path;
  if (segments.length !== 2 || !FOLDERS.has(segments[0]) || !SAFE_NAME.test(segments[1])) {
    return new Response("Not found", { status: 404 });
  }
  const [folder, name] = segments;
  try {
    const data = await readFile(path.join(localUploadDir(), folder, name));
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": UPLOAD_CONTENT_TYPES[name.split(".").pop()!],
        // File names are random UUIDs and never reused, so they can be cached forever.
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
