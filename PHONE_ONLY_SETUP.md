/**
 * Field tracker — on-device port of the same temporal-stability logic used in the
 * earlier backend. A card must be seen a few frames running before it's "confirmed" on
 * the field (filters one-frame OCR misses), and a confirmed card survives a few missed
 * frames before being dropped (so a hand passing over the table doesn't wipe the board).
 */
import { FieldEntry, FieldState } from "./types";

export const APPEAR_FRAMES = 2;
export const DISAPPEAR_FRAMES = 3;

function owner(y: number): 1 | 2 {
  return y >= 0.5 ? 1 : 2;
}

interface Slot {
  seen: number;
  missing: number;
  confirmed: boolean;
  state: FieldState;
  pendingState: FieldState;
  entry: FieldEntry;
  owner: 1 | 2;
  name: string;
}

export type TrackerEvent = { kind: "entered" | "left" | "changed"; owner: 1 | 2; name: string; state: FieldState };

function key(e: FieldEntry): string {
  const o = owner(e.position.y);
  if (e.card) return `up:${o}:${e.card.name}`;
  const gx = Math.round(e.position.x * 8);
  const gy = Math.round(e.position.y * 8);
  return `set:${o}:${gx}:${gy}`;
}

export class FieldTracker {
  private slots = new Map<string, Slot>();

  reset() {
    this.slots.clear();
  }

  update(detections: FieldEntry[]): { stable: FieldEntry[]; events: TrackerEvent[] } {
    const seenKeys = new Set<string>();

    for (const det of detections) {
      const k = key(det);
      seenKeys.add(k);
      const name = det.card ? det.card.name : "face-down";
      const existing = this.slots.get(k);
      if (existing) {
        existing.seen += 1;
        existing.missing = 0;
        existing.entry = det;
        existing.pendingState = det.state;
      } else {
        this.slots.set(k, {
          seen: 1, missing: 0, confirmed: false,
          state: det.state, pendingState: det.state,
          entry: det, owner: owner(det.position.y), name,
        });
      }
    }

    for (const [k, s] of this.slots) {
      if (!seenKeys.has(k)) s.missing += 1;
    }

    const events: TrackerEvent[] = [];
    const drop: string[] = [];
    for (const [k, s] of this.slots) {
      if (!s.confirmed) {
        if (s.seen >= APPEAR_FRAMES && s.missing === 0) {
          s.confirmed = true;
          events.push({ kind: "entered", owner: s.owner, name: s.name, state: s.state });
        } else if (s.missing >= DISAPPEAR_FRAMES) {
          drop.push(k);
        }
      } else {
        if (s.missing >= DISAPPEAR_FRAMES) {
          events.push({ kind: "left", owner: s.owner, name: s.name, state: s.state });
          drop.push(k);
        } else if (s.pendingState !== s.state && s.missing === 0) {
          s.state = s.pendingState;
          events.push({ kind: "changed", owner: s.owner, name: s.name, state: s.state });
        }
      }
    }
    for (const k of drop) this.slots.delete(k);

    const stable = [...this.slots.values()]
      .filter(s => s.confirmed && s.missing < DISAPPEAR_FRAMES)
      .map(s => s.entry);
    return { stable, events };
  }
}
