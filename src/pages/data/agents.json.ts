// The agents table as JSON, prices and sources included.
import type { APIRoute } from "astro";
import { strata } from "../../lib/data.ts";

export const GET: APIRoute = () => {
  const { checked, agents } = strata().agents;
  return new Response(JSON.stringify({ license: "MIT, see LICENSE in github.com/0-draft/ai-timeline", checked, count: agents.length, agents }, null, 1), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
