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

Add the product to `agents` in `data/agents.yaml`, its maker to `makers` if it is new, and a logo named after the product's `id` to `src/assets/logos/` (SVG, or PNG 96 px wide). The comment at the top of the file explains the fields. Each price and each country needs a source and a phrase copied from it. Products sold on one subscription share a row.

If a page shows prices only to a browser, or changes its text between requests, quote what the browser shows and set `browser: true`. If it needs a login or blocks scripts, use `unread` and leave `plans` empty.

## Ranking a year

`data/rankings.yaml` is opinion, and the page says so. The facts in each reason are not: they must come from the entries listed under it, dated that year. If the entry is missing, add it first. Use the same `key` for the same agent in every year, so the chart can join its places.

## Layout

```text
data/events/       one YAML file per track
data/series.yaml   numeric series for /numbers/
data/matrix.yaml   client support table for /matrix/
data/agents.yaml   AI agents, makers and prices for /agents/
data/rankings.yaml this site's yearly ranking of agents for /rankings/
data/notes.yaml    margin notes on the timeline, one per quarter at most
data/sources.yaml  feeds the weekly collector reads
scripts/           validate, verify, collect, and the weekly draft step
scripts/mark.mjs   redraws the wordmark and favicon from Source Serif 4 (not part of the build)
src/               the Astro site
```
