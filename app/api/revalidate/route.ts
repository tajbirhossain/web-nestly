import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

// Called by the deploy workflow. The build machine has no database, so pages built there
// hold sample data until they are refreshed from the live one.
const digest = (v: string) => createHash("sha256").update(v).digest();

export async function POST(req: Request) {
  const secret = process.env.DEPLOY_SECRET ?? "";
  if (secret.length < 24 || !timingSafeEqual(digest(req.headers.get("x-deploy-secret") ?? ""), digest(secret))) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }
  for (const tag of ["listings", "reviews", "settings", "bookings", "posts"]) revalidateTag(tag, { expire: 0 });
  return NextResponse.json({ ok: true });
}
