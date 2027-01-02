// The yearly rankings as JSON, with every evaluation they are computed from.
import type { APIRoute } from "astro";
import { strata } from "../../lib/data.ts";

export const GET: APIRoute = () => {
  const { rankings, rated, evaluations } = strata();
  const years = rankings.map((r) => ({ ...r, evaluations: r.evaluations.map((e) => e.id) }));
  return new Response(JSON.stringify({ license: "MIT, see LICENSE in github.com/0-draft/ai-timeline", rankings: years, evaluations, agents: rated }, null, 1), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
