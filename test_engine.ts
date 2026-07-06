/** Shared types for the on-device Card Battle Companion engine. */

export type GameMode = "pokemon" | "magic" | "yugioh" | "custom";
export type FieldState = "attack" | "defense" | "set";

export interface Card {
  id: string;
  name: string;
  type: string;         // attribute/color/element, e.g. "Fire", "Red", "Water"
  subtype?: string | null; // e.g. "Field" for a Field Spell
  hp: number;
  atk: number;
  ability: string;
}

export interface FieldEntry {
  card: Card | null;    // null when face-down / unidentified
  state: FieldState;
  position: { x: number; y: number }; // normalized 0..1 in the camera frame
}

export interface PlayerState {
  id: 1 | 2;
  name: string;
  hp: number;
  maxHp: number;
  wins: number;
  guarding: boolean;
  field: FieldEntry[];
}

export interface GameState {
  mode: GameMode;
  turn: 1 | 2;
  gameOver: boolean;
  winner: 1 | 2 | null;
  players: Record<1 | 2, PlayerState>;
}

export type BattleEvent =
  | { kind: "attack"; attacker: 1 | 2; target: 1 | 2; damage: number; blocked: boolean;
      defense: boolean; fieldBoost: number; effectiveness: "super" | "normal" | "weak";
      pierce: boolean; note: string | null; attackerName: string }
  | { kind: "defend"; player: 1 | 2 }
  | { kind: "trap"; attacker: 1 | 2; target: 1 | 2; attackerName: string }
  | { kind: "field_spell"; owner: 1 | 2; name: string }
  | { kind: "trap_reveal"; owner: 1 | 2; name: string; effect: string }
  | { kind: "monster_effect"; owner: 1 | 2; name: string; effect: string }
  | { kind: "announce"; text: string }
  | { kind: "win"; winner: 1 | 2 };
