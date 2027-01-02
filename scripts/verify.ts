// Checks that every quoted phrase is still on the page it cites.
//
//   node scripts/verify.ts                  every quote
//   node scripts/verify.ts --diff origin/main   only quotes added since that ref
//   node scripts/verify.ts --report out.md  also write a Markdown report
//
// Exit 1 when a page answered but no longer carries its phrase. A page that
// refused us (403, timeout, JS-only) is listed separately and does not fail
// the run: that says nothing about the claim.

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { parse } from "yaml";
import { load } from "../src/lib/data.ts";
import { fetchText, normalise, phrase, pool } from "./lib/text.ts";

interface Quote {
  where: string;
  source: string;
  evidence: string;
  /** The page needs a browser, so a phrase missing from the fetched text says nothing. */
  browser?: boolean;
}

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const { data, problems } = load();
if (problems.length) {
  console.error("run `npm run validate` first");
  process.exit(1);
}

let quotes: Quote[] = [
  ...data.events.filter((e) => e.evidence).map((e) => ({ where: `event ${e.id}`, source: e.source, evidence: e.evidence! })),
  ...data.series.flatMap((s) => s.points.map((p) => ({ where: `series ${s.id} ${p.date}`, source: p.source, evidence: p.evidence }))),
  ...data.matrix.cells.map((c) => ({ where: `matrix ${c.client}/${c.capability}`, source: c.source, evidence: c.evidence })),
  ...data.agents.makers.filter((m) => m.country).map((m) => ({ where: `maker ${m.id}`, source: m.source!, evidence: m.evidence!, browser: m.browser })),
  ...data.agents.agents.flatMap((a) => a.plans.map((pl) => ({ where: `agent ${a.id}/${pl.name}`, source: pl.source, evidence: pl.evidence, browser: pl.browser }))),
  ...data.evaluations.map((e) => ({ where: `evaluation ${e.id}`, source: e.source, evidence: e.evidence })),
  ...data.map.relations.flatMap((r) => [r, ...r.also].map((q) => ({ where: `relation ${r.from} > ${r.to}`, source: q.source, evidence: q.evidence }))),
  ...data.agents.agents.filter((a) => a.note?.evidence).map((a) => ({ where: `agent ${a.id} note`, source: a.note!.source!, evidence: a.note!.evidence! })),
];

const ref = flag("--diff");
if (ref) {
  const old = new Set<string>();
  const files = execFileSync("git", ["ls-tree", "-r", "--name-only", ref, "data/"], { encoding: "utf8" }).split("\n").filter((f) => f.endsWith(".yaml"));
  // A plan in agents.yaml without its own source uses its agent's.
  const walk = (v: unknown, outer?: string): void => {
    if (Array.isArray(v)) v.forEach((x) => walk(x, outer));
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      const source = typeof o.source === "string" ? o.source : outer;
      if (source && typeof o.evidence === "string") old.add(`${source}\n${o.evidence}`);
      Object.values(o).forEach((x) => walk(x, source));
    }
  };
  for (const f of files) walk(parse(execFileSync("git", ["show", `${ref}:${f}`], { encoding: "utf8" })));
  quotes = quotes.filter((q) => !old.has(`${q.source}\n${q.evidence}`));
}

const urls = [...new Set(quotes.map((q) => q.source))];
console.log(`checking ${quotes.length} quote(s) on ${urls.length} page(s)`);
const pages = new Map(
  await pool(urls, 6, async (u) => [u, await fetchText(u)] as const),
);

const missing: Quote[] = [];
const unreachable: (Quote & { why: string })[] = [];
for (const q of quotes) {
  const page = pages.get(q.source)!;
  if (!page.ok) {
    unreachable.push({ ...q, why: page.error ?? `HTTP ${page.status}` });
    continue;
  }
  if (normalise(page.text).includes(phrase(q.evidence))) continue;
  if (q.browser) unreachable.push({ ...q, why: "needs a browser" });
  else missing.push(q);
}

const lines: string[] = [];
lines.push(`Checked ${quotes.length} quote(s) on ${urls.length} page(s).`, "");
if (missing.length) {
  lines.push(`## Phrase no longer on the page (${missing.length})`, "");
  for (const q of missing) lines.push(`- ${q.where}: <${q.source}>`, `  > ${q.evidence}`);
  lines.push("");
}
if (unreachable.length) {
  lines.push(`## Page did not answer (${unreachable.length})`, "", "These need a look in a browser; they do not fail the check.", "");
  for (const q of unreachable) lines.push(`- ${q.where}: <${q.source}> (${q.why})`);
  lines.push("");
}
if (!missing.length && !unreachable.length) lines.push("Every phrase was found.");

const report = lines.join("\n");
console.log(report);
const out = flag("--report");
if (out) writeFileSync(out, report + "\n");
process.exit(missing.length ? 1 : 0);
