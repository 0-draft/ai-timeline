# Adding an entry

Append to `data/events/<track>.yaml`:

```yaml
- date: 2025-06-18
  track: agent-auth
  kind: spec
  subject: mcp-spec
  title_en: MCP spec 2025-06-18 makes MCP servers OAuth resource servers
  title_ja: MCP 仕様 2025-06-18 で MCP サーバーが OAuth のリソースサーバーになる
  summary_en: One or two sentences on what changed.
  summary_ja: 同じ内容を日本語で。
  source: https://modelcontextprotocol.io/specification/2025-06-18/changelog
  evidence: "5 to 20 words copied exactly from the source page"
  tags: [oauth, rfc9728]
  context_en: Optional. Why it mattered or how it connects, in at most two sentences.
  context_ja: 任意。同じ内容を日本語で。
```

`context_en`/`context_ja` may only say what the source page or other entries in `data/` show: what changed from before, what a later entry records as following, or a detail from the source that explains its weight. No forecasts.

`npm run validate` lists the allowed `kind` values per track. A pull request runs `verify.ts --diff` on the quotes it adds.

## Adding an agent

A product gets a row when all three hold:

1. It is an agent, or a tool for building agents: it takes a goal and carries out several steps with tools. A chatbot, a model, a gateway or a workflow engine is not.
2. People can start using it today, and an official page says what it is.
3. A company sells or publishes it, or its public repository has at least 1,000 GitHub stars.

When an outside list names something that does not qualify, or that closed or merged, put it in `data/agents-skipped.yaml` with the reason. `scripts/coverage.ts` reads outside lists of agents each week and reports every name that is in neither file. If a list writes a name differently, add that spelling to `also`.

Add the product to `agents` in `data/agents.yaml`, its maker to `makers` if it is new, and a logo named after the product's `id` to `src/assets/logos/` (SVG, or PNG 96 px wide). The comment at the top of the file explains the fields. Each price and each country needs a source and a phrase copied from it. Products sold on one subscription share a row.

If a page shows prices only to a browser, or changes its text between requests, quote what the browser shows and set `browser: true`. If it needs a login or blocks scripts, use `unread` and leave `plans` empty.

## Adding a relation

`/agents/map/` is drawn from `data/relations.yaml`. The comment at the top of the file explains the four kinds and which way each arrow points.

- A relation needs a page that states it, best from one of the two sides, and a phrase copied from it. Say what the page says: "agreed to buy" is not "bought".
- `from` and `to` are ids from `data/agents.yaml`. Anything without a row there, such as a parent company or a closed product, goes under `nodes` with a name and a logo.
- Two things get one relation at most. Pick the kind that matters more and put the rest in the sentence.
- When a deal is undone, set `ended: true` and say when. Do not delete it.
- Leave out plain integrations.

The positions are worked out at build time by `src/lib/map.ts`. Nothing is placed by hand.

## Ranking a year

Nobody sets a place by hand. `src/lib/ranking.ts` works the places out from `data/evaluations.yaml`, so ranking a year means adding that year's evaluations. Places follow the average share an agent takes against each rival, so the size of a lead counts. If the method changes, say on the page what changed, when, and which first places it moved.

- Use a survey or benchmark run by someone other than the makers of the agents it compares, or one where the maker is only one of many rated. It must rate at least two agents on the same question. Boards that makers fill with their own runs, such as SWE-bench, do not count.
- Copy every figure for an agent listed under `agents`, good or bad. Skip write-in answers: nobody else had the option.
- More has to be better. Leave out measures where a lower figure wins, such as cost or time.
- One question is one evaluation. A survey that asks what people use and what they like gives two.
- Put it under the year its answers or results are from. If the figures are not in the page text, say where they are in `note_en`/`note_ja`. When the publisher shares the raw answers but prints only some of the shares, count them all from the raw answers in one way and say so; do not mix the two.
- Add an evaluation because it meets these rules, never for what it does to the order. Check the year's other known surveys before you stop.
- Keep the same `key` for a product that was renamed and put the old name in `names`.

## Layout

```text
data/events/       one YAML file per track
data/series.yaml   numeric series for /numbers/
data/matrix.yaml   client support table for /matrix/
data/agents.yaml   AI agents, makers and prices for /agents/
data/agents-skipped.yaml agents left out of /agents/, with the reason
data/relations.yaml who bought, built on, runs inside or left for whom, for /agents/map/
data/evaluations.yaml surveys and benchmarks /rankings/ is computed from
data/notes.yaml    margin notes on the timeline, one per quarter at most
data/sources.yaml  feeds the weekly collector reads
scripts/           validate, verify, collect, and the weekly draft step
scripts/mark.mjs   redraws the wordmark and favicon from Source Serif 4 (not part of the build)
src/               the Astro site
```
