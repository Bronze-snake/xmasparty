import { kv } from "./kv";
import type { Announcement, Award, ChatMessage, Clue, EventConfig, Guest, Photo } from "./types";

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
  pushSubs: "push:subs", // hash guestId -> subscription json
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

export const DEFAULT_CONFIG: EventConfig = {
  name: "Bronze Snake Xmas Party",
  tagline: "Grab a drink, celebrate with us. Dust off something good and bring your camera face.",
  dateLabel: "Sat 5 Dec",
  timeLabel: "7–11pm",
  startsAt: "2026-12-05T19:00:00+11:00",
  venue: "Kiki's Tavern",
  address: "",
  mapUrl: "",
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

// ---- Chat ----
export async function listChat(limit = 200): Promise<ChatMessage[]> {
  const raw = await cached(`chat:${limit}`, 2000, () => kv().zrange(K.chat, -limit, -1));
  return raw.map((s) => (typeof s === "string" ? JSON.parse(s) : s) as ChatMessage);
}
export async function postChat(guest: Guest, text: string) {
  const m: ChatMessage = {
    id: await nextId("m"),
    guestId: guest.id,
    name: `${guest.first} ${guest.last.slice(0, 1)}.`,
    text: text.trim().slice(0, 500),
    at: new Date().toISOString(),
  };
  await kv().zadd(K.chat, Date.parse(m.at), JSON.stringify(m));
  _cache.forEach((_, k) => k.startsWith("chat:") && _cache.delete(k));
  return m;
}
export async function deleteChat(id: string) {
  const all = await listChat(1000);
  const m = all.find((x) => x.id === id);
  if (m) await kv().zrem(K.chat, JSON.stringify(m));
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
  const raw = await cached(`ann:${limit}`, 5000, () => kv().zrange(K.ann, -limit, -1));
  return raw.map((s) => (typeof s === "string" ? JSON.parse(s) : s) as Announcement).reverse();
}
export async function postAnnouncement(text: string, kind: Announcement["kind"]) {
  const a: Announcement = { id: await nextId("a"), text: text.trim(), at: new Date().toISOString(), kind };
  await kv().zadd(K.ann, Date.parse(a.at), JSON.stringify(a));
  _cache.forEach((_, k) => k.startsWith("ann:") && _cache.delete(k));
  return a;
}
export async function deleteAnnouncement(id: string) {
  const all = await listAnnouncements(500);
  const a = all.find((x) => x.id === id);
  if (a) await kv().zrem(K.ann, JSON.stringify(a));
  _cache.forEach((_, k) => k.startsWith("ann:") && _cache.delete(k));
}

// ---- Photos ----
export async function listPhotos(limit = 500): Promise<Photo[]> {
  const raw = await cached(`photos:${limit}`, 5000, () => kv().zrange(K.photos, -limit, -1));
  return raw.map((s) => (typeof s === "string" ? JSON.parse(s) : s) as Photo).reverse();
}
export async function addPhoto(p: Omit<Photo, "id" | "at">) {
  const photo: Photo = { ...p, id: await nextId("p"), at: new Date().toISOString() };
  await kv().zadd(K.photos, Date.parse(photo.at), JSON.stringify(photo));
  _cache.forEach((_, k) => k.startsWith("photos:") && _cache.delete(k));
  return photo;
}
export async function removePhoto(id: string) {
  const all = await listPhotos(5000);
  const p = all.find((x) => x.id === id);
  if (p) await kv().zrem(K.photos, JSON.stringify(p));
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
