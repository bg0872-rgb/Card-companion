/**
 * Companion-side reducer. The companion phone never runs game logic — it just applies
 * whatever the host phone broadcasts. Keeping this as a pure reducer (no side effects)
 * makes it directly testable without any real network connection.
 */
import { GameState, BattleEvent, FieldEntry } from "../engine/types";
import { HostMessage } from "./protocol";

export interface CompanionView {
  state: GameState | null;
  lastEvent: BattleEvent | null;
  field: FieldEntry[];
  connected: boolean;
  hostName: string | null;
}

export function initialView(): CompanionView {
  return { state: null, lastEvent: null, field: [], connected: false, hostName: null };
}

export function applyHostMessage(view: CompanionView, msg: HostMessage): CompanionView {
  switch (msg.type) {
    case "welcome":
      return { ...view, connected: true, hostName: msg.hostName };
    case "state":
      return { ...view, state: msg.state };
    case "event":
      return { ...view, lastEvent: msg.event };
    case "field_update":
      return { ...view, field: msg.entries };
    default:
      return view;
  }
}
