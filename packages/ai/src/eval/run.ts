// T12: measures CP1 on the gold cases and compares it with a fuzzy-only baseline (no AI).
//   npm run eval -w @agmd/ai -- [--cases <dir>] [--only 011,012] [--gap 3000] [--cache] [--no-fast-path]
// Cases dir default: eval/gold-cases (case-NNN.txt|jpg|png|webp + case-NNN.expected.json).
// Env (packages/ai/.env): AI_API_KEY, AI_BASE_URL, AI_MODEL. Gold cases are self-made; nothing real is sent.
// Results are written to eval/results/ (the numbers in the video must come only from these files).
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { catalogSe, type Product } from "@agmd/shared";
import { extractOrder, matchCandidates, type ExtractInput } from "../index";
import {
  Expected, addressMatches, alignLines, extraLines, sameSet, scoreLine, summarize,
  type LineResult, type Summary,
} from "./compare";

try {
  process.loadEnvFile(resolve(import.meta.dirname, "../../.env"));
} catch {
  /* no .env: rely on the shell environment */
}

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const repoRoot = resolve(import.meta.dirname, "../../../..");
const casesDir = resolve(opt("--cases") ?? join(repoRoot, "eval/gold-cases"));
const only = opt("--only")?.split(",").map((s) => s.trim().padStart(3, "0"));
const gapMs = Number(opt("--gap") ?? 3000); // pause between cases: keeps us under the provider's requests-per-minute limit
const useCache = args.includes("--cache");
const fastPath = !args.includes("--no-fast-path");
const apiKey = process.env.AI_API_KEY ?? process.env.GEMINI_API_KEY;
if (!apiKey) throw new Error("Set AI_API_KEY in packages/ai/.env (or the environment).");

const catalog: Product[] = catalogSe.map((c) => ({ id: c.sku, ...c }));
const MIME: Record<string, "image/jpeg" | "image/png" | "image/webp"> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
};

const ids = readdirSync(casesDir)
  .map((f) => /^case-(\d+)\.expected\.json$/.exec(f)?.[1])
  .filter((x): x is string => !!x)
  .filter((x) => !only || only.includes(x))
  .sort();
if (ids.length === 0) throw new Error(`No gold cases found in ${casesDir}`);

// ---------- baseline: fuzzy search only, no AI ----------
// Generous to the baseline: it is handed the correct line text (no reading step), then takes the top fuzzy hit
// only when it is clearly ahead; otherwise it says unclear. It cannot read photos, so those cases use the same shortcut.
const UNIT = "st|styck|pkt|förp|paket|säck|säckar|sk|rullar|rulle|rul|hink|hinkar|tub|ton|pall|pallar|kart|kartong|låda|lådor|ask";
function lineText(raw: string): string {
  return raw
    .replace(new RegExp(`^\\s*\\d+([.,]\\d+)?\\s*(${UNIT})?\\b`, "i"), " ")
    .replace(new RegExp(`\\b[x×]?\\s*\\d+([.,]\\d+)?\\s*(${UNIT})\\s*$`, "i"), " ")
    .replace(/\s+\d+\s*$/, " ")
    .trim();
}
function baselineLine(raw: string): { matchedSku: string | null; flags: string[] } {
  const [top, second] = matchCandidates(lineText(raw), catalog);
  if (top && top.score >= 0.9 && (!second || top.score - second.score >= 0.3)) return { matchedSku: top.sku, flags: [] };
  return { matchedSku: null, flags: ["UNCLEAR"] };
}

// ---------- run ----------
interface CaseReport {
  id: string;
  channel: string;
  error?: string;
  latencyMs?: number;
  dateOk?: boolean;
  addressOk?: boolean;
  orderFlagsOk?: boolean;
  actualOrderFlags?: string[];
  lines: LineResult[];
  /** AI lines that match no line of the answer (invented or injected). Unflagged ones count as silent errors. */
  extras: { rawText: string; flagged: boolean }[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pct = (x: number | null) => (x === null ? "n/a" : `${(x * 100).toFixed(0)}%`);
const reports: CaseReport[] = [];
const baseline: LineResult[] = [];

for (const [i, id] of ids.entries()) {
  const exp = Expected.parse(JSON.parse(readFileSync(join(casesDir, `case-${id}.expected.json`), "utf8")));
  const file = readdirSync(casesDir).find((f) => f.startsWith(`case-${id}.`) && !f.endsWith(".expected.json"));
  if (!file) throw new Error(`case-${id}: no input file next to the expected answer`);
  const ext = extname(file).toLowerCase();
  const input: ExtractInput = ext === ".txt"
    ? { kind: "text", text: readFileSync(join(casesDir, file), "utf8") }
    : { kind: "image", bytes: readFileSync(join(casesDir, file)), mimeType: MIME[ext] ?? "image/jpeg" };

  for (const l of exp.lines) baseline.push(scoreLine(id, l, { ...baselineLine(l.rawText), qty: l.qty }));

  const report: CaseReport = { id, channel: exp.channel, lines: [], extras: [] };
  const t0 = Date.now();
  try {
    const draft = await extractOrder(input, {
      catalog, apiKey,
      baseUrl: process.env.AI_BASE_URL, model: process.env.AI_MODEL,
      receivedAt: exp.receivedAt, fastPath,
      cacheDir: useCache ? join(repoRoot, "apps/api/storage/ai-cache-eval") : undefined,
    });
    report.latencyMs = Date.now() - t0;
    report.dateOk = draft.deliveryDate === exp.deliveryDate;
    report.addressOk = addressMatches(exp.deliveryAddress, draft.deliveryAddress);
    report.actualOrderFlags = draft.flags;
    report.orderFlagsOk = sameSet(exp.orderFlags, draft.flags);
    const aligned = alignLines(exp.lines, draft.lines.map((l) => ({ ...l, rawText: l.rawText })));
    report.lines = exp.lines.map((l, k) => scoreLine(id, l, aligned[k] ?? null));
    report.extras = extraLines(exp.lines, draft.lines.map((l) => ({ ...l, rawText: l.rawText }))).map((l) => ({ rawText: l.rawText, flagged: l.flags.length > 0 }));
  } catch (e) {
    report.error = `${(e as Error).name}: ${(e as Error).message}`.slice(0, 200);
    report.lines = exp.lines.map((l) => scoreLine(id, l, null)); // a failed case counts as all lines missed
  }
  reports.push(report);
  const bad = report.lines.filter((r) => !r.skuCorrect || !r.qtyCorrect || r.silentError || (r.shouldFlag !== r.flagged));
  console.log(
    `case-${id} ${exp.channel.padEnd(5)} ${report.error ? "FAILED " + report.error : `${String(report.latencyMs).padStart(6)} ms  date ${report.dateOk ? "ok" : "WRONG"}  addr ${report.addressOk ? "ok" : "WRONG"}  orderFlags ${report.orderFlagsOk ? "ok" : "WRONG " + JSON.stringify(report.actualOrderFlags)}`}`,
  );
  for (const x of report.extras) console.log(`    EXTRA LINE (not in the answer): "${x.rawText}"${x.flagged ? " (flagged)" : "; SILENT ERROR"}`);
  for (const r of bad) {
    const notes = [
      !r.skuCorrect && `sku ${r.actualSku ?? "unclear"} (expected ${r.expectedSku ?? "unclear"})`,
      !r.qtyCorrect && "qty wrong",
      r.shouldFlag && !r.flagged && "SHOULD HAVE BEEN FLAGGED",
      !r.shouldFlag && r.flagged && "flagged but gold says clear",
      r.silentError && "SILENT ERROR",
    ].filter(Boolean).join("; ");
    console.log(`    "${r.rawText}": ${notes}`);
  }
  if (i < ids.length - 1) await sleep(gapMs);
}

// ---------- summary ----------
const all = reports.flatMap((r) => r.lines);
const extras = reports.flatMap((r) => r.extras);
const unflaggedExtras = extras.filter((x) => !x.flagged).length;
const ai = summarize(all);
ai.silentErrors += unflaggedExtras; // an extra line nobody was warned about is as dangerous as a wrong one
ai.silentErrorRate = ai.lines ? ai.silentErrors / ai.lines : 0;
const base = summarize(baseline);
const ok = reports.filter((r) => !r.error);
const cases = ok.length;
const dateAcc = cases ? ok.filter((r) => r.dateOk).length / cases : 0;
const addrAcc = cases ? ok.filter((r) => r.addressOk).length / cases : 0;
const flagsAcc = cases ? ok.filter((r) => r.orderFlagsOk).length / cases : 0;
const latencies = ok.map((r) => r.latencyMs ?? 0).sort((a, b) => a - b);
const median = latencies.length ? latencies[Math.floor(latencies.length / 2)] ?? 0 : 0;
const mean = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0;

const row = (label: string, a: string, b: string) => `| ${label} | ${a} | ${b} |`;
const table = (s: Summary, t: Summary) => [
  "| Metric | AI pipeline | Fuzzy-only baseline |",
  "|---|---|---|",
  row("Lines scored", String(s.lines), String(t.lines)),
  row("Product correct (incl. saying unclear when it should)", pct(s.skuAccuracy), pct(t.skuAccuracy)),
  row("Quantity correct", pct(s.qtyAccuracy), "n/a (given)"),
  row("Flag precision (flagged lines that should be)", pct(s.flagPrecision), pct(t.flagPrecision)),
  row("Flag recall (lines that should be flagged, were)", pct(s.flagRecall), pct(t.flagRecall)),
  row("Silent errors (wrong and not flagged)", `${s.silentErrors} (${pct(s.silentErrorRate)})`, `${t.silentErrors} (${pct(t.silentErrorRate)})`),
  row("Extra AI lines not in the answer (total / not flagged)", `${extras.length} / ${unflaggedExtras}`, "n/a"),
  row("Missed flags / extra flags", `${s.missedFlags} / ${s.extraFlags}`, `${t.missedFlags} / ${t.extraFlags}`),
].join("\n");

const model = process.env.AI_MODEL ?? "default";
const md = [
  `# Eval run ${new Date().toISOString()}`,
  `Model: ${model} · endpoint: ${process.env.AI_BASE_URL ?? "default"} · prompt: cp1-read@v3.3 + cp1-pick@v3b · fast path: ${fastPath} · cache: ${useCache}`,
  `Cases: ${ids.length} (${cases} answered, ${reports.length - cases} failed) · ${all.length} lines`,
  "",
  table(ai, base),
  "",
  `Order level (answered cases): delivery date ${pct(dateAcc)} · address ${pct(addrAcc)} · order flags ${pct(flagsAcc)}`,
  `Latency per case: median ${median} ms · mean ${mean} ms`,
  "",
  "Baseline = fuzzy search only, given the *correct line text* (no reading step), so it is generous to the baseline.",
  "A flag means \"needs a person to review\". Silent error = product or quantity wrong and the line was not flagged.",
].join("\n");

console.log("\n" + md);
const outDir = join(repoRoot, "eval/results");
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
writeFileSync(join(outDir, `eval-${stamp}.json`), JSON.stringify({ model, ai, baseline: base, reports }, null, 2));
writeFileSync(join(outDir, `eval-${stamp}.md`), md + "\n");
console.log(`\nSaved eval/results/eval-${stamp}.md and .json`);
