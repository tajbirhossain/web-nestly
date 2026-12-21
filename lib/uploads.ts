import path from "node:path";

// Server-only. Where admin photos live. In production this must be a folder outside the
// app, because every deploy replaces the app's files.
export function uploadDir(): string | null {
  if (process.env.UPLOAD_DIR) return process.env.UPLOAD_DIR;
  return process.env.NODE_ENV === "production" ? null : path.join(/* turbopackIgnore: true */ process.cwd(), "uploads");
}

export const CONTENT_TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

export function imageType(b: Buffer): keyof typeof CONTENT_TYPES | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}
