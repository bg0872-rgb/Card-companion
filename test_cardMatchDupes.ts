/**
 * Simulates the full host <-> companion flow WITHOUT a real socket: encodes/decodes
 * every message through JSON exactly as the wire would, and checks the companion's
 * reconstructed view matches the host's real engine state after each step. This is the
 * test that matters most for "no server" mode — if this passes, the protocol and
 * reducer are correct; only the actual socket transport remains to test on real devices.
 */
import { Game } from "../engine/game";
import { Card, FieldEntry } from "../engine/types";
import { HostMessage, encode, decode } from "../net/protocol";
import { CompanionView, initialView, applyHostMessage } from "../net/companionView";

let failures = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) { console.error("  \u2717 FAIL: " + msg); failures++; }
}

function mon(name: string, type = "Fire", atk = 30): Card {
  return { id: name, name, type, hp: 60, atk, ability: "x" };
}
function fld(card: Card | null, state: "attack" | "defense" | "set", y: number): FieldEntry {
  return { card, state, position: { x: 0.5, y } };
}

/** Simulate "sending" a host message over the wire to the companion. */
function send(view: CompanionView, msg: HostMessage): CompanionView {
  const wire = encode(msg);              // host serializes
  const received = decode<HostMessage>(wire); // companion deserializes
  return applyHostMessage(view, received);
}

console.log("=== Companion connects and receives welcome ===");
{
  let view = initialView();
  view = send(view, { type: "welcome", hostName: "Alex's iPhone" });
  assert(view.connected && view.hostName === "Alex's iPhone", "companion shows connected + host name");
  console.log("  ok");
}

console.log("=== Host state syncs to companion after each engine change ===");
{
  const host = new Game();
  host.mode = "yugioh";
  let view = initialView();
  view = send(view, { type: "state", state: host.state() });
  assert(view.state !== null && view.state.players[1].hp === 100, "initial state received");

  host.updateField([fld(mon("Blazing Dragon"), "attack", 0.8)]);
  const ev = host.applyAction("attack", 1)!;
  view = send(view, { type: "event", event: ev });
  view = send(view, { type: "state", state: host.state() });

  assert(view.lastEvent?.kind === "attack", "companion received the attack event");
  assert(view.state!.players[2].hp === host.players[2].hp, "companion HP matches host HP exactly");
  console.log(`  host P2 hp=${host.players[2].hp}, companion view P2 hp=${view.state!.players[2].hp}`);
}

console.log("=== Field updates propagate (for the live field panel) ===");
{
  const host = new Game(); host.mode = "yugioh";
  const entries = [fld(mon("Iron Golem", "Earth", 13), "defense", 0.8), fld(null, "set", 0.2)];
  let view = initialView();
  view = send(view, { type: "field_update", entries, trackerEvents: [] });
  assert(view.field.length === 2, "companion sees both field cards");
  assert(view.field[0].card?.name === "Iron Golem", "field card identity preserved through the wire");
  console.log("  ok");
}

console.log("=== Full match simulation: multiple round-trips stay consistent ===");
{
  const host = new Game(); host.mode = "yugioh";
  let view = initialView();
  host.updateField([fld(mon("Blazing Dragon", "Fire", 30), "attack", 0.8), fld(mon("Wall", "Light", 5), "defense", 0.2)]);

  for (let round = 0; round < 5 && !host.gameOver; round++) {
    const actor = host.turn;
    const ev = host.applyAction("attack", actor);
    if (ev) view = send(view, { type: "event", event: ev });
    view = send(view, { type: "state", state: host.state() });
    assert(view.state!.turn === host.turn, `round ${round}: turn stays in sync`);
    assert(view.state!.players[1].hp === host.players[1].hp && view.state!.players[2].hp === host.players[2].hp,
      `round ${round}: HP stays in sync`);
  }
  console.log(`  ran ${5} rounds, final P1 hp=${host.players[1].hp} P2 hp=${host.players[2].hp}, all in sync`);
}

console.log("\n" + (failures === 0 ? "\u2713 ALL PROTOCOL SIMULATION TESTS PASSED" : `\u2717 ${failures} TEST(S) FAILED`));
process.exit(failures === 0 ? 0 : 1);
