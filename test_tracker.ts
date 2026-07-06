/** Port of the Python backend's test suite — validates the on-device engine matches. */
import { Game } from "../engine/game";
import { Card, FieldEntry } from "../engine/types";

let failures = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) { console.error("  \u2717 FAIL: " + msg); failures++; }
}
function section(name: string) { console.log("\n=== " + name + " ==="); }

function mon(name: string, type = "Dark", atk = 30, subtype: string | null = null): Card {
  return { id: name, name, type, subtype, hp: 60, atk, ability: "x" };
}
function fld(card: Card | null, state: "attack" | "defense" | "set", y: number, x = 0.5): FieldEntry {
  return { card, state, position: { x, y } };
}

// 1. Ownership split by field position
section("Ownership split by field position");
{
  const g = new Game(); g.mode = "yugioh";
  g.updateField([fld(mon("Blazing Dragon", "Fire", 30), "attack", 0.8), fld(mon("Iron Golem", "Earth", 13), "defense", 0.2)]);
  assert(g.players[1].field.length === 1 && g.players[1].field[0].card!.name === "Blazing Dragon", "P1 owns near card");
  assert(g.players[2].field.length === 1 && g.players[2].field[0].card!.name === "Iron Golem", "P2 owns far card");
  console.log("  ok");
}

// 2. Field monster drives the attack
section("Field monster drives the attack");
{
  const g = new Game(); g.mode = "yugioh";
  g.updateField([fld(mon("Blazing Dragon", "Fire", 30), "attack", 0.8)]);
  const ev = g.applyAction("attack", 1);
  assert(ev !== null && ev.kind === "attack" && ev.attackerName === "Blazing Dragon", "attacker is the field monster");
  if (ev && ev.kind === "attack") { assert(ev.damage >= 30 && ev.damage <= 35, `damage in range, got ${ev.damage}`); }
  console.log("  ok, damage:", (ev as any)?.damage);
}

// 3. Defense position halves damage
section("Defense position halves damage");
{
  const g = new Game(); g.mode = "yugioh";
  g.updateField([fld(mon("Blazing Dragon", "Fire", 30), "attack", 0.8), fld(mon("Iron Golem", "Earth", 13), "defense", 0.2)]);
  const before = g.players[2].hp;
  const ev = g.applyAction("attack", 1);
  assert(ev !== null && ev.kind === "attack" && ev.defense === true, "defense flag set");
  if (ev && ev.kind === "attack") assert(ev.damage <= 18, `damage halved, got ${ev.damage}`);
  console.log("  ok, damage:", (ev as any)?.damage);
}

// 4. Set card negates the attack (trap)
section("Set card negates the attack");
{
  const g = new Game(); g.mode = "yugioh";
  g.updateField([fld(mon("Blazing Dragon", "Fire", 30), "attack", 0.8), fld(null, "set", 0.2)]);
  const before = g.players[2].hp;
  const ev = g.applyAction("attack", 1);
  assert(ev !== null && ev.kind === "trap", "attack negated as trap");
  assert(g.players[2].hp === before, "foe HP unchanged");
  console.log("  ok");
}

// 5. Field Spell fires once, boosts matching attribute
section("Field Spell: fires once, boosts matching attribute");
{
  const g = new Game(); g.mode = "yugioh";
  const molten = mon("Molten Destruction", "Spell", 0, "Field");
  const ev1 = g.detectNewFieldSpell([fld(molten, "attack", 0.85)]);
  assert(ev1.length === 1, "fires on first play");
  const ev2 = g.detectNewFieldSpell([fld(molten, "attack", 0.85)]);
  assert(ev2.length === 0, "does not re-fire while still on board");

  g.updateField([fld(mon("Blazing Dragon", "Fire", 30), "attack", 0.8)]);
  let total = 0; const N = 300;
  for (let i = 0; i < N; i++) { g.players[2].hp = 100000; const ev = g.applyAction("attack", 1); g.turn = 1; total += (ev as any).damage; }
  const boostedAvg = total / N;
  console.log("  boosted avg damage:", boostedAvg.toFixed(1), "(baseline ~32.5, want higher by ~8)");
  assert(boostedAvg > 38, "field spell boost applied");
}

// 6. Flip-to-reveal traps: Magic Cylinder reflects
section("Trap flip: Magic Cylinder reflects foe ATK");
{
  const g = new Game(); g.mode = "yugioh";
  g.updateField([fld(mon("Blazing Dragon", "Fire", 30), "attack", 0.2)]);
  const before = g.players[2].hp;
  const evs = g.detectTrapFlips([fld(mon("Magic Cylinder", "Trap", 0, null), "defense", 0.85)]);
  assert(evs.length === 1 && evs[0].effect.includes("reflected 30"), "reflected correct amount: " + evs[0]?.effect);
  assert(g.players[2].hp === before - 30, "P2 took reflected damage");
  const evs2 = g.detectTrapFlips([fld(mon("Magic Cylinder", "Trap", 0, null), "defense", 0.85)]);
  assert(evs2.length === 0, "trap does not re-fire");
  console.log("  ok:", evs[0].effect);
}

// 7. Monster effects: summon (Man-Eater Bug) and attack (Dark Magician pierce)
section("Monster effects: summon destroys, pierce ignores defense");
{
  const g = new Game(); g.mode = "yugioh";
  g.updateField([fld(mon("Iron Golem", "Earth", 13), "attack", 0.2)]);
  const summons = g.detectNewMonsters([
    fld(mon("Iron Golem", "Earth", 13), "attack", 0.2),
    fld(mon("Man-Eater Bug", "Earth", 4), "attack", 0.8),
  ]);
  assert(summons.some(s => s.effect.includes("destroyed Iron Golem")), "Man-Eater Bug destroyed foe monster");
  console.log("  summon ok:", summons.map(s => s.effect).join(", "));

  const g2 = new Game(); g2.mode = "yugioh";
  g2.updateField([fld(mon("Dark Magician", "Dark", 30), "attack", 0.8), fld(mon("Wall", "Light", 10), "defense", 0.2)]);
  const ev = g2.applyAction("attack", 1);
  assert(ev !== null && (ev as any).pierce === true, "pierce flag set");
  if (ev && ev.kind === "attack") assert(ev.damage > 20, `pierce bypasses defense reduction, got ${ev.damage}`);
  console.log("  pierce damage:", (ev as any)?.damage);
}

// 8. Type advantage
section("Type advantage: super vs weak");
{
  function avg(mode: "pokemon" | "yugioh", atkType: string, defType: string): number {
    const g = new Game(); g.mode = mode;
    g.updateField([fld(mon("A", atkType, 30), "attack", 0.8), fld(mon("D", defType, 30), "attack", 0.2)]);
    let total = 0; const N = 300;
    for (let i = 0; i < N; i++) { g.players[2].hp = 100000; const ev = g.applyAction("attack", 1); g.turn = 1; total += (ev as any).damage; }
    return total / N;
  }
  const fireGrass = avg("pokemon", "Fire", "Grass");
  const grassFire = avg("pokemon", "Grass", "Fire");
  console.log(`  Fire->Grass ${fireGrass.toFixed(1)}, Grass->Fire ${grassFire.toFixed(1)}`);
  assert(fireGrass > grassFire * 1.5, "super effective clearly higher than not-very-effective");
}

// 9. Score text pluralization
section("Score text");
{
  const g = new Game();
  g.players[1].wins = 1; g.players[2].wins = 0;
  const text = g.scoreText();
  console.log("  " + text);
  assert(text.includes("1 win,") === false && text.includes("1 win.") , "singular 'win' used correctly");
  assert(text.includes("0 wins"), "plural 'wins' for zero");
}

console.log("\n" + (failures === 0 ? "\u2713 ALL ENGINE PORT TESTS PASSED" : `\u2717 ${failures} TEST(S) FAILED`));
process.exit(failures === 0 ? 0 : 1);
