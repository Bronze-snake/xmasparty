export default function Loading() {
  return (
    <main className="shell">
      <header className="topbar"><span className="logo">Bronze Snake</span><span className="tag">Loading…</span></header>
      <section className="section" style={{ borderBottom: 0, gap: 12 }}>
        <h1 className="display" style={{ fontSize: 24 }}>Add your photos</h1>
        <div style={{ height: 92, background: "var(--silver)", opacity: 0.6 }} />
        <div style={{ height: 92, background: "var(--silver)", opacity: 0.4 }} />
        <div style={{ height: 92, background: "var(--silver)", opacity: 0.25 }} />
      </section>
    </main>
  );
}
