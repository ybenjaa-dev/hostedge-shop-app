import { userCan } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { getEnv } from "@/lib/env";
import { newId } from "@/lib/id";
import { VIDEO_MAX } from "@/features/lab/constants";
import { sniffVideo } from "@/features/lab/video";

const no = (error: string, status: number) => Response.json({ ok: false, error }, { status });

/** Product Lab video upload: the raw file as the request body (MP4, MOV or WebM, 25 MB max). */
export async function POST(req: Request) {
  const user = await userCan("lab.edit");
  if (!user) return no("Unauthorized", 401);
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(req.url).host) return no("Bad origin", 403);
  if (!(await rateLimit(`labvideo:${user.id}`, 20, 600)).ok) return no("Too many uploads", 429);
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > VIDEO_MAX) return no("Video too large (max 25 MB).", 413);
  const buf = new Uint8Array(await req.arrayBuffer());
  if (!buf.length) return no("Empty file.", 400);
  if (buf.length > VIDEO_MAX) return no("Video too large (max 25 MB).", 413);
  const kind = sniffVideo(buf);
  if (!kind) return no("Unsupported video. Use MP4, MOV or WebM.", 400);
  const key = `uploads/lab-${newId(20)}.${kind.ext}`;
  await getEnv().FILES.put(key, buf, { httpMetadata: { contentType: kind.type, cacheControl: "public, max-age=31536000, immutable" } });
  return Response.json({ ok: true, key });
}
