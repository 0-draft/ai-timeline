# Upkeep

What runs by itself, and what a person (or Claude Code in this repo) has to do.

## Automatic

| When            | Workflow             | What it does                                                                                   |
| --------------- | -------------------- | ---------------------------------------------------------------------------------------------- |
| Monday 06:00    | `weekly-entries.yml` | Collects feed items, Claude sorts them into events, support-table cells and series points, opens a draft PR, then dispatches the PR checks and the Claude review on it |
| Monday 09:00    | Dependabot           | Grouped PRs for npm packages and pinned actions                                                |
| Every PR        | `pr-checks.yml`      | Schema, type check, build, and `verify.ts --diff` on the quotes the PR adds                    |
| Every PR        | `claude-review.yml`  | Reads each changed entry against its source and the rules in `CLAUDE.md`; posts findings       |
| Sunday 04:40    | `verify-quotes.yml`  | Re-checks every quote; opens or updates the "Quotes no longer on their pages" issue            |
| Sunday 05:20    | `agent-coverage.yml` | Compares the agents table with the ACP registry, Artificial Analysis, Terminal-Bench and OpenRouter, and looks for missing product pages and closing or merger notices on them; opens, updates or closes the "Agents to add or update" issue |
| Push to main    | `deploy-pages.yml`   | Builds and deploys the site; also weekly so the current quarter moves on                       |

The weekly job needs a `CLAUDE_CODE_OAUTH_TOKEN` secret (`claude setup-token`) and "Allow GitHub Actions to create and approve pull requests" turned on in the repository settings.

## Each week

1. Open the "Entries for YYYY-Www" PR. Read the Claude review comments first.
2. Open every source. Check the date (publication, not last edit), the title, both summaries and both context lines. Fix wording on the branch.
3. Mark it ready and merge. The site deploys on merge.

If nothing in the PR is worth keeping, delete the entries on the branch and still merge the `data/seen.txt` change. Closing the PR without merging sends the same feed items back next week.

## When an issue opens from verify-quotes

For each quote listed, open the page. If the wording moved, copy the new phrase. If the page is gone, find the same statement on an archived or replacement page and change `source` too. If the claim itself no longer holds, leave the entry (it records what was said then) and say so in the summary.

## When "Agents to add or update" opens

- A name that is not here: apply the rule in [entries.md](entries.md#adding-an-agent), then add a row or a reason.
- A page that may announce a closing or merger: read it. Update the row (note, price, maker), or move it to `data/agents-skipped.yaml` if it is gone. If someone bought it, add that to `data/relations.yaml`. Then put the phrase in the row's `ending_checked` so it is not reported again.
- A list that could not be read: the site changed. Fix its pattern in `scripts/coverage.ts`, or replace the list.

## Each quarter

- Add a note for the quarter that just ended in `data/notes.yaml`, in English and Japanese. It may only say what the entries in that band show.
- Look at blank cells in `data/matrix.yaml` (the support table). Client release notes are the source; a cell with only a current docs page gets `date_precision: observed`.
- Check whether a new client or capability belongs in the table, and whether a series has a new annual value (Stack Overflow survey in summer, Pew, McKinsey/AI Index in spring).
- Re-read the prices in `data/agents.yaml` and set `checked` to the day you did. `verify.ts` catches a changed price only where its quote changed; open the entries with `browser: true` or `unread` by hand. The weekly check covers coding agents well and little else, because no machine-readable list of the others was found. Search by hand for new assistants, app builders, research, support, voice and business agents, and compare with the table.
- Re-read `data/relations.yaml`: deals that were announced and may have closed or fallen through, and buyers or forks of agents added since. Each tie in the file needs its sentence to still be true. See [entries.md](entries.md#adding-a-relation).
- Look at `data/sources.yaml`: a feed that returned nothing for three months may have moved; a place that supplied two one-off entries deserves a feed.

## Each January

- Look for evaluations of the year that just ended and add the missing ones to `data/evaluations.yaml`: Stack Overflow, JetBrains, The Pragmatic Engineer, State of AI, Artificial Analysis, Terminal-Bench. See [entries.md](entries.md#ranking-a-year).
- Benchmark pages change all year. Take the last figures of the year in the first days of January, and write the date in the note.

## Checks before pushing

```bash
npm ci && npm run validate && npm run check && npx astro build
node scripts/verify.ts --diff origin/main
```
