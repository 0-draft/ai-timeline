// Places of a year, worked out from the evaluations in data/evaluations.yaml.
//
// Every two agents are compared on the evaluations that rated both. In each one an
// agent takes its part of the two figures added up: 60 against 40 is 0.6, a tie is 0.5.
// Its share is the mean over those evaluations, then over all its rivals, so a wide
// lead counts for more than a narrow one. Percentages, head counts and benchmark points
// all turn into the same kind of number this way.

export const GROUPS = ["coding", "builder"] as const;
export type Group = (typeof GROUPS)[number];
export const EVALUATION_KINDS = ["used", "liked", "tested"] as const;
export type EvaluationKind = (typeof EVALUATION_KINDS)[number];

export interface RatedAgent {
  key: string;
  name: string;
  /** What it was called in a year, when that differs. */
  names: Record<string, string>;
  group: Group;
  logo?: string;
  /** Its row in data/agents.yaml. */
  agent?: string;
}

export interface Evaluation {
  id: string;
  year: number;
  kind: EvaluationKind;
  publisher: string;
  title: { en: string; ja: string };
  respondents?: number;
  unit: "%" | "people" | "points";
  source: string;
  evidence: string;
  note?: { en: string; ja: string };
  results: Record<string, number>;
  /** Agents whose value was read by eye off a chart. */
  approx: string[];
}

export interface Rank {
  /** Agents with the same score share a place. */
  place: number;
  key: string;
  name: string;
  logo: string;
  agent?: string;
  /** From 0 to 1; 0.5 is level with its rivals. Places follow this. */
  share: number;
  rivals: number;
  /** One line per evaluation that rated it: its figure, and its place among its group there. */
  results: { evaluation: string; value: number; place: number; of: number }[];
}

export interface YearRanking {
  year: number;
  group: Group;
  evaluations: Evaluation[];
  /** How many agents the evaluations rated, and how many were in enough of them. */
  rated: number;
  eligible: number;
  ranks: Rank[];
}

/** Evaluations an agent must be in. App builders are asked about less often. */
export const ENOUGH: Record<Group, number> = { coding: 3, builder: 2 };
export const SHOWN = 10;

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const part = (a: number, b: number) => (a + b ? a / (a + b) : 0.5);

export function rankYear(year: number, group: Group, agents: RatedAgent[], all: Evaluation[]): YearRanking {
  const inGroup = new Map(agents.filter((a) => a.group === group).map((a) => [a.key, a]));
  const evaluations = all.filter((e) => e.year === year && Object.keys(e.results).filter((k) => inGroup.has(k)).length > 1);
  const seen = new Map<string, number>();
  for (const e of evaluations) for (const k of Object.keys(e.results)) if (inGroup.has(k)) seen.set(k, (seen.get(k) ?? 0) + 1);
  const keys = [...seen].filter(([, n]) => n >= ENOUGH[group]).map(([k]) => k);

  const scored = keys.map((a) => {
    const shares: number[] = [];
    for (const b of keys) {
      const both = a === b ? [] : evaluations.filter((e) => a in e.results && b in e.results);
      if (!both.length) continue;
      shares.push(mean(both.map((e) => part(e.results[a], e.results[b]))));
    }
    // Rounded, so a difference in the last digits of a sum does not break a tie.
    return { key: a, share: shares.length ? Number(mean(shares).toFixed(6)) : 0, rivals: shares.length };
  });
  scored.sort((x, y) => y.share - x.share || seen.get(y.key)! - seen.get(x.key)! || x.key.localeCompare(y.key));

  const ranks = scored.map(({ key, share, rivals }): Rank => {
    const agent = inGroup.get(key)!;
    return {
      place: 1 + scored.filter((o) => o.share > share).length,
      key,
      name: agent.names[year] ?? agent.name,
      logo: agent.logo ?? "",
      agent: agent.agent,
      share,
      rivals,
      results: evaluations
        .filter((e) => key in e.results)
        .map((e) => {
          const values = Object.entries(e.results).flatMap(([k, v]) => (inGroup.has(k) ? [v] : []));
          return { evaluation: e.id, value: e.results[key], place: 1 + values.filter((v) => v > e.results[key]).length, of: values.length };
        }),
    };
  });
  return { year, group, evaluations, rated: seen.size, eligible: keys.length, ranks: ranks.slice(0, SHOWN) };
}
