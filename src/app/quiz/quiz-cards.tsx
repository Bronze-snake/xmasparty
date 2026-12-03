"use client";

import { useState, useTransition } from "react";
import { quizAnswerAction } from "../actions";

type Card = { clue: string; answer: string; pickedName: string | null; correct: boolean | null };
type B = { id: string; name: string; team: string };

export function QuizCards({ cards, ballot }: { cards: Card[]; ballot: B[] }) {
  const [open, setOpen] = useState<number | null>(cards.findIndex((c) => c.pickedName === null));
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const answered = cards.filter((c) => c.pickedName).length;
  const score = cards.filter((c) => c.correct).length;
  const s = q.trim().toLowerCase();
  const list = s.length === 0 ? [] : ballot.filter((b) => `${b.name} ${b.team}`.toLowerCase().includes(s));

  return (
    <section className="section" style={{ borderBottom: 0, gap: 12 }}>
      <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderColor: "var(--ink)", position: "sticky", top: 8, zIndex: 1 }}>
        <span className="eyebrow">Your score{pending ? " · saving…" : ""}</span>
        <span style={{ fontWeight: 900, fontSize: 22, letterSpacing: "0.08em" }}>{score} / {answered}</span>
      </div>
      {cards.map((c, i) => {
        const isOpen = open === i && !c.pickedName;
        return (
          <div key={i} className="card" style={{ borderColor: c.pickedName ? (c.correct ? "var(--ink)" : "#b3261e") : isOpen ? "var(--ink)" : "var(--line)", padding: 0 }}>
            <button
              onClick={() => { if (!c.pickedName) { setOpen(isOpen ? null : i); setQ(""); } }}
              style={{ width: "100%", background: "none", border: 0, textAlign: "left", padding: 16, cursor: c.pickedName ? "default" : "pointer" }}
            >
              <span className="eyebrow">{String(i + 1).padStart(2, "0")} · Who am I?</span>
              <p style={{ margin: "8px 0 0", fontSize: 16, lineHeight: 1.45 }}>{c.clue}</p>
              {!c.pickedName && !isOpen && <p className="small" style={{ margin: "10px 0 0", fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" }}>Tap to guess</p>}
            </button>
            {c.pickedName && (
              <div style={{ margin: "0 16px 16px", background: c.correct ? "var(--ink)" : "#f6e9e8", color: c.correct ? "var(--paper)" : "#7a1b15", padding: "12px 16px" }}>
                <span className="eyebrow" style={{ color: c.correct ? "#b9c6ae" : "#7a1b15" }}>{c.correct ? "Correct" : "Nope"} · you said {c.pickedName}</span>
                <div style={{ fontWeight: 900, fontSize: 22, letterSpacing: "0.14em", textTransform: "uppercase", marginTop: 4 }}>{c.answer}</div>
              </div>
            )}
            {isOpen && (
              <div style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
                <input className="input" placeholder="Start typing a name…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus autoComplete="off" />
                <div style={{ maxHeight: 260, overflowY: "auto", display: "flex", flexDirection: "column" }}>
                  {list.map((b) => (
                    <button
                      key={b.id}
                      disabled={pending}
                      onClick={() => start(async () => { await quizAnswerAction(i, b.id); setOpen(null); setQ(""); })}
                      style={{ background: "none", border: 0, borderTop: "1px solid var(--line)", textAlign: "left", padding: "12px 8px", cursor: "pointer", display: "flex", justifyContent: "space-between" }}
                    >
                      <span style={{ fontWeight: 600 }}>{b.name}</span>
                      <span className="small" style={{ opacity: 0.7 }}>{b.team}</span>
                    </button>
                  ))}
                  {s.length > 0 && list.length === 0 && <p className="muted small">Nobody matches.</p>}
                </div>
              </div>
            )}
          </div>
        );
      })}
      {answered === cards.length && (
        <div className="section dark" style={{ textAlign: "center", borderBottom: 0 }}>
          <span className="eyebrow">Final score</span>
          <div className="display" style={{ fontSize: 40 }}>{score} / {cards.length}</div>
        </div>
      )}
    </section>
  );
}
