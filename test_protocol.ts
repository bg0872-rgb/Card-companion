# Card Battle Companion — No-Server Edition

Two phones. No computer. This is the ground-up rebuild around your actual use case:
sit down, play your physical cards normally, and have the app watch the table and react
— "attack" or "defend" actually attacks or defends, hands-free, once auto-play is on.

## What changed from the earlier (server-based) version

| | Old (server) | New (this) |
|---|---|---|
| Card recognition | Image fingerprinting vs a pre-built index | OCR reads the printed name directly |
| Where the "brain" runs | Python server on a computer | On the phone itself (TypeScript, ported 1:1) |
| Setup | Server + index build + 2 phone apps | 1 app, 2 roles, no computer |
| Network | Both phones → server → both phones | Phones talk directly to each other |
| Offline? | No (needs the server running) | Yes, once card data is downloaded once |

The game rules, combat math, field spells, traps, and monster effects are **unchanged**
— this is the same tested engine, just moved from Python-on-a-server to
TypeScript-on-the-phone. See `tools/test_engine.ts` — it's the same test cases as the
old `backend/test_field_combat.py` etc., passing against the ported code.

## Architecture

```
        Phone A (HOST)                          Phone B (COMPANION)
   ┌─────────────────────┐                 ┌─────────────────────┐
   │ Camera watches table │                 │  Scoreboard          │
   │ OCR reads card names  │  direct Wi-Fi  │  Animations           │
   │ Local card database   │ ◀────────────▶ │  Voice callouts       │
   │ Game engine (brain)   │   TCP socket    │  Manual override      │
   │ Voice commands         │                │  buttons               │
   └─────────────────────┘                 └─────────────────────┘
```

One phone is the **host**: it runs the camera, does on-device OCR, owns the game engine,
and can also take voice commands directly. The other is the **companion**: it shows the
scoreboard and animations, and can send attack/defend/voice commands back — including
its **own close-up card scan** for noisy rooms or as a backup when the host's wide table
view misses a card (tap "Scan a card close-up", point at one card, tap which player it
belongs to). They connect directly over Wi-Fi — no internet needed once card data is
downloaded, no third device.

### How player-side ("whose points") assignment works

For the host's **continuous field scan**, ownership is inferred automatically from
position: cards in the half of the frame nearer the camera are Player 1's, the far half
is Player 2's. This assumes seating stays consistent — it reads "which half of the image"
a card is in, not who is physically sitting there, so if the two of you swap seats
mid-game it won't notice.

For the companion's **close-up scan**, there's no table position to read at all — you're
holding one card up to the camera — so it just asks directly: a tap for "Player 1's card"
or "Player 2's." That's deliberate, not a limitation: it doubles as an explicit
confirmation, which is exactly what you want when the room's too loud for voice commands
to be reliable.

## Folder guide

```
engine/       The game "brain" — pure logic, no UI, no native code. Fully tested.
  types.ts      Card, GameState, BattleEvent, etc.
  game.ts       Combat, field spells, traps, monster effects, type advantage.
  cardMatch.ts  OCR text -> Card lookup (fuzzy matching, handles misreads).
  tracker.ts    Temporal stability (a hand over the table won't wipe the field).

net/          Phone-to-phone communication.
  protocol.ts     Message shapes exchanged between host and companion.
  companionView.ts  Pure reducer: host messages -> what the companion shows.
  connection.ts     The actual TCP socket wiring. NEEDS REAL-DEVICE TESTING.

app/          The React Native app (single app, both roles).
  App.tsx     Role picker + host screen + companion screen.
  ocr.ts      On-device text recognition wiring. NEEDS REAL-DEVICE TESTING.
  voice.ts    On-device voice commands (same as the earlier project).
  assets/     Local card databases (small samples included; see tools/).

tools/
  build_local_db.py   Run once to download full card data (name/type/hp/atk/ability
                       only — no images, no fingerprinting needed anymore).
  test_*.ts           The full test suite. Run with: npx tsc -p . && node dist/tools/<name>.js
```

## What's tested vs. what needs your phones

**Fully tested (you can verify this yourself, no phone needed):**
- The game engine — combat, traps, field spells, monster effects, type advantage
  (`test_engine.ts`)
- OCR text matching — handles misreads, rejects unknown names rather than guessing wrong
  (`test_cardMatch.ts`)
- Temporal stability — a hand passing over the table doesn't break tracking
  (`test_tracker.ts`)
- The full host→companion message protocol, simulated end-to-end including a 5-round
  match with HP staying perfectly in sync (`test_protocol.ts`)

Run them all:
```bash
npm install
npx tsc -p .
for f in test_engine test_cardMatch test_tracker test_protocol; do node dist/tools/$f.js; done
```

**Needs real devices to verify (can't be tested in a sandboxed environment):**
- `net/connection.ts` — the actual TCP socket connecting two phones. The message
  *content* is proven correct; the *transport* needs your actual phones and Wi-Fi.
- `app/ocr.ts` — real OCR accuracy against your actual physical cards, lighting, and
  camera. The matching *logic* that consumes OCR output is proven correct; the *raw
  recognition quality* against a real trading card can only be judged by trying it.

This is an honest split: everything that's pure logic is tested and works. Everything
that touches a camera, microphone, or network socket needs your hands and your phones —
no way around that from here.

## Setup

1. **Build your card database** (once, on a computer with internet):
   ```bash
   cd tools
   pip install requests
   python build_local_db.py --game pokemon --limit 500
   python build_local_db.py --game yugioh --limit 500
   python build_local_db.py --game magic --limit 500
   ```
   Copy the output files into `app/assets/` (small samples are already there so the app
   runs out of the box — swap in the full files for real play).

2. **Create the Expo app and drop these files in:**
   ```bash
   npx create-expo-app@latest card-companion --template blank-typescript
   cd card-companion
   npx expo install expo-camera expo-speech expo-speech-recognition react-native-tcp-socket
   npm install react-native-vision-camera-text-recognition   # or your chosen OCR lib
   # copy engine/, net/, app/ from this project into the new one
   ```

3. **Wire the two stubs** (both clearly marked in the files):
   - `app/ocr.ts` → `runNativeOcr()` — call your installed OCR library.
   - `net/connection.ts` → `myLocalIp()` — wire to `expo-network`.

4. **Dev build both phones** (voice + camera + sockets are native modules, so Expo Go
   alone won't run this):
   ```bash
   npx expo run:ios      # or run:android
   ```

5. **Play:** open the app on both phones, pick "table phone" on one and "scoreboard" on
   the other, connect them (host shows its IP, companion types it in once), then tap
   **Start auto-play**. Point Phone A at the table and play normally — say "attack" or
   "defend" any time.

## Known limits, stated plainly

- **Pokémon ex/EX and reprints**: the local database keeps every printing — including
  both the classic 2003–07 "EX" era and the modern 2023+ "ex" era, which collapse to the
  same text if you're not careful (an earlier version of this project had exactly that
  bug — fixed, see `test_cardMatchDupes.ts`). For two *different prints of the
  identically-named, identically-cased* card (e.g. two different sets both simply called
  "Charizard"), the companion's close-up scan also reads the printed HP number as a
  second signal to disambiguate — see `extractHpHint` / `test_hpHint.ts`. This only
  applies to the close-up scan (one card, full text visible); the host's continuous
  wide-table scan stays name-only, since correlating which HP number on a busy table
  photo belongs to which of several cards is a materially harder vision problem not
  worth conflating with this fix. If no HP is legible, matching falls back to *a* valid
  print rather than losing data — just not guaranteed to be the exact physical copy.
- **Set (face-down) cards**: OCR can't read a card back — there's no text to see. The
  engine treats "a card-shaped thing is here but nothing readable" as a possible set
  card; if you want firmer face-down detection, the earlier project's contour-detection
  code (`card_detect.py` in the old backend) can be ported in as a supplement to OCR.
- **First connection**: typing an IP address once isn't as smooth as true zero-touch
  pairing. The code is structured so swapping in automatic discovery
  (`react-native-zeroconf`) later only touches `connection.ts`.
- **OCR accuracy on real cards** is the one genuine unknown left — stylized fonts, glare,
  and low light will matter. Worth testing early with a handful of your actual cards
  before assuming full-set accuracy.
