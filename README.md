<img src="assets/logo.png" alt="A rabbit staring at a big red pocket watch" width="150" align="right">

# AI timeline

A dated record of AI products, how people use them, their security incidents, and how agents authenticate and get authorized. Each entry has a source and a phrase quoted from it. New entries are added every week.

**Site: <https://0-draft.github.io/ai-timeline/>** ([日本語](https://0-draft.github.io/ai-timeline/ja/)). README: [日本語](README.ja.md)

The site also has a [list of AI agents with their use, maker, country and price](https://0-draft.github.io/ai-timeline/agents/) ([JSON](https://0-draft.github.io/ai-timeline/data/agents.json)), [a map of who bought, forked or runs inside whom](https://0-draft.github.io/ai-timeline/agents/map/) ([JSON](https://0-draft.github.io/ai-timeline/data/relations.json)), [a yearly ranking of coding agents by outside surveys and benchmarks](https://0-draft.github.io/ai-timeline/rankings/) ([JSON](https://0-draft.github.io/ai-timeline/data/rankings.json)), a [table of which AI clients support remote MCP servers, OAuth, DCR and CIMD](https://0-draft.github.io/ai-timeline/matrix/), a [page of published figures](https://0-draft.github.io/ai-timeline/numbers/), and one page per week. All entries are available as [JSON](https://0-draft.github.io/ai-timeline/data/events.json), [CSV](https://0-draft.github.io/ai-timeline/data/events.csv) and an [Atom feed](https://0-draft.github.io/ai-timeline/feed.xml).

## Tracks

| Track      | What goes in                                                                      |
| ---------- | --------------------------------------------------------------------------------- |
| agent-auth | MCP authorization, A2A, IETF and OpenID work on agents, vendor agent identity     |
| products   | Model and product launches that changed what an assistant or agent can do         |
| usage      | Published surveys and usage reports                                               |
| security   | Incidents, CVEs, research and defenses in AI products and agent tooling           |

## How entries are checked

Claude drafts the weekly entries from the feeds in `data/sources.yaml`. A script drops any entry whose quote is not on the source page, and a person reads the sources before merging. Every quote is checked again each Sunday.

[docs/upkeep.md](docs/upkeep.md) lists the workflows, the secret they need, and what a person does each week and quarter.

## Run locally

```bash
npm ci
npm run validate          # schema check of data/
npm run build             # validate + static build into dist/
npm run preview           # serve dist/ at /ai-timeline/
node scripts/verify.ts    # fetch every source and check its quote
```

## Contributing

To add an entry, follow [docs/entries.md](docs/entries.md). To report a wrong date, quote or summary, [open an issue](https://github.com/0-draft/ai-timeline/issues) with the source.

## License

[MIT](LICENSE)
