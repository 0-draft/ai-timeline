// Finds AI agents that outside lists name and this site does not.
//
//   node scripts/coverage.ts                 print what is missing
//   node scripts/coverage.ts --report out.md  also write a Markdown report
//
// Every name must be a row in data/agents.yaml (its id, name or `includes`) or an
// entry in data/agents-skipped.yaml, which says why it has no row. Exit 1 when one is
// neither. A list that did not answer, or came back shorter than it should, is reported
// and also fails: a check that read nothing must not look like a pass.

import { writeFileSync } from "node:fs";
import { load } from "../src/lib/data.ts";
import { agentKey } from "../src/lib/names.ts";
import { fetchText, pool } from "./lib/text.ts";

interface List {
  name: string;
  url: string;
  /** Fewer names than this means the page changed and the pattern no longer fits. */
  atLeast: number;
  read: (body: string) => string[];
}

const all = (body: string, re: RegExp) => Array.from(body.matchAll(re), (m) => m[1]);

const LISTS: List[] = [
  {
    name: "ACP registry",
    url: "https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json",
    atLeast: 20,
    read: (b) => JSON.parse(b).agents.map((a: { name: string }) => a.name),
  },
  {
    name: "Artificial Analysis, coding agents",
    url: "https://artificialanalysis.ai/agents/coding-agents",
    atLeast: 8,
    read: (b) => all(b, /"agentName":"([^"]+)","agentSlug"/g),
  },
  {
    name: "Terminal-Bench",
    url: "https://www.tbench.ai/",
    atLeast: 4,
    read: (b) => all(b, /"agent_display":\{[^}]*?"label":"([^"]+)"/g),
  },
  {
    // Further down the list are mostly one person's projects.
    name: "OpenRouter, ten most used coding apps",
    url: "https://openrouter.ai/apps/category/coding",
    atLeast: 10,
    read: (b) => all(b, /"ListItem","position":\d+,"name":"([^"]+)","item":"[^"]*\/apps\/(?!category\/)/g).slice(0, 10),
  },
];

/** The raw page: these lists sit in script data that fetchText would drop. */
async function raw(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; ai-timeline-bot/0.1; +https://github.com/0-draft/ai-timeline)" }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.text()).replaceAll('\\"', '"');
}

const { data, problems } = load();
if (problems.length) {
  console.error("run `npm run validate` first");
  process.exit(1);
}
const { agents, skipped } = data.agents;
const known = new Set([...agents.flatMap((a) => [a.id, a.name, ...a.includes, ...a.also]), ...skipped.flatMap((s) => [s.name, ...s.also])].map(agentKey));

const missing = new Map<string, { name: string; on: string[] }>();
const broken: string[] = [];
await Promise.all(
  LISTS.map(async (list) => {
    try {
      const names = [...new Set(list.read(await raw(list.url)))];
      if (names.length < list.atLeast) throw new Error(`only ${names.length} names found, expected ${list.atLeast} or more`);
      console.log(`${list.name}: ${names.length} names`);
      for (const name of names) {
        const key = agentKey(name);
        if (known.has(key)) continue;
        const seen = missing.get(key) ?? { name, on: [] };
        seen.on.push(`[${list.name}](${list.url})`);
        missing.set(key, seen);
      }
    } catch (e) {
      broken.push(`- [${list.name}](${list.url}): ${(e as Error).message}`);
    }
  }),
);

const lines: string[] = [];
if (missing.size) {
  lines.push(
    `## Named elsewhere, not here (${missing.size})`,
    "",
    "Add a row to `data/agents.yaml`, or an entry with a reason to `data/agents-skipped.yaml`. The rule for what gets a row is in `docs/entries.md`.",
    "",
    ...[...missing.values()].sort((a, b) => a.name.localeCompare(b.name)).map((m) => `- ${m.name}: ${m.on.join(", ")}`),
    "",
  );
}
if (broken.length) lines.push(`## Lists that could not be read (${broken.length})`, "", ...broken, "");

// A product page that announces a closing or a merger. Reported once per product: after a
// look, `ending_checked` in the row records the phrase that was seen.
const ENDING = /\b(?:is|are) (?:joining|shutting down|being discontinued|being sunset)\b|\b(?:has|have) (?:joined|been acquired by|been discontinued)\b|\bwill (?:shut down|be discontinued|be retired|no longer be available)\b|\bnow part of\b|\bpart of OpenAI\b/gi;
const ending: string[] = [];
const gone: string[] = [];
const unread: string[] = [];
await pool(agents, 8, async (a) => {
  const page = await fetchText(a.source);
  if (!page.ok) {
    const line = `- ${a.name}: <${a.source}> (${page.status ? `HTTP ${page.status}` : "no answer"})`;
    // A site known to refuse scripts may answer them with a 404 for a page that is there.
    const missing = (page.status === 404 || page.status === 410) && !a.unread;
    (missing ? gone : unread).push(line);
    return;
  }
  const text = page.text.replace(/\s+/g, " ");
  for (const m of text.matchAll(ENDING)) {
    const phrase = text.slice(Math.max(0, m.index - 50), m.index + m[0].length + 50).trim();
    if (a.endingChecked.some((p) => phrase.includes(p))) continue;
    ending.push(`- ${a.name}: "${phrase}" on <${a.source}>`);
  }
});
if (gone.length) lines.push(`## Product pages that are gone (${gone.length})`, "", "The product may have closed, or its page moved.", "", ...gone, "");
if (ending.length) lines.push(`## May be closing or merging (${ending.length})`, "", "Read the page. Update the row, or add the phrase to its `ending_checked` if it is about something else.", "", ...ending, "");

// Some vendors refuse scripts, so a few unread pages are normal. Many mean the check saw nothing.
if (unread.length > agents.length / 5) lines.push(`## Too many product pages could not be read (${unread.length} of ${agents.length})`, "", ...unread, "");
else if (unread.length) console.log(`not read, ${unread.length} of ${agents.length} product pages:\n${unread.join("\n")}\n`);

const report = lines.join("\n") || "Every agent on the lists is a row or has a reason.";
console.log(report);
const i = process.argv.indexOf("--report");
if (i > 0) writeFileSync(process.argv[i + 1], report + "\n");
process.exit(lines.length ? 1 : 0);
