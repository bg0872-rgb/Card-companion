/**
 * Phone-to-phone message protocol. One phone is the "host" (runs the Game engine,
 * does OCR scanning) and the other is the "companion" (receives state/events, shows
 * the scoreboard + animations). No server — see net/connection.ts for how the phones
 * actually find and talk to each other on the same Wi-Fi.
 */
import { GameState, BattleEvent, FieldEntry, GameMode } from "../engine/types";
import { TrackerEvent } from "../engine/tracker";

/** Messages the companion phone can send TO the host. */
export type CompanionMessage =
  | { type: "voice_command"; transcript: string; player: 1 | 2 }
  | { type: "action"; action: "attack" | "defend"; player: 1 | 2 }
  | { type: "set_mode"; mode: GameMode }
  | { type: "manual_scan"; player: 1 | 2; card: import("../engine/types").Card; state: "attack" | "defense" }
  | { type: "hello"; deviceName: string };

/** Messages the host phone sends TO the companion. */
export type HostMessage =
  | { type: "state"; state: GameState }
  | { type: "event"; event: BattleEvent }
  | { type: "field_update"; entries: FieldEntry[]; trackerEvents: TrackerEvent[] }
  | { type: "welcome"; hostName: string };

export function encode(msg: CompanionMessage | HostMessage): string {
  return JSON.stringify(msg);
}

export function decode<T>(raw: string): T {
  return JSON.parse(raw) as T;
}
