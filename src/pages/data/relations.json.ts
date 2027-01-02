// The ties on /agents/map/ as JSON.
import type { APIRoute } from "astro";
import { strata } from "../../lib/data.ts";

export const GET: APIRoute = () =>
  new Response(JSON.stringify({ license: "MIT, see LICENSE in github.com/0-draft/ai-timeline", ...strata().map }, null, 1), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
