// The yearly rankings as JSON, with the ids of the entries behind each place.
import type { APIRoute } from "astro";
import { strata } from "../../lib/data.ts";

export const GET: APIRoute = () => {
  const rankings = strata().rankings.map((y) => ({ ...y, ranks: y.ranks.map((r, i) => ({ rank: i + 1, ...r, entries: r.entries.map((e) => e.id) })) }));
  return new Response(JSON.stringify({ license: "MIT, see LICENSE in github.com/0-draft/ai-timeline", note: "This site's own opinion", rankings }, null, 1), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
