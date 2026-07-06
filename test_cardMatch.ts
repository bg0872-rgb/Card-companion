# Card Battle Companion — How To Use It

This is source code, not a finished app yet — there's real assembly work before you can
play. Two phases: build it once on a computer, then set it up on your two phones.

## Reality check first

- Needs a computer to build the Expo app once (not to run the game — just to compile it).
- Needs Xcode (iPhone) or Android Studio (Android), or a free Expo EAS cloud build if
  you don't want to install either.
- Two things in the code are marked as stubs you must wire up: the real OCR call and
  the local IP lookup. Both are 2-4 lines each, clearly marked.
- Voice, camera, and networking are native features, so both phones need a "dev build"
  of the app — plain Expo Go won't run this.

Budget ~30-60 minutes the first time, mostly tool installation you only do once.

---

## 1. Build your card database (~10 min, on the computer)

```bash
cd companion/tools
pip install requests
python build_local_db.py --game pokemon --limit 500
python build_local_db.py --game yugioh --limit 500
python build_local_db.py --game magic --limit 500
```

Copy the output files into `companion/app/assets/`, replacing the small samples already
there (`cards_pokemon.json`, etc.).

## 2. Create the app and drop the code in (~10 min)

```bash
npx create-expo-app@latest card-companion --template blank-typescript
cd card-companion
npx expo install expo-camera expo-speech expo-speech-recognition expo-network react-native-tcp-socket
npm install react-native-vision-camera-text-recognition   # or your chosen OCR library

# copy this project's folders into the new app:
cp -r ../companion/engine ./
cp -r ../companion/net ./
cp -r ../companion/app/* ./   # overwrites the generated App.tsx with the real one
```

## 3. Wire the two stubs

- **`ocr.ts`** → find `runNativeOcr()` and replace it with a real call to your OCR
  library (the file has a working code sketch in a comment above it).
- **`connection.ts`** → find `myLocalIp()` and wire it to `expo-network`'s
  `getIpAddressAsync()` (also sketched in a comment there).

## 4. Dev-build both phones (~20-30 min first time)

```bash
npx expo run:ios       # needs a Mac + Xcode
# or
npx expo run:android   # needs Android Studio
```

No Mac/Android Studio? Use a cloud build instead:
```bash
npm i -g eas-cli
eas build --profile development --platform ios      # or android
```
Install the resulting build on the phone, then `npx expo start --dev-client`.

Do this once per phone (both need the same app installed).

## 5. Connect the two phones

1. Get both phones on the **same network** — either shared Wi-Fi, or turn on
   **Personal Hotspot** on one phone and have the other join it. Hotspot means no
   shared home Wi-Fi is needed at all, just cellular signal on the hosting phone.
2. Open the app on both. Pick a role on each:
   - **"📷 Table phone (host)"** — the one watching the cards.
   - **"📺 Scoreboard (companion)"** — the one showing HP/animations.
3. The host screen shows its IP address. Type that into the companion once to connect.

## 6. Play

- Point the host phone's camera at the table.
- Tap **Start auto-play** — it scans continuously; say "attack" or "defend" any time,
  no tapping needed.
- On the companion phone: manual **Attack/Defend** buttons work anytime (good for
  loud rooms), and **Scan a card close-up** lets either player hold up one card for a
  guaranteed-accurate read if the host's wide view ever misses something.
- Switch game mode (Pokémon/Magic/Yu-Gi-Oh) from the host screen.

---

## If something doesn't work

- **Companion stuck on "Looking for the table phone…"** — both phones must be on the
  exact same network (same Wi-Fi, or one phone's hotspot). Double-check the IP was
  typed correctly.
- **Voice button does nothing** — confirm you did a dev build (step 4), not Expo Go.
- **Cards not recognized** — good lighting, card held flat and close, plain background.
  Recognition accuracy against your real cards is the one thing that can only be judged
  by trying it — see the README's "Known limits" section.

Full architecture notes, what's tested vs. what needs your phones, and known limitations
are in `companion/README.md`.
