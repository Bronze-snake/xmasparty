import { redirect } from "next/navigation";
import { currentGuest } from "@/lib/auth";
import { getConfig } from "@/lib/data";
import { Back, Footer, Topbar } from "@/components/chrome";
import { Gallery } from "@/components/gallery";

export const dynamic = "force-dynamic";

export default async function PhotosPage() {
  const g = await currentGuest();
  if (!g) redirect("/join?next=/photos");
  const cfg = await getConfig();
  const open = cfg.flags.photos;
  return (
    <main className="shell">
      <Topbar cfg={cfg} right={<Back />} />
      <section className="section" style={{ borderBottom: 0, paddingBottom: 12 }}>
        <h1 className="display" style={{ fontSize: 24 }}>Add your photos</h1>
        <p className="muted small" style={{ margin: 0 }}>
          {open
            ? "We have 3 screenless digital cameras around the room. Grab one, take some shots and pass it on. They'll be uploaded here through the night, along with anything you add from your phone. Smile, or be prepared for everyone to see the regrettable ones."
            : "The gallery opens on the night. We have 3 screenless digital cameras around the room; their shots land here too."}
        </p>
        {cfg.dropboxUrl && cfg.stage === "after" && (
          <a href={cfg.dropboxUrl} target="_blank" rel="noreferrer" className="small" style={{ fontWeight: 600 }}>Full camera roll on Dropbox →</a>
        )}
      </section>
      <Gallery canUpload={open} />
      <div style={{ height: 24 }} />
      <Footer cfg={cfg} />
    </main>
  );
}
