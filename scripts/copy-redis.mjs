// Copies every Hub key from the old Redis to the new one. Run: node scripts/copy-redis.mjs --dry   (then without --dry)
// It asks for the two tokens; typing is hidden and nothing is saved.
import { Redis } from "@upstash/redis";
import readline from "node:readline";
const OLD_URL = "https://novel-turkey-241224.upstash.io";
const NEW_URL = "https://sweeping-sheepdog-131692.upstash.io";
function ask(q) {
  return new Promise((res) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (t) => { if (t.includes(q)) process.stdout.write(t); };
    rl.question(q, (a) => { rl.close(); process.stdout.write("\n"); res(a.trim().replace(/^['"]|['"]$/g, "")); });
  });
}
const OLD_TOKEN = await ask("Paste the OLD token (KV_REST_API_TOKEN) and press Return: ");
const NEW_TOKEN = await ask("Paste the NEW token (KV_REST_API_TOKEN) and press Return: ");
if (!OLD_TOKEN || !NEW_TOKEN) { console.error("Both tokens are needed."); process.exit(1); }
const dry = process.argv.includes("--dry");
const a = new Redis({ url: OLD_URL, token: OLD_TOKEN, automaticDeserialization: false });
const b = new Redis({ url: NEW_URL, token: NEW_TOKEN, automaticDeserialization: false });
let cursor = "0", n = 0, skipped = 0;
do {
  const [next, keys] = await a.scan(cursor, { match: "hub:*", count: 200 });
  cursor = String(next);
  for (const k of keys) {
    const type = await a.type(k);
    if (type !== "string") { console.log(`skip ${k} (${type})`); skipped++; continue; }
    const v = await a.get(k);
    if (!dry) await b.set(k, v);
    console.log(`${dry ? "would copy" : "copied"} ${k} (${String(v).length} chars)`);
    n++;
  }
} while (cursor !== "0");
console.log(`${dry ? "Would copy" : "Copied"} ${n} keys, skipped ${skipped}.`);
