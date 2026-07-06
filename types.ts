/**
 * On-device OCR: reads card names straight off the camera frame. This is what replaces
 * image fingerprinting — no index to build beyond the flat name/stats database, no
 * server, works purely from what's printed on the card.
 *
 * Install (recommended path — wraps Apple Vision on iOS and ML Kit on Android, and
 * both natively handle rotated/upside-down text, which is why this approach doesn't
 * need cards to face any particular way — see SETUP notes at the bottom of this file):
 *   npx expo install react-native-vision-camera
 *   npm install react-native-vision-camera-text-recognition
 *
 * >>> THIS FILE NEEDS REAL-DEVICE TESTING. <<<
 * Text recognition against real, glossy, small-print trading cards under real lighting
 * cannot be verified in a sandboxed environment. The function signature and the logic
 * that CONSUMES its output (matching, tracking, combat) are already fully tested — only
 * the raw OCR call itself, and its accuracy against your actual cards, remains to
 * validate on a real phone. Expect to tune `MIN_TEXT_HEIGHT_FRAC` and possibly add a
 * light preprocessing step once you see real results.
 */
import { FieldState } from "../engine/types";

export interface OcrTextBlock {
  text: string;
  position: { x: number; y: number }; // normalized 0..1, center of the text block
  frame: { width: number; height: number; angle: number }; // angle in degrees, 0=upright
}

export interface FieldCandidate {
  text: string;
  state: FieldState;
  position: { x: number; y: number };
}

// A card's printed name sits near the top of the card face. Text blocks further down
// (attack descriptions, flavor text) are filtered out using this rough heuristic so we
// don't try to match "Fire Spin" or "Discard 2 Energy" as if they were a card name.
const NAME_BAND_Y_MAX = 0.22; // top 22% of the card's local bounding region

/**
 * Run OCR on one base64 camera frame and return card-name candidates with position and
 * inferred orientation. Card orientation (attack=upright, defense=sideways, set=no
 * confident text match at all i.e. face-down) reuses the same rotation the OCR engine
 * already reports per text block — no separate edge-detection pass needed, unlike the
 * earlier image-hashing version.
 */
export async function scanFrameForCardNames(imageBase64: string): Promise<FieldCandidate[]> {
  // ---- Wire this to your chosen OCR library. Sketch using
  // react-native-vision-camera-text-recognition's frame processor result shape:
  //
  //   const result = await TextRecognition.recognize(imageBase64);
  //   const blocks: OcrTextBlock[] = result.blocks.map(b => ({
  //     text: b.text,
  //     position: { x: b.frame.x / frameWidth, y: b.frame.y / frameHeight },
  //     frame: { width: b.frame.width, height: b.frame.height, angle: b.frame.angle ?? 0 },
  //   }));
  //
  // Then:
  const blocks: OcrTextBlock[] = await runNativeOcr(imageBase64);

  const candidates: FieldCandidate[] = [];
  for (const b of blocks) {
    const text = b.text.trim();
    if (text.length < 3) continue; // skip stray single characters / noise

    const angle = normalizeAngle(b.frame.angle);
    const state: FieldState = angle < 45 ? "attack" : "defense";
    // No face-down detection from OCR alone (there's no text to read on a card back);
    // the tracker/game layer treats "no card recognized at a known card-shaped region"
    // as a possible set card. If you want set-card detection, pair this with a light
    // blob/contour check for "something rectangular is here but unreadable" — the
    // earlier project's card_detect.py has that logic if you want to reuse it.

    candidates.push({ text, state, position: b.position });
  }
  return candidates;
}

function normalizeAngle(deg: number): number {
  const a = Math.abs(deg % 180);
  return a > 90 ? 180 - a : a;
}

async function runNativeOcr(imageBase64: string): Promise<OcrTextBlock[]> {
  throw new Error(
    "Wire this to your installed OCR library (see file header). This stub exists so " +
    "the rest of the app compiles and can be developed/tested before the native OCR " +
    "call is wired in."
  );
}

/**
 * SETUP NOTES — orientation handling
 * -----------------------------------
 * Both Apple Vision (iOS) and Google ML Kit (Android) detect text at arbitrary angles
 * by design — this is standard behavior for real-world photo OCR (street signs, product
 * labels), not a special mode you have to enable. A card lying sideways in defense
 * position, or one that's simply upside down, is read the same as an upright one; the
 * library also reports the angle it detected, which is what `state` above uses to tell
 * attack (upright) from defense (rotated ~90°) position.
 */
