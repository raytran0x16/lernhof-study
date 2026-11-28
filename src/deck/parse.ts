import { z } from 'zod';
import { fromCoursePack, looksLikeCoursePack } from './course-pack';
import { Deck } from './schema';

// What an import gives back: a valid deck, or every problem with its path (all at once, so one
// round trip to Claude fixes them all).
export type Parsed =
  | { ok: true; deck: Deck; skipped?: number } // skipped: course-pack exercises the app cannot grade
  | { ok: false; problems: string[] };

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

// Claude often answers with a fenced block: take what is inside the first ```json … ``` fence.
export function unfence(raw: string): string {
  const s = raw.replace(/^﻿/, '').trim();
  const fence = s.match(/```(?:json)?\s*\n([\s\S]*?)\n?```/);
  return fence ? fence[1] : s;
}

export function parseDeck(raw: string): Parsed {
  if (raw.length > MAX_FILE_BYTES) return { ok: false, problems: ['File quá lớn (tối đa 25 MB).'] };
  let data: unknown;
  try {
    data = JSON.parse(unfence(raw));
  } catch (e) {
    return { ok: false, problems: [`Không phải JSON hợp lệ: ${(e as Error).message}`] };
  }
  let skipped: number | undefined;
  if (looksLikeCoursePack(data)) {
    const converted = fromCoursePack(data);
    if (!converted.ok) return converted;
    data = converted.deck;
    skipped = converted.skipped;
  }
  const result = Deck.safeParse(data);
  if (!result.success) return { ok: false, problems: describe(result.error) };
  return { ok: true, deck: result.data, skipped };
}

export function describe(error: z.ZodError): string[] {
  return error.issues.slice(0, 50).map((i) => {
    const path = i.path.map(String).join('.') || '$';
    if (i.code === 'unrecognized_keys') return `${path}: key lạ ${i.keys.join(', ')}`;
    if (i.code === 'invalid_union' || i.code === 'invalid_value')
      return `${path}: ${i.message.replace(/^Invalid input.*$/, 'giá trị không hợp lệ')}`;
    return `${path}: ${i.message}`;
  });
}
