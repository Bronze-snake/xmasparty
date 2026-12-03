import { get } from "@vercel/blob";
import { currentGuest, isAdmin } from "@/lib/auth";
import { listPhotos } from "@/lib/data";
import { blobToken } from "@/lib/blob-token";

// Serves a photo from the private Blob store to logged-in guests.
// ?id=<photoId>            -> inline (for <img>)
// ?id=<photoId>&dl=1       -> attachment (for save/share)
export async function GET(req: Request) {
  const [g, admin] = await Promise.all([currentGuest(), isAdmin()]);
  if (!g && !admin) return new Response("unauthorised", { status: 401 });
  const u = new URL(req.url);
  const id = u.searchParams.get("id") || "";
  const dl = u.searchParams.get("dl") === "1";
  const p = (await listPhotos(5000)).find((x) => x.id === id);
  if (!p) return new Response("not found", { status: 404 });
  const r = await get(p.url, { access: "private", token: blobToken() }).catch(() => null);
  if (!r || r.statusCode !== 200) return new Response("upstream", { status: 502 });
  return new Response(r.stream, {
    headers: {
      "content-type": r.blob.contentType || "image/jpeg",
      "content-disposition": dl ? `attachment; filename="bronze-snake-party-${id}.jpg"` : "inline",
      "cache-control": "private, max-age=86400, immutable",
    },
  });
}
