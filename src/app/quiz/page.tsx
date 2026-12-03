import { redirect } from "next/navigation";
import { currentGuest } from "@/lib/auth";
import { getConfig, getQuiz, getQuizAnswers, listGuests, quizMatches } from "@/lib/data";
import { Back, Footer, Topbar } from "@/components/chrome";
import { QuizCards } from "./quiz-cards";

export const dynamic = "force-dynamic";

export default async function QuizPage() {
  const g = await currentGuest();
  if (!g) redirect("/join?next=/quiz");
  const cfg = await getConfig();
  if (!cfg.flags.quiz) redirect("/");
  const [items, guests, answers] = await Promise.all([getQuiz(), listGuests(), getQuizAnswers(g.id)]);
  const staff = guests.filter((x) => !/^guest of/i.test(x.team)).map((x) => ({ id: x.id, name: `${x.first} ${x.last}`, team: x.team }));
  const cards = items.map((q, i) => {
    const picked = answers[String(i)] || null;
    const pg = picked ? guests.find((x) => x.id === picked) : null;
    return {
      clue: q.clue,
      answer: q.answer,
      pickedName: pg ? `${pg.first} ${pg.last}` : null,
      correct: pg ? quizMatches(q.answer, pg) : null,
    };
  });
  return (
    <main className="shell">
      <Topbar cfg={cfg} right={<Back />} />
      <section className="section dark">
        <span className="eyebrow">Guess the Bronze Snake team member</span>
        <h1 className="display" style={{ fontSize: 24 }}>Who am I? 🐍</h1>
        <p style={{ margin: 0, color: "#c9d3bf", lineHeight: 1.5 }}>{items.length} clues. One guess each, no take-backs. Search the name and tap it.</p>
      </section>
      <QuizCards cards={cards} ballot={staff} />
      <Footer cfg={cfg} />
    </main>
  );
}
