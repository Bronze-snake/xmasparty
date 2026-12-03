import { redirect } from "next/navigation";
import { currentGuest } from "@/lib/auth";
import { getConfig, getQuiz } from "@/lib/data";
import { Back, Footer, Topbar } from "@/components/chrome";
import { QuizCards } from "./quiz-cards";

export const dynamic = "force-dynamic";

export default async function QuizPage() {
  const g = await currentGuest();
  if (!g) redirect("/join?next=/quiz");
  const cfg = await getConfig();
  if (!cfg.flags.quiz) redirect("/");
  const items = await getQuiz();
  return (
    <main className="shell">
      <Topbar cfg={cfg} right={<Back />} />
      <section className="section dark">
        <span className="eyebrow">Guess the Bronze Snake team member</span>
        <h1 className="display" style={{ fontSize: 24 }}>Who am I? 🐍</h1>
        <p style={{ margin: 0, color: "#c9d3bf", lineHeight: 1.5 }}>{items.length} clues. Have a guess, then tap to reveal. Mark yourself honestly, we&apos;re watching.</p>
      </section>
      <QuizCards items={items} />
      <Footer cfg={cfg} />
    </main>
  );
}
