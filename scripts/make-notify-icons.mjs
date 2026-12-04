// Draws the picture shown beside each kind of desktop notification: a soft tinted square with one glyph, in the Hub's status colours.
// Run with: node scripts/make-notify-icons.mjs   (writes public/brand/notify/<kind>.png)
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const TONES = {
  bad: ["#f7dbd4", "#8a3734"], ok: ["#d6f5de", "#0f2e21"], info: ["#ededfd", "#3f4d94"], warn: ["#f9e8d2", "#854813"], brand: ["#d6f5de", "#08794a"],
};
// Same 24 x 24 stroke glyphs the app uses (components/ui/Icon.tsx), plus a lock-open.
const KINDS = {
  blocked: ["bad", '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>'],
  unblocked: ["ok", '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.600-2"/>'],
  "review-request": ["info", '<path d="M21 12a8 8 0 0 1-11.600 7.100L4 20l1-4.600A8 8 0 1 1 21 12Z"/>'],
  "new-version": ["info", '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>'],
  added: ["brand", '<path d="M12 5v14M5 12h14"/>'],
  approved: ["ok", '<circle cx="12" cy="12" r="9"/><path d="m8 12.500 2.800 2.800L16 9.800"/>'],
  changes: ["warn", '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.320a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>'],
};

mkdirSync("public/brand/notify", { recursive: true });
for (const [kind, [tone, glyph]] of Object.entries(KINDS)) {
  const [bg, fg] = TONES[tone];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" rx="56" fill="${bg}"/><g transform="translate(64 64) scale(5.333)" fill="none" stroke="${fg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${glyph}</g></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(`public/brand/notify/${kind}.png`);
}
console.log("wrote", Object.keys(KINDS).length, "icons");
