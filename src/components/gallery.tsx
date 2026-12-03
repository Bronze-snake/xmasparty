"use client";

import { useEffect, useRef, useState } from "react";
import type { Photo } from "@/lib/types";

async function shrink(file: File, max = 1600, quality = 0.8): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/heic") return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size < 1.2 * 1024 * 1024) return file;
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b || file), "image/jpeg", quality));
}

export function Gallery({ canUpload, source = "guest" }: { canUpload: boolean; source?: "guest" | "camera" }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const [progress, setProgress] = useState<string>("");
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const open = openIdx === null ? null : photos[openIdx] || null;
  const touch = useRef<{ x: number; y: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function load() {
    const r = await fetch("/api/photos", { cache: "no-store" });
    if (!r.ok) return;
    const d = await r.json();
    setPhotos(d.photos);
    setMe(d.me);
    setAdmin(d.admin);
  }
  useEffect(() => {
    if (openIdx === null) return;
    for (const i of [openIdx + 1, openIdx - 1]) {
      const p = photos[i];
      if (p) new Image().src = `/api/photos/file?id=${encodeURIComponent(p.id)}`;
    }
  }, [openIdx, photos]);
  useEffect(() => {
    void load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const arr = Array.from(files);
    let n = 0;
    for (const f of arr) {
      n++;
      setProgress(`Uploading ${n} of ${arr.length}…`);
      try {
        const blob = await shrink(f);
        const fd = new FormData();
        fd.set("file", blob, "photo.jpg");
        fd.set("source", source);
        const r = await fetch("/api/photos/upload", { method: "POST", body: fd });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `HTTP ${r.status}`);
      } catch (e) {
        setProgress(`Couldn't upload ${f.name}: ${(e as Error).message}`);
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    setProgress("");
    if (input.current) input.current.value = "";
    await load();
  }

  const [saving, setSaving] = useState(false);
  async function save(p: Photo) {
    setSaving(true);
    try {
      const r = await fetch(`/api/photos/file?id=${encodeURIComponent(p.id)}&dl=1`);
      const blob = await r.blob();
      const file = new File([blob], `bronze-snake-party-${p.id}.jpg`, { type: blob.type || "image/jpeg" });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
        await nav.share({ files: [file] });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
    } catch {
      /* user cancelled the share sheet */
    } finally {
      setSaving(false);
    }
  }

  async function remove(p: Photo) {
    if (!confirm("Remove this photo?")) return;
    await fetch("/api/photos", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: p.id }) });
    setOpenIdx(null);
    await load();
  }

  return (
    <>
      {canUpload && (
        <div className="field" style={{ padding: "0 20px 16px" }}>
          <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
          <button className="btn" onClick={() => input.current?.click()} disabled={!!progress}>
            {progress || (source === "camera" ? "Upload from SD card" : "Add photos")}
          </button>
          <p className="muted small" style={{ margin: 0, textAlign: "center" }}>Photos are shrunk on your phone before upload, so it&apos;s quick on venue wifi.</p>
        </div>
      )}
      {photos.length === 0 && <p className="notice" style={{ margin: "0 20px" }}>No photos yet. Be the first to ruin someone&apos;s night.</p>}
      <div className="photo-grid">
        {photos.map((p) => (
          <div key={p.id} onClick={() => setOpenIdx(photos.indexOf(p))} role="button" tabIndex={0} style={{ cursor: "pointer" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/photos/file?id=${encodeURIComponent(p.id)}`} alt="" loading="lazy" />
          </div>
        ))}
      </div>
      {open && openIdx !== null && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(14,14,14,.97)", zIndex: 10, display: "flex", flexDirection: "column", color: "var(--paper)", touchAction: "pan-y" }}
          onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={(e) => {
            if (!touch.current) return;
            const dx = e.changedTouches[0].clientX - touch.current.x;
            const dy = e.changedTouches[0].clientY - touch.current.y;
            touch.current = null;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
              if (dx < 0 && openIdx < photos.length - 1) setOpenIdx(openIdx + 1);
              if (dx > 0 && openIdx > 0) setOpenIdx(openIdx - 1);
            } else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) {
              setOpenIdx(null);
            }
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 20px" }}>
            <span className="small">{openIdx + 1} / {photos.length} · {open.by}</span>
            <button className="btn ghost sm" style={{ color: "var(--paper)", borderColor: "var(--paper)" }} onClick={() => setOpenIdx(null)}>Close</button>
          </div>
          <div style={{ flex: 1, minHeight: 0, position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={open.id} src={`/api/photos/file?id=${encodeURIComponent(open.id)}`} alt="" style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }} />
            {openIdx > 0 && (
              <button aria-label="Previous" onClick={() => setOpenIdx(openIdx - 1)} style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "25%", background: "none", border: 0, color: "transparent" }} />
            )}
            {openIdx < photos.length - 1 && (
              <button aria-label="Next" onClick={() => setOpenIdx(openIdx + 1)} style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: "25%", background: "none", border: 0, color: "transparent" }} />
            )}
          </div>
          <p className="small" style={{ margin: 0, textAlign: "center", opacity: 0.6 }}>Swipe for more · swipe down to close</p>
          <div className="row" style={{ padding: 16 }}>
            <button className="btn paper" onClick={() => save(open)} disabled={saving}>{saving ? "…" : "Save to camera roll"}</button>
            {(admin || open.guestId === me) && <button className="btn danger" onClick={() => remove(open)}>Remove</button>}
          </div>
        </div>
      )}
    </>
  );
}
