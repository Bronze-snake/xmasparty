import { currentGuest, isAdmin } from "@/lib/auth";
import { listPhotos } from "@/lib/data";

// Same-origin proxy so the browser can turn a photo into a File for the share sheet / download.
export async function GET(req: Request) {
  const [g, admin] = await Promise.all([currentGuest(), isAdmin()]);
  if (!g && !admin) return new Response("unauthorised", { status: 401 });
  const id = new URL(req.url).searchParams.get("id") || "";
  const p = (await listPhotos(5000)).find((x) => x.id === id);
  if (!p) return new Response("not found", { status: 404 });
  const up = await fetch(p.url);
  if (!up.ok) return new Response("upstream", { status: 502 });
  return new Response(up.body, {
    headers: {
      "content-type": up.headers.get("content-type") || "image/jpeg",
      "content-disposition": `attachment; filename="bronze-snake-party-${id}.jpg"`,
      "cache-control": "private, max-age=3600",
    },
  });
}
