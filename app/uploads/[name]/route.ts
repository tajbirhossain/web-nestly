import { readFile } from "node:fs/promises";
import path from "node:path";
import { CONTENT_TYPES, uploadDir } from "@/lib/uploads";

// Serves photos uploaded from the admin. Only generated file names are accepted.
const NAME = /^[a-f0-9-]{8,64}\.(jpg|png|webp)$/;

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const type = NAME.exec(name)?.[1] as keyof typeof CONTENT_TYPES | undefined;
  const dir = uploadDir();
  if (!type || !dir) return new Response("Not found", { status: 404 });
  try {
    const bytes = await readFile(path.join(/* turbopackIgnore: true */ dir, name));
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": CONTENT_TYPES[type], "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
