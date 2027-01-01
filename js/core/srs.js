// FSRS scheduling with JSON-serialisable cards.
import { createEmptyCard, fsrs, Rating } from '../../vendor/ts-fsrs/index.mjs';

export const REVIEW_CAP = 20;
const scheduler = fsrs({ enable_fuzz: false, enable_short_term: false });

const pack = (c) => ({ ...c, due: c.due.toISOString(), last_review: c.last_review ? new Date(c.last_review).toISOString() : undefined });

const tomorrow = (now) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString();

export function newCard(now = new Date()) {
  return pack(createEmptyCard(now));
}

export function rateCard(card, good, now = new Date()) {
  const { card: next } = scheduler.next(card, now, good ? Rating.Good : Rating.Again);
  return pack(next);
}

/** Adds items to review, first due the next calendar day. With `known`, they are rated Good so they come back later. */
export function enrol(cards, itemIds, now = new Date(), known = false) {
  for (const id of itemIds) {
    if (!Object.hasOwn(cards, id)) cards[id] = known ? rateCard(newCard(now), true, now) : { ...newCard(now), due: tomorrow(now) };
  }
  return cards;
}

/** Due card ids, most overdue first, never more than `cap`. The rest wait for the next session. */
export function dueIds(cards, now = new Date(), cap = REVIEW_CAP) {
  return Object.entries(cards)
    .filter(([, c]) => Date.parse(c.due) <= now.getTime())
    .sort((a, b) => Date.parse(a[1].due) - Date.parse(b[1].due))
    .slice(0, cap)
    .map(([id]) => id);
}
