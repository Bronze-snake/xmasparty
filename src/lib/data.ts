import { kv } from "./kv";
import type { Announcement, Award, ChatMessage, Clue, EventConfig, Guest, Photo, QuizItem } from "./types";

// Short in-process cache: cuts Redis commands on busy pages. Writes clear it.
const _cache = new Map<string, { v: unknown; t: number }>();
async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = _cache.get(key);
  if (hit && Date.now() - hit.t < ttlMs) return hit.v as T;
  const v = await fn();
  _cache.set(key, { v, t: Date.now() });
  return v;
}
function bust(...keys: string[]) {
  for (const k of keys) _cache.delete(k);
}

const K = {
  config: "event:config",
  guests: "guests", // hash id -> Guest
  chat: "chat", // zset score=time member=json
  awards: "awards", // json array
  votes: (awardId: string) => `votes:${awardId}`, // hash guestId -> candidateId
  clues: "clues", // json array
  ann: "announcements", // zset
  photos: "photos", // zset
  recovery: "recovery:claimed", // hash guestId -> count
  luckydip: "luckydip:claimed", // hash guestId -> prize
  pushSubs: "push:subs",
  quiz: "quiz",
  quizAns: (guestId: string) => `quiz:ans:${guestId}`, // hash guestId -> subscription json
  seq: "seq",
};

export const DEFAULT_AWARDS: Award[] = [
  { id: "best-dressed", title: "Best Dressed", description: "They understood the assignment and truly put in the effort." },
  { id: "life-of-party", title: "Life of the Party", description: "The person bringing the energy and keeping the party alive." },
  { id: "hangover-hotline", title: "The Hangover Hotline", description: "Most likely to call in sick from tonight's efforts." },
  { id: "bush-survivor", title: "The Bush Survivor", description: "Most likely to end up in a bush outside the venue." },
  { id: "social-butterfly", title: "The Social Butterfly", description: "They've mingled with everyone and made the whole room their best friend." },
  { id: "funniest", title: "Funniest Team Member", description: "The person that always keeps the team laughing." },
  { id: "main-character", title: "Main Character of the Night", description: "Every party needs a lead role, and tonight's belongs to them." },
  { id: "icon", title: "The Bronze Snake Icon Award", description: "The ultimate Bronze Snake personality. Unmistakable, unforgettable and completely themselves. Brings 100% every time." },
];

export const DEFAULT_QUIZ: QuizItem[] = [
  {
    "clue": "I'm the new kid on the block. I tried clearing the women's rail once and haven't gone back. I'm a dupe of another team member.",
    "answer": "Zack"
  },
  {
    "clue": "I've been with Bronze Snake for 12 years. When we ran out of room in the Fitzroy office, I once worked out of a hotel room just to keep things going.",
    "answer": "Alissa"
  },
  {
    "clue": "You might find me on top of the podium winning my race, or winning at mixed netball out in the sticks.",
    "answer": "Olivia"
  },
  {
    "clue": "I slay the show in the North, and I love to motivate with a quote or two. Brows on fleek, qween ✨",
    "answer": "Ava"
  },
  {
    "clue": "I fold and put away all our returns, turn mountains of clothes into perfectly neat stacks, and just added a new title to my résumé… Grandma!",
    "answer": "Michelle"
  },
  {
    "clue": "If you want an opinion, you don't even have to ask me. I'll let you know. Did someone call HR? I didn't even know we had HR.",
    "answer": "Tori"
  },
  {
    "clue": "I studied at an international school, and you can tell because my accent always gets confused with Irish. I'm usually running through the door at 9:50am.",
    "answer": "Carey"
  },
  {
    "clue": "I'm known for my skills in the local Croatian soccer league. Back at the warehouse, I'm just as handy behind the wheel of the Wave.",
    "answer": "Sean"
  },
  {
    "clue": "The OG stockie turned interstate export. You'll find me out the back on my lunch break watching Rick and Morty.",
    "answer": "Jasmine"
  },
  {
    "clue": "I'm a fiend for a chicken tender or a bánh mì, and I'll balance it out with a matcha at the same time.",
    "answer": "Ella"
  },
  {
    "clue": "I've been part of the Bronze Snake crew for five years and know our women's stock inside out. Somehow, I've never made it to a Bronze Snake Christmas party.",
    "answer": "Kaneisha"
  },
  {
    "clue": "If I catch you out the back being slack, then I'll be on the attack. Want to know where your zone is? Don't zone out or you'll find out.",
    "answer": "Bronte"
  },
  {
    "clue": "I'm probably lying on the floor right now because I fell down the stairs.",
    "answer": "Isabella"
  },
  {
    "clue": "I'm a qualified nutritionist and the go-to for pretty much any Bronze Snake customer care question. If there's a tricky one in the inbox, chances are I know what to do with it.",
    "answer": "Jessica"
  },
  {
    "clue": "I like the finer things in life, like jewellery. I sourced mine from the pot of gold at the end of the rainbow.",
    "answer": "Kate"
  },
  {
    "clue": "My first-ever job was at Supre, I'm a mum of two, and if you're looking for me at the Christmas party, I reckon you'll find me on the dance floor.",
    "answer": "Lulu"
  },
  {
    "clue": "Zozo is my gogo. If wit is what you're after, hit me with your best shot. Just ask Marty!",
    "answer": "Emily"
  },
  {
    "clue": "I'll skip whatever song you have playing and replace it with Harry Styles, Billie Eilish, Taylor Swift or Michael Jackson. I'm young at heart because Early Childhood Development is my passion.",
    "answer": "Sriyani"
  },
  {
    "clue": "I'm the self-proclaimed golden child of Bronze Snake. I get distracted by my own reflection. Oooooh, look! A plant and a fish!",
    "answer": "Josh"
  },
  {
    "clue": "Think again, I've got eyes in the back of my head. If you think I missed it, I didn't! I can smell your bullshit a mile away, so don't f**k it up! Also, pick up that item off the floor and tie those dresses. Why is there replen stock in the floor boxes?",
    "answer": "Heidi"
  }
];

export const DEFAULT_CONFIG: EventConfig = {
  name: "Bronze Snake Xmas Party",
  tagline: "Grab a drink, celebrate with us. Dust off something good and bring your camera face.",
  dateLabel: "Sat 5 Dec",
  timeLabel: "7–11pm",
  startsAt: "2026-12-05T19:00:00+11:00",
  venue: "Kiki's Tavern",
  address: "159 Domain Rd, South Yarra VIC 3141",
  mapUrl: "https://maps.google.com/?q=159+Domain+Rd,+South+Yarra+VIC+3141",
  dressCode: "",
  partyCode: "SNAKE26",
  stage: "before",
  flags: {
    rsvp: true,
    chat: true,
    voting: false,
    photos: false,
    prize: false,
    cocktail: false,
    recovery: false,
    luckydip: false,
    winnersRevealed: false,
    requirePin: false,
    quiz: false,
    ballot: "all",
  },
  cocktail: { name: "The Bronze Snake", ingredients: "Elderflower Liqueur\nProsecco\nSoda", imageUrl: "", blurb: "Custom made for you." },
  recovery: { blurb: "Water, snacks and a little something for the morning after.", items: "", limitPerGuest: 1 },
  luckydip: { blurb: "", prizes: "" },
  prize: { title: "", description: "", imageUrl: "", foundBy: "", foundAt: "", closed: false },
  dropboxUrl: "",
};

export async function getConfig(): Promise<EventConfig> {
  const c = await cached("config", 5000, () => kv().get<Partial<EventConfig>>(K.config));
  const merged = { ...DEFAULT_CONFIG, ...(c || {}), flags: { ...DEFAULT_CONFIG.flags, ...((c && c.flags) || {}) } };
  if (!merged.cocktail?.name) merged.cocktail = DEFAULT_CONFIG.cocktail;
  for (const k of ["venue", "address", "mapUrl"] as const) if (!merged[k]) merged[k] = DEFAULT_CONFIG[k];
  return merged;
}

export async function saveConfig(patch: Partial<EventConfig>) {
  const cur = await getConfig();
  const next: EventConfig = { ...cur, ...patch, flags: { ...cur.flags, ...(patch.flags || {}) } };
  await kv().set(K.config, next);
  bust("config");
  return next;
}

async function nextId(prefix: string) {
  const n = await kv().incr(K.seq);
  return `${prefix}${n.toString(36)}${Date.now().toString(36).slice(-4)}`;
}

// ---- Guests ----
export async function listGuests(): Promise<Guest[]> {
  const all = await cached("guests", 5000, () => kv().hgetall<Guest>(K.guests));
  return Object.values(all).sort((a, b) => (a.first + a.last).localeCompare(b.first + b.last));
}
export async function getGuest(id: string) {
  return kv().hget<Guest>(K.guests, id);
}
export async function saveGuest(g: Guest) {
  await kv().hset(K.guests, g.id, g);
  bust("guests");
}
export async function deleteGuest(id: string) {
  await kv().hdel(K.guests, id);
  bust("guests");
}
export async function addGuest(first: string, last: string, team: string, addedBy: Guest["addedBy"]) {
  const g: Guest = {
    id: await nextId("g"),
    first: first.trim(),
    last: last.trim(),
    team: team.trim(),
    pinHash: null,
    rsvp: null,
    rsvpAt: null,
    checkedInAt: null,
    checkedInBy: null,
    addedBy,
    createdAt: new Date().toISOString(),
  };
  await saveGuest(g);
  return g;
}


// ---- ID-keyed ordered collections (hash of items + zset of ids). Legacy zset-of-JSON is read and deletable too. ----
async function colList<T extends { id: string }>(key: string, limit: number): Promise<T[]> {
  const [ids, legacy] = await Promise.all([kv().zrange(`${key}:ids`, -limit, -1), kv().zrange(key, -limit, -1)]);
  const items = ids.length ? await kv().hgetall<T>(`${key}:items`) : {};
  const fromIds = ids.map((id) => items[id]).filter(Boolean) as T[];
  const fromLegacy = legacy.map((s) => (typeof s === "string" ? safeParse<T>(s) : (s as T))).filter(Boolean) as T[];
  return [...fromLegacy, ...fromIds].slice(-limit);
}
function safeParse<T>(s: string): T | null {
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
}
async function colAdd<T extends { id: string }>(key: string, item: T, score: number) {
  await Promise.all([kv().hset(`${key}:items`, item.id, item), kv().zadd(`${key}:ids`, score, item.id)]);
}
async function colDelete(key: string, id: string) {
  await Promise.all([kv().hdel(`${key}:items`, id), kv().zrem(`${key}:ids`, id)]);
  // legacy: try every encoding the member may have been stored under
  const legacy = await kv().zrange(key, 0, -1);
  for (const raw of legacy) {
    const obj = typeof raw === "string" ? safeParse<{ id: string }>(raw) : (raw as { id: string });
    if (obj && obj.id === id) {
      const str = typeof raw === "string" ? raw : JSON.stringify(raw);
      await kv().zrem(key, str);
      await kv().zrem(key, JSON.stringify(str));
      await kv().zrem(key, raw as unknown as string);
    }
  }
}

// ---- Chat ----
export async function listChat(limit = 200): Promise<ChatMessage[]> {
  return cached(`chat:${limit}`, 2000, () => colList<ChatMessage>(K.chat, limit));
}
export async function postChat(guest: Guest, text: string) {
  const m: ChatMessage = {
    id: await nextId("m"),
    guestId: guest.id,
    name: `${guest.first} ${guest.last.slice(0, 1)}.`,
    text: text.trim().slice(0, 500),
    at: new Date().toISOString(),
  };
  await colAdd(K.chat, m, Date.parse(m.at));
  _cache.forEach((_, k) => k.startsWith("chat:") && _cache.delete(k));
  return m;
}
export async function deleteChat(id: string) {
  await colDelete(K.chat, id);
  _cache.forEach((_, k) => k.startsWith("chat:") && _cache.delete(k));
}

// ---- Awards & votes ----
const OLD_DEFAULT_IDS = ["best-dressed", "life-of-party", "bush", "every-photo", "dnm", "food"];
export async function getAwards(): Promise<Award[]> {
  const stored = await cached("awards", 10000, () => kv().get<Award[]>(K.awards));
  if (!stored) return DEFAULT_AWARDS;
  const isOld = stored.length === 6 && stored.every((a) => OLD_DEFAULT_IDS.includes(a.id));
  return isOld ? DEFAULT_AWARDS : stored;
}
export async function saveAwards(a: Award[]) {
  await kv().set(K.awards, a);
  bust("awards");
}
export async function castVote(awardId: string, guestId: string, candidateId: string) {
  await kv().hset(K.votes(awardId), guestId, candidateId);
}
export async function getVotes(awardId: string) {
  return kv().hgetall<string>(K.votes(awardId));
}
export async function myVotes(guestId: string) {
  const awards = await getAwards();
  const vals = await Promise.all(awards.map((a) => kv().hget<string>(K.votes(a.id), guestId)));
  const out: Record<string, string | null> = {};
  awards.forEach((a, i) => (out[a.id] = vals[i]));
  return out;
}
/** Winner name per award (most votes), computed in parallel. */
export async function winnersByAward() {
  const [awards, guests] = await Promise.all([getAwards(), listGuests()]);
  const votes = await Promise.all(awards.map((a) => getVotes(a.id)));
  const name = (id: string) => {
    const g = guests.find((x) => x.id === id);
    return g ? `${g.first} ${g.last}` : "";
  };
  const out: Record<string, string> = {};
  awards.forEach((a, i) => {
    const tally: Record<string, number> = {};
    for (const c of Object.values(votes[i])) tally[c] = (tally[c] || 0) + 1;
    const top = Object.entries(tally).sort((x, y) => y[1] - x[1])[0];
    out[a.id] = top ? name(top[0]) : "";
  });
  return out;
}

// ---- Clues & announcements ----
export async function getClues(): Promise<Clue[]> {
  return (await cached("clues", 5000, () => kv().get<Clue[]>(K.clues))) || [];
}
export async function saveClues(c: Clue[]) {
  await kv().set(K.clues, c);
  bust("clues");
}
export async function listAnnouncements(limit = 50): Promise<Announcement[]> {
  return (await cached(`ann:${limit}`, 5000, () => colList<Announcement>(K.ann, limit))).slice().reverse();
}
export async function postAnnouncement(text: string, kind: Announcement["kind"]) {
  const a: Announcement = { id: await nextId("a"), text: text.trim(), at: new Date().toISOString(), kind };
  await colAdd(K.ann, a, Date.parse(a.at));
  _cache.forEach((_, k) => k.startsWith("ann:") && _cache.delete(k));
  return a;
}
export async function deleteAnnouncement(id: string) {
  await colDelete(K.ann, id);
  _cache.forEach((_, k) => k.startsWith("ann:") && _cache.delete(k));
}

// ---- Photos ----
export async function listPhotos(limit = 500): Promise<Photo[]> {
  return (await cached(`photos:${limit}`, 5000, () => colList<Photo>(K.photos, limit))).slice().reverse();
}
export async function addPhoto(p: Omit<Photo, "id" | "at">) {
  const photo: Photo = { ...p, id: await nextId("p"), at: new Date().toISOString() };
  await colAdd(K.photos, photo, Date.parse(photo.at));
  _cache.forEach((_, k) => k.startsWith("photos:") && _cache.delete(k));
  return photo;
}
export async function removePhoto(id: string) {
  const all = await listPhotos(5000);
  const p = all.find((x) => x.id === id);
  await colDelete(K.photos, id);
  _cache.forEach((_, k) => k.startsWith("photos:") && _cache.delete(k));
  return p || null;
}

// ---- Recovery kits & lucky dip ----
export async function recoveryClaims() {
  return kv().hgetall<number>(K.recovery);
}
export async function claimRecovery(guestId: string) {
  const cur = (await kv().hget<number>(K.recovery, guestId)) || 0;
  await kv().hset(K.recovery, guestId, cur + 1);
  return cur + 1;
}
export async function luckydipClaims() {
  return kv().hgetall<string>(K.luckydip);
}
export async function claimLuckydip(guestId: string, prize: string) {
  await kv().hset(K.luckydip, guestId, prize);
}

// ---- Quiz ----
export async function getQuiz(): Promise<QuizItem[]> {
  return (await cached("quiz", 10000, () => kv().get<QuizItem[]>(K.quiz))) || DEFAULT_QUIZ;
}
export async function saveQuiz(q: QuizItem[]) {
  await kv().set(K.quiz, q);
  bust("quiz");
}

export async function getQuizAnswers(guestId: string) {
  return kv().hgetall<string>(K.quizAns(guestId)); // index -> picked guestId
}
export async function setQuizAnswer(guestId: string, idx: number, pickedId: string) {
  await kv().hset(K.quizAns(guestId), String(idx), pickedId);
}
/** Does guest g match a quiz answer like "Sean" or "Tori Inkster"? */
export function quizMatches(answer: string, g: Guest) {
  const a = answer.trim().toLowerCase();
  const first = g.first.trim().toLowerCase();
  const full = `${g.first} ${g.last}`.trim().toLowerCase();
  return a === first || a === full || (a.includes(" ") && full.startsWith(a));
}
export async function quizLeaderboard() {
  const [quiz, guests] = await Promise.all([getQuiz(), listGuests()]);
  const rows = await Promise.all(
    guests.map(async (g) => {
      const ans = await getQuizAnswers(g.id);
      let score = 0;
      for (const [i, picked] of Object.entries(ans)) {
        const q = quiz[Number(i)];
        const pg = guests.find((x) => x.id === picked);
        if (q && pg && quizMatches(q.answer, pg)) score++;
      }
      return { id: g.id, name: `${g.first} ${g.last}`, answered: Object.keys(ans).length, score };
    }),
  );
  return rows.filter((r) => r.answered > 0).sort((a, b) => b.score - a.score || a.answered - b.answered);
}

// ---- Push subscriptions ----
export async function savePushSub(guestId: string, sub: unknown) {
  await kv().hset(K.pushSubs, guestId, sub);
}
export async function listPushSubs() {
  return kv().hgetall<unknown>(K.pushSubs);
}
export async function removePushSub(guestId: string) {
  await kv().hdel(K.pushSubs, guestId);
}
