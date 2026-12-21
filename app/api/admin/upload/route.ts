import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { imageType, uploadDir } from "@/lib/uploads";

// Image upload for the admin. Requires an admin session. Photos are saved on the server's
// own disk (UPLOAD_DIR) and served back by app/uploads/[name].
// The browser resizes photos before sending, so files stay small.
const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const dir = uploadDir();
  if (!dir) return NextResponse.json({ error: "Image storage isn't set up yet: set UPLOAD_DIR on the server." }, { status: 503 });
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file received" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Image is larger than 4 MB" }, { status: 413 });
  const bytes = Buffer.from(await file.arrayBuffer());
  // Decided from the file's own bytes, not the type the browser claims.
  const type = imageType(bytes);
  if (!type) return NextResponse.json({ error: "Use a JPG, PNG or WebP image" }, { status: 415 });

  try {
    const name = `${randomUUID()}.${type}`;
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(/* turbopackIgnore: true */ dir, name), bytes, { flag: "wx" });
    return NextResponse.json({ url: `/uploads/${name}` });
  } catch (e) {
    console.error("[upload]", e);
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
}
