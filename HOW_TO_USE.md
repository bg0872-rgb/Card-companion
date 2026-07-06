/**
 * Card name matching — turns raw OCR text (from Apple Vision / ML Kit on-device text
 * recognition) into a Card from the local database. This replaces image fingerprinting
 * entirely: no server, no index build step beyond downloading card data once.
 *
 * OCR text is noisy — misread characters, partial reads, stray punctuation — so this
 * does normalized + fuzzy matching rather than requiring an exact string match.
 */
import { Card } from "./types";

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "") // strip accents (Pokémon -> pokemon)
    .replace(/[^a-z0-9\s]/g, " ")   // drop punctuation OCR sometimes mangles
    .replace(/\s+/g, " ")
    .trim();
}

/** Levenshtein edit distance — small, dependency-free, fine for short card names. */
function editDistance(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

export interface MatchResult {
  card: Card | null;
  confidence: number; // 0..1, higher is better
}

/**
 * Pull an HP value out of OCR candidate lines, if one is confidently present. Only
 * trusts numbers anchored next to the literal "HP" label ("HP 120" or "120 HP") rather
 * than any bare number on the card (attack damage, retreat cost, etc. would otherwise
 * false-positive) — same conservative philosophy as match()'s confidence threshold:
 * better to return no hint than a wrong one.
 */
export function extractHpHint(lines: string[]): number | null {
  for (const line of lines) {
    const m = line.match(/HP\s*[:\-]?\s*(\d{2,3})/i) || line.match(/(\d{2,3})\s*HP/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n >= 10 && n <= 400) return n; // sane bounds across Pokémon/Magic/Yu-Gi-Oh scaled HP
    }
  }
  return null;
}

export class CardDatabase {
  // Multiple cards can share a normalized name — Pokémon reprints the same card across
  // many sets, and critically, classic "Charizard EX" (2003-07 era) and modern
  // "Charizard ex" (2023+ era) are DIFFERENT cards that collapse to the same lowercase
  // string. Storing a list per name (not overwriting) keeps all of them recoverable.
  private byNormalizedName = new Map<string, Card[]>();
  private names: string[] = []; // distinct normalized names, for fuzzy scan

  constructor(cards: Card[]) {
    this.load(cards);
  }

  load(cards: Card[]) {
    this.byNormalizedName.clear();
    this.names = [];
    for (const c of cards) {
      const n = normalize(c.name);
      const bucket = this.byNormalizedName.get(n);
      if (bucket) bucket.push(c);
      else { this.byNormalizedName.set(n, [c]); this.names.push(n); }
    }
  }

  get size(): number {
    let total = 0;
    for (const bucket of this.byNormalizedName.values()) total += bucket.length;
    return total;
  }

  /**
   * Pick one card from a bucket of same-normalized-name candidates, layered:
   *  1. Case-exact match against the raw OCR text (distinguishes old "EX" vs new "ex").
   *  2. Among whatever's left, nearest by HP if an hpHint was given (distinguishes
   *     same-name-same-case reprints across different sets, e.g. two "Charizard"s).
   *  3. Otherwise the first candidate (documented simplification — no more signal to use).
   */
  private disambiguate(rawText: string, bucket: Card[], hpHint?: number | null): Card {
    if (bucket.length === 1) return bucket[0];

    const trimmed = rawText.trim();
    const caseMatches = bucket.filter(c => c.name === trimmed);
    const pool = caseMatches.length > 0 ? caseMatches : bucket;
    if (pool.length === 1) return pool[0];

    if (hpHint != null) {
      let best = pool[0];
      let bestDiff = Math.abs(best.hp - hpHint);
      for (let i = 1; i < pool.length; i++) {
        const diff = Math.abs(pool[i].hp - hpHint);
        if (diff < bestDiff) { best = pool[i]; bestDiff = diff; }
      }
      return best;
    }
    return pool[0];
  }

  /**
   * Match one OCR-read line of text to the closest card name. Pass hpHint (from
   * extractHpHint over the full set of candidate lines for one card) to disambiguate
   * between multiple same-name prints — see disambiguate() above.
   * - Exact normalized match -> confidence 1.0
   * - Otherwise, nearest by edit distance relative to name length; rejected if too far.
   */
  match(ocrText: string, hpHint?: number | null): MatchResult {
    const q = normalize(ocrText);
    if (!q) return { card: null, confidence: 0 };

    const exactBucket = this.byNormalizedName.get(q);
    if (exactBucket) return { card: this.disambiguate(ocrText, exactBucket, hpHint), confidence: 1.0 };

    let best: string | null = null;
    let bestDist = Infinity;
    for (const n of this.names) {
      // quick length-based pruning before the expensive edit-distance call
      if (Math.abs(n.length - q.length) > Math.max(4, q.length * 0.4)) continue;
      const d = editDistance(q, n);
      if (d < bestDist) { bestDist = d; best = n; }
    }
    if (best === null) return { card: null, confidence: 0 };

    const maxLen = Math.max(q.length, best.length);
    const confidence = 1 - bestDist / maxLen;
    // Reject weak matches — an OCR misread of "Blazing Dragon" should not silently
    // become "Blazing Serpent"; better to report "not recognized" than guess wrong.
    if (confidence < 0.72) return { card: null, confidence };
    return { card: this.disambiguate(ocrText, this.byNormalizedName.get(best)!, hpHint), confidence };
  }

  /**
   * Match several OCR candidate lines at once (a frame usually yields multiple text
   * blocks — card name, HP, attack text, etc.) and return the single best card match.
   * Automatically extracts an HP hint from the SAME candidate lines to disambiguate
   * same-name reprints — this is why passing the full set of lines from one card's
   * close-up scan (not just the name line) gives better results than match() alone.
   */
  matchBest(ocrLines: string[]): MatchResult {
    const hpHint = extractHpHint(ocrLines);
    let best: MatchResult = { card: null, confidence: 0 };
    for (const line of ocrLines) {
      const m = this.match(line, hpHint);
      if (m.confidence > best.confidence) best = m;
    }
    return best;
  }
}
