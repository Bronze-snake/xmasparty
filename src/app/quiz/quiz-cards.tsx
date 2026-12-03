"use client";

import { useEffect, useState } from "react";
import type { QuizItem } from "@/lib/types";

type Mark = "right" | "wrong" | null;

export function QuizCards({ items }: { items: QuizItem[] }) {
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [marks, setMarks] = useState<Record<number, Mark>>({});

  useEffect(() => {
    try {
      const saved = localStorage.getItem("bs-quiz");
      if (saved) {
        const d = JSON.parse(saved);
        setRevealed(d.revealed || {});
        setMarks(d.marks || {});
      }
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("bs-quiz", JSON.stringify({ revealed, marks }));
    } catch {}
  }, [revealed, marks]);

  const right = Object.values(marks).filter((m) => m === "right").length;
  const done = Object.values(marks).filter(Boolean).length;

  return (
    <section className="section" style={{ borderBottom: 0, gap: 12 }}>
      <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderColor: "var(--ink)", position: "sticky", top: 8, zIndex: 1 }}>
        <span className="eyebrow">Your score</span>
        <span style={{ fontWeight: 900, fontSize: 22, letterSpacing: "0.08em" }}>{right} / {done}</span>
      </div>
      {items.map((q, i) => {
        const open = !!revealed[i];
        const m = marks[i] || null;
        return (
          <div key={i} className="card" style={{ borderColor: open ? "var(--ink)" : "var(--line)", padding: 0 }}>
            <button
              onClick={() => setRevealed((r) => ({ ...r, [i]: !r[i] }))}
              style={{ width: "100%", background: "none", border: 0, textAlign: "left", padding: 16, cursor: "pointer" }}
            >
              <span className="eyebrow">{String(i + 1).padStart(2, "0")} · Who am I?</span>
              <p style={{ margin: "8px 0 0", fontSize: 16, lineHeight: 1.45 }}>{q.clue}</p>
              {!open && <p className="small" style={{ margin: "10px 0 0", fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" }}>Tap to reveal</p>}
            </button>
            {open && (
              <div style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ background: "var(--ink)", color: "var(--paper)", padding: "14px 16px", textAlign: "center" }}>
                  <span className="eyebrow" style={{ color: "#b9c6ae" }}>It&apos;s</span>
                  <div style={{ fontWeight: 900, fontSize: 26, letterSpacing: "0.16em", textTransform: "uppercase" }}>{q.answer}</div>
                </div>
                <div className="grid2">
                  <button className={`btn sm ${m === "right" ? "" : "ghost"}`} style={{ width: "100%" }} onClick={() => setMarks((x) => ({ ...x, [i]: "right" }))}>Got it</button>
                  <button className={`btn sm ${m === "wrong" ? "" : "ghost"}`} style={{ width: "100%" }} onClick={() => setMarks((x) => ({ ...x, [i]: "wrong" }))}>Nope</button>
                </div>
              </div>
            )}
          </div>
        );
      })}
      <button
        className="btn ghost sm"
        style={{ alignSelf: "center" }}
        onClick={() => {
          if (confirm("Start the quiz again?")) {
            setRevealed({});
            setMarks({});
          }
        }}
      >
        Reset my answers
      </button>
    </section>
  );
}
