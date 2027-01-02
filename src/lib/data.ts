// Loads and checks everything under data/. The site imports it at build time
// and scripts/validate.ts runs it on its own, so a bad entry fails both the
// same way. Plain TypeScript only (no enums, no parameter properties): Node
// runs this file directly with type stripping.

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { agentKey } from "./names.ts";
import { EVALUATION_KINDS, GROUPS, rankYear, type Evaluation, type RatedAgent, type YearRanking } from "./ranking.ts";
import { sourceKind, SOURCE_KINDS, type SourceKind } from "./source.ts";

// Paths are relative to the repo root: npm scripts, Astro and CI all run there
// (the bundled prerender chunk has no stable import.meta.url to walk up from).
const ROOT = process.cwd();
const DATA = join(ROOT, "data");

export const TRACKS = ["agent-auth", "products", "usage", "security"] as const;
export type Track = (typeof TRACKS)[number];

export const KINDS: Record<Track, readonly string[]> = {
  "agent-auth": ["spec", "release", "product", "draft", "governance", "report"],
  products: ["model", "agent", "platform", "protocol", "pricing"],
  usage: ["report", "milestone"],
  security: ["incident", "cve", "research", "defense", "standard"],
};

export type Precision = "day" | "month";

export interface StrataEvent {
  id: string;
  date: string;
  precision: Precision;
  track: Track;
  kind: string;
  subject: string;
  title: { en: string; ja: string };
  summary: { en: string; ja: string };
  /** Why it mattered or how it connects, grounded in the source or other entries. Optional. */
  context?: { en: string; ja: string };
  source: string;
  /** What kind of page the source is: from its host, or `source_kind` in the YAML. */
  sourceKind: SourceKind;
  evidence: string | null;
  cve?: string;
  tags: string[];
}

export interface SeriesPoint {
  date: string;
  precision: "day" | "month" | "year";
  value: number;
  source: string;
  evidence: string;
  note?: string;
}

export interface Series {
  id: string;
  title: { en: string; ja: string };
  unit: string;
  sourceName: string;
  note: { en: string; ja: string };
  points: SeriesPoint[];
}

export interface Capability {
  id: string;
  label: { en: string; ja: string };
  note: { en: string; ja: string };
}

export interface Client {
  id: string;
  name: string;
  vendor: string;
}

export interface Cell {
  client: string;
  capability: string;
  since: string;
  /** observed: support was confirmed as of `since`; the first release is earlier and unknown. */
  precision: "day" | "month" | "observed";
  source: string;
  evidence: string;
}

export const USES = ["general", "coding", "review", "apps", "research", "secretary", "automation", "support", "voice", "browser", "platform"] as const;
export type Use = (typeof USES)[number];
export const AUDIENCES = ["personal", "developer", "team", "enterprise"] as const;
export type Audience = (typeof AUDIENCES)[number];
export const COUNTRIES = ["US", "CN", "FR", "DE", "NL", "SE", "IL", "AU", "JP", "SG", "GB", "NZ", "LT", "NO"] as const;
export type Country = (typeof COUNTRIES)[number];
export const CURRENCIES = ["USD", "EUR", "CNY", "JPY"] as const;
export type Currency = (typeof CURRENCIES)[number];

export interface Maker {
  id: string;
  name: string;
  /** null: no page by the maker says where it is, or no company is behind the project. */
  country: Country | null;
  source?: string;
  evidence?: string;
  browser: boolean;
}

export interface Plan {
  name: string;
  /** Per month. null when the plan is charged by use or quoted on request. */
  price: number | null;
  per: "account" | "seat" | "team";
  /** The page only shows the monthly price of a yearly contract. */
  annual: boolean;
  usage?: { en: string; ja: string };
  source: string;
  evidence: string;
  /** Scripts cannot read the page; the quote was checked in a browser. */
  browser: boolean;
}

export interface Agent {
  id: string;
  name: string;
  includes: string[];
  maker: Maker;
  uses: Use[];
  for: Audience[];
  openSource: boolean;
  job: { en: string; ja: string };
  note?: { en: string; ja: string; source?: string; evidence?: string };
  source: string;
  currency: Currency;
  /** Why there are no plans: the price page needs a login, or blocks scripts. */
  unread?: "login" | "bot";
  plans: Plan[];
  /** Other names outside lists use for it. Not shown; scripts/coverage.ts reads them. */
  also: string[];
  /** Phrases on its page that read like a closing or a merger and are not one. */
  endingChecked: string[];
}

export const RELATION_KINDS = ["bought", "code", "inside", "people"] as const;
export type RelationKind = (typeof RELATION_KINDS)[number];

/** A company, product or project on the map: a row of the table, or a node of relations.yaml. */
export interface MapNode {
  key: string;
  name: string;
  logo: string;
  /** Its row in data/agents.yaml. */
  agent?: string;
}

export interface Relation {
  kind: RelationKind;
  from: string;
  to: string;
  ended: boolean;
  text: { en: string; ja: string };
  source: string;
  evidence: string;
  /** More pages, when one does not carry the whole sentence. */
  also: { source: string; evidence: string }[];
}

/** An agent outside lists name that has no row, and why. */
export interface SkippedAgent {
  name: string;
  also: string[];
  reason: string;
  source?: string;
}

export interface Note {
  quarter: string; // 2025-Q2
  en: string;
  ja: string;
}

export interface Strata {
  /** Outside evaluations and the agents they rate; rankings are computed from them, newest year first. */
  rated: RatedAgent[];
  evaluations: Evaluation[];
  rankings: YearRanking[];
  events: StrataEvent[];
  series: Series[];
  matrix: { capabilities: Capability[]; clients: Client[]; cells: Cell[] };
  notes: Note[];
  agents: { checked: string; makers: Maker[]; agents: Agent[]; skipped: SkippedAgent[] };
  map: { nodes: MapNode[]; relations: Relation[] };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

class Problems {
  list: string[] = [];
  add(where: string, msg: string) {
    this.list.push(`${where}: ${msg}`);
  }
}

function read(path: string): unknown {
  return parse(readFileSync(path, "utf8"));
}

function str(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function url(v: unknown): v is string {
  if (!str(v)) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function realDate(v: unknown): v is string {
  if (!str(v) || !DATE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function slug(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 48)
    .replace(/-$/, "");
}

function loadEvents(p: Problems, today: string): StrataEvent[] {
  const dir = join(DATA, "events");
  const out: StrataEvent[] = [];
  const seenId = new Set<string>();
  const seenKey = new Set<string>();
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".yaml")).sort()) {
    const raw = read(join(dir, file));
    if (!Array.isArray(raw)) {
      p.add(file, "must be a YAML list");
      continue;
    }
    raw.forEach((e: any, i: number) => {
      const at = `${file}#${i + 1}`;
      if (!e || typeof e !== "object") return p.add(at, "not a mapping");
      if (!realDate(e.date)) return p.add(at, `bad date ${e.date}`);
      if (e.date > today) p.add(at, `date ${e.date} is in the future`);
      if (!TRACKS.includes(e.track)) return p.add(at, `unknown track ${e.track}`);
      if (`${e.track}.yaml` !== file) p.add(at, `track ${e.track} filed in ${file}`);
      if (!KINDS[e.track as Track].includes(e.kind)) p.add(at, `kind ${e.kind} not allowed for ${e.track}`);
      for (const k of ["subject", "title_en", "title_ja", "summary_en", "summary_ja"]) {
        if (!str(e[k])) p.add(at, `missing ${k}`);
      }
      if (!url(e.source)) p.add(at, `bad source ${e.source}`);
      if (e.evidence !== null && !str(e.evidence)) p.add(at, "evidence must be a quoted phrase or null");
      if (e.evidence === null && e.unverified !== true) p.add(at, "evidence: null needs unverified: true");
      if (e.date_precision !== undefined && e.date_precision !== "month") p.add(at, "date_precision is only 'month'");
      if (e.date_precision === "month" && !e.date.endsWith("-01")) p.add(at, "month precision dates use day 01");
      if (e.tags !== undefined && !Array.isArray(e.tags)) p.add(at, "tags must be a list");
      // Tags become topic URLs, so they must be plain path segments.
      if (Array.isArray(e.tags)) {
        for (const tg of e.tags) if (typeof tg !== "string" || !/^[a-z0-9][a-z0-9.+-]*$/.test(tg)) p.add(at, `bad tag ${tg}`);
        if (new Set(e.tags).size !== e.tags.length) p.add(at, "repeated tag");
      }
      if (e.source_kind !== undefined && !SOURCE_KINDS.includes(e.source_kind)) p.add(at, `source_kind must be one of ${SOURCE_KINDS.join(", ")}`);
      if ((e.context_en === undefined) !== (e.context_ja === undefined)) p.add(at, "context_en and context_ja go together");
      if (e.context_en !== undefined && (!str(e.context_en) || !str(e.context_ja))) p.add(at, "context must be text");
      if (str(e.context_en) && e.context_en.split(/\s+/).length > 50) p.add(at, "context_en is over 50 words");
      if (str(e.context_ja) && [...e.context_ja].length > 200) p.add(at, "context_ja is over 200 characters");

      const key = `${e.track}|${e.source}|${e.title_en}`;
      if (seenKey.has(key)) p.add(at, "duplicate entry");
      seenKey.add(key);

      let id = `${e.date}-${slug(String(e.title_en ?? ""))}`;
      for (let n = 2; seenId.has(id); n++) id = `${e.date}-${slug(String(e.title_en))}-${n}`;
      seenId.add(id);

      out.push({
        id,
        date: e.date,
        precision: e.date_precision === "month" ? "month" : "day",
        track: e.track,
        kind: e.kind,
        subject: e.subject,
        title: { en: e.title_en, ja: e.title_ja },
        summary: { en: e.summary_en, ja: e.summary_ja },
        context: str(e.context_en) ? { en: e.context_en, ja: e.context_ja } : undefined,
        source: e.source,
        sourceKind: e.source_kind ?? (url(e.source) ? sourceKind(e.source) : "company"),
        evidence: e.evidence ?? null,
        cve: e.cve,
        tags: e.tags ?? [],
      });
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.track.localeCompare(b.track));
}

function loadSeries(p: Problems, today: string): Series[] {
  const path = join(DATA, "series.yaml");
  if (!existsSync(path)) return [];
  const raw = read(path) as any;
  if (!Array.isArray(raw)) {
    p.add("series.yaml", "must be a YAML list");
    return [];
  }
  return raw.map((s: any, i: number) => {
    const at = `series.yaml#${s?.id ?? i + 1}`;
    for (const k of ["id", "title_en", "title_ja", "unit", "source_name", "note_en", "note_ja"]) if (!str(s?.[k])) p.add(at, `missing ${k}`);
    const points: SeriesPoint[] = (s?.points ?? []).map((pt: any, j: number) => {
      const pat = `${at}.points[${j}]`;
      if (!realDate(pt?.date)) p.add(pat, `bad date ${pt?.date}`);
      else if (pt.date > today) p.add(pat, "date in the future");
      if (typeof pt?.value !== "number" || !Number.isFinite(pt.value)) p.add(pat, "value must be a number");
      if (!url(pt?.source)) p.add(pat, "bad source");
      if (!str(pt?.evidence)) p.add(pat, "missing evidence");
      const precision = pt?.date_precision ?? "day";
      if (!["day", "month", "year"].includes(precision)) p.add(pat, `bad date_precision ${precision}`);
      if (precision === "year" && !String(pt?.date).endsWith("-01-01")) p.add(pat, "year precision dates use YYYY-01-01");
      return { date: pt?.date, precision, value: pt?.value, source: pt?.source, evidence: pt?.evidence, note: pt?.note };
    });
    if (points.length < 3) p.add(at, "a series needs at least 3 points");
    points.sort((a, b) => a.date.localeCompare(b.date));
    return {
      id: s?.id,
      title: { en: s?.title_en, ja: s?.title_ja },
      unit: s?.unit,
      sourceName: s?.source_name,
      note: { en: s?.note_en, ja: s?.note_ja },
      points,
    };
  });
}

function loadMatrix(p: Problems, today: string): Strata["matrix"] {
  const path = join(DATA, "matrix.yaml");
  if (!existsSync(path)) return { capabilities: [], clients: [], cells: [] };
  const raw = read(path) as any;
  const capabilities: Capability[] = (raw?.capabilities ?? []).map((c: any, i: number) => {
    const at = `matrix.yaml capabilities[${i}]`;
    for (const k of ["id", "label_en", "label_ja", "note_en", "note_ja"]) if (!str(c?.[k])) p.add(at, `missing ${k}`);
    return { id: c?.id, label: { en: c?.label_en, ja: c?.label_ja }, note: { en: c?.note_en, ja: c?.note_ja } };
  });
  const clients: Client[] = (raw?.clients ?? []).map((c: any, i: number) => {
    const at = `matrix.yaml clients[${i}]`;
    for (const k of ["id", "name", "vendor"]) if (!str(c?.[k])) p.add(at, `missing ${k}`);
    return { id: c?.id, name: c?.name, vendor: c?.vendor };
  });
  const capIds = new Set(capabilities.map((c) => c.id));
  const clientIds = new Set(clients.map((c) => c.id));
  const seen = new Set<string>();
  const cells: Cell[] = (raw?.cells ?? []).map((c: any, i: number) => {
    const at = `matrix.yaml cells[${i}] ${c?.client}/${c?.capability}`;
    if (!clientIds.has(c?.client)) p.add(at, "unknown client");
    if (!capIds.has(c?.capability)) p.add(at, "unknown capability");
    if (!realDate(c?.since)) p.add(at, `bad since ${c?.since}`);
    else if (c.since > today) p.add(at, "since is in the future");
    if (!url(c?.source)) p.add(at, "bad source");
    if (!str(c?.evidence)) p.add(at, "missing evidence");
    if (c?.date_precision !== undefined && !["day", "month", "observed"].includes(c.date_precision)) p.add(at, `bad date_precision ${c.date_precision}`);
    if (c?.date_source !== undefined && !url(c.date_source)) p.add(at, "bad date_source");
    const key = `${c?.client}|${c?.capability}`;
    if (seen.has(key)) p.add(at, "duplicate cell");
    seen.add(key);
    return {
      client: c?.client,
      capability: c?.capability,
      since: c?.since,
      precision: c?.date_precision ?? "day",
      source: c?.source,
      evidence: c?.evidence,
    };
  });
  return { capabilities, clients, cells };
}

function loadAgents(p: Problems, today: string): Strata["agents"] {
  const path = join(DATA, "agents.yaml");
  if (!existsSync(path)) return { checked: today, makers: [], agents: [], skipped: [] };
  const raw = read(path) as any;
  if (!realDate(raw?.checked)) p.add("agents.yaml", `bad checked ${raw?.checked}`);
  else if (raw.checked > today) p.add("agents.yaml", "checked is in the future");

  const makers = new Map<string, Maker>();
  for (const [id, m] of Object.entries<any>(raw?.makers ?? {})) {
    const at = `agents.yaml makers.${id}`;
    if (!str(m?.name)) p.add(at, "missing name");
    if (m?.country === undefined) p.add(at, "missing country (null if no page says)");
    if (m?.country) {
      if (!COUNTRIES.includes(m.country)) p.add(at, `unknown country ${m.country}`);
      if (!url(m.source)) p.add(at, "bad source");
      if (!str(m.evidence)) p.add(at, "missing evidence");
    }
    makers.set(id, { id, name: m?.name, country: m?.country ?? null, source: m?.source, evidence: m?.evidence, browser: m?.browser === true });
  }

  const seen = new Set<string>();
  const used = new Set<string>();
  const agents: Agent[] = (raw?.agents ?? []).map((a: any, i: number) => {
    const at = `agents.yaml ${a?.id ?? `agents[${i}]`}`;
    for (const k of ["id", "name", "job_en", "job_ja"]) if (!str(a?.[k])) p.add(at, `missing ${k}`);
    if (seen.has(a?.id)) p.add(at, "duplicate id");
    seen.add(a?.id);
    used.add(a?.maker);
    if (!makers.has(a?.maker)) p.add(at, `unknown maker ${a?.maker}`);
    if (!url(a?.source)) p.add(at, "bad source");
    for (const [k, allowed] of [["uses", USES], ["for", AUDIENCES]] as const) {
      if (!Array.isArray(a?.[k]) || !a[k].length) p.add(at, `${k} must be a non-empty list`);
      else for (const v of a[k]) if (!(allowed as readonly string[]).includes(v)) p.add(at, `unknown ${k} value ${v}`);
    }
    if ((a?.note_en === undefined) !== (a?.note_ja === undefined)) p.add(at, "note_en and note_ja go together");
    if ((a?.note_source === undefined) !== (a?.note_evidence === undefined)) p.add(at, "note_source and note_evidence go together");
    if (a?.note_source !== undefined && (!url(a.note_source) || !str(a.note_evidence) || !str(a?.note_en))) p.add(at, "bad note_source or note_evidence, or no note");
    if (a?.currency !== undefined && !CURRENCIES.includes(a.currency)) p.add(at, `unknown currency ${a.currency}`);
    if (a?.unread !== undefined && !["login", "bot"].includes(a.unread)) p.add(at, `bad unread ${a.unread}`);
    if (!a?.plans?.length && !a?.unread) p.add(at, "no plans; say why with unread");
    const plans: Plan[] = (a?.plans ?? []).map((pl: any, j: number) => {
      const pat = `${at} plans[${j}] ${pl?.name}`;
      if (!str(pl?.name)) p.add(pat, "missing name");
      const kinds = [typeof pl?.price === "number" && pl.price >= 0, str(pl?.usage_en) && str(pl?.usage_ja), pl?.custom === true];
      if (kinds.filter(Boolean).length !== 1) p.add(pat, "needs exactly one of price, usage_en + usage_ja, custom: true");
      if (pl?.per !== undefined && !["seat", "team"].includes(pl.per)) p.add(pat, `bad per ${pl.per}`);
      if (pl?.source !== undefined && !url(pl.source)) p.add(pat, "bad source");
      if (!str(pl?.evidence)) p.add(pat, "missing evidence");
      return {
        name: pl?.name,
        price: pl?.price ?? null,
        per: pl?.per ?? "account",
        annual: pl?.annual === true,
        usage: str(pl?.usage_en) ? { en: pl.usage_en, ja: pl.usage_ja } : undefined,
        source: pl?.source ?? a?.source,
        evidence: pl?.evidence,
        browser: pl?.browser === true,
      };
    });
    return {
      id: a?.id,
      name: a?.name,
      includes: a?.includes ?? [],
      maker: makers.get(a?.maker)!,
      uses: a?.uses ?? [],
      for: a?.for ?? [],
      openSource: a?.open_source === true,
      job: { en: a?.job_en, ja: a?.job_ja },
      note: str(a?.note_en) ? { en: a.note_en, ja: a.note_ja, source: a.note_source, evidence: a.note_evidence } : undefined,
      source: a?.source,
      currency: a?.currency ?? "USD",
      unread: a?.unread,
      plans,
      also: a?.also ?? [],
      endingChecked: a?.ending_checked ?? [],
    };
  });
  for (const id of makers.keys()) if (!used.has(id)) p.add(`agents.yaml makers.${id}`, "no agent uses this maker");
  const logos = new Set(readdirSync(join(ROOT, "src/assets/logos")).map((f) => f.replace(/\.\w+$/, "")));
  for (const a of agents) if (!logos.has(a.id)) p.add(`agents.yaml ${a.id}`, "no logo in src/assets/logos/");
  return { checked: raw?.checked, makers: [...makers.values()], agents, skipped: loadSkipped(p, agents) };
}

function loadSkipped(p: Problems, agents: Agent[]): SkippedAgent[] {
  const path = join(DATA, "agents-skipped.yaml");
  const owner = new Map<string, string>();
  const claim = (who: string, names: string[]) => {
    for (const key of new Set(names.map(agentKey))) {
      if (!key) p.add(who, "has a name that is empty once cleaned up");
      else if (owner.has(key)) p.add(who, `shares a name with ${owner.get(key)}`);
      else owner.set(key, who);
    }
  };
  for (const a of agents) claim(`agents.yaml ${a.id}`, [a.id, a.name, ...a.includes, ...a.also]);
  const raw = existsSync(path) ? ((read(path) as any) ?? []) : [];
  return raw.map((s: any, i: number) => {
    const at = `agents-skipped.yaml ${s?.name ?? `#${i + 1}`}`;
    if (!str(s?.name) || !str(s?.reason)) p.add(at, "needs name and reason");
    if (s?.source !== undefined && !url(s.source)) p.add(at, "bad source");
    claim(at, [s?.name ?? "", ...(s?.also ?? [])]);
    return { name: s?.name, also: s?.also ?? [], reason: s?.reason, source: s?.source };
  });
}

function loadRelations(p: Problems, agents: Agent[]): Strata["map"] {
  const path = join(DATA, "relations.yaml");
  if (!existsSync(path)) return { nodes: [], relations: [] };
  const raw = read(path) as any;
  const rows = new Map(agents.map((a) => [a.id, a]));
  const logos = new Set(readdirSync(join(ROOT, "src/assets/logos")).map((f) => f.replace(/\.\w+$/, "")));
  const nodes = new Map<string, MapNode>();
  for (const [key, n] of Object.entries<any>(raw?.nodes ?? {})) {
    const at = `relations.yaml nodes.${key}`;
    if (rows.has(key)) p.add(at, "is already a row in agents.yaml");
    if (!str(n?.name)) p.add(at, "missing name");
    if (!logos.has(n?.logo)) p.add(at, `no logo ${n?.logo} in src/assets/logos/`);
    if (n?.agent !== undefined && !rows.has(n.agent)) p.add(at, `unknown agent ${n.agent}`);
    nodes.set(key, { key, name: n?.name, logo: n?.logo, agent: n?.agent });
  }
  const used = new Set<string>();
  const seen = new Set<string>();
  const relations: Relation[] = (raw?.relations ?? []).map((r: any) => {
    const at = `relations.yaml ${r?.from} > ${r?.to}`;
    if (!RELATION_KINDS.includes(r?.kind)) p.add(at, `bad kind ${r?.kind}`);
    for (const k of ["en", "ja", "evidence"]) if (!str(r?.[k])) p.add(at, `missing ${k}`);
    if (!url(r?.source)) p.add(at, "bad source");
    for (const m of r?.also ?? []) if (!url(m?.source) || !str(m?.evidence)) p.add(at, "also needs a source and evidence");
    if (r?.from === r?.to) p.add(at, "ties a thing to itself");
    for (const key of [r?.from, r?.to]) {
      const row = rows.get(key);
      if (row) nodes.set(key, { key, name: row.name, logo: row.id, agent: row.id });
      else if (!nodes.has(key)) p.add(at, `${key} is neither a row in agents.yaml nor a node`);
      used.add(key);
    }
    const pair = [r?.from, r?.to].sort().join(" ");
    if (seen.has(pair)) p.add(at, "these two already have a relation");
    seen.add(pair);
    return { kind: r?.kind, from: r?.from, to: r?.to, ended: r?.ended === true, text: { en: r?.en, ja: r?.ja }, source: r?.source, evidence: r?.evidence, also: r?.also ?? [] };
  });
  for (const key of nodes.keys()) if (!used.has(key)) p.add(`relations.yaml nodes.${key}`, "no relation names it");
  return { nodes: [...nodes.values()], relations };
}

function loadEvaluations(p: Problems, today: string, agents: Agent[], skipped: SkippedAgent[]): Pick<Strata, "rated" | "evaluations" | "rankings"> {
  const path = join(DATA, "evaluations.yaml");
  const raw = existsSync(path) ? (read(path) as any) : undefined;
  if (!raw?.evaluations?.length) {
    p.add("evaluations.yaml", "missing or empty; the front page and /rankings/ need at least one year");
    return { rated: [], evaluations: [], rankings: [] };
  }
  const agentIds = new Set(agents.map((a) => a.id));
  const skips = new Set(skipped.flatMap((s) => [s.name, ...s.also]).map(agentKey));
  const logos = new Set(readdirSync(join(ROOT, "src/assets/logos")).map((f) => f.replace(/\.\w+$/, "")));
  const rated: RatedAgent[] = Object.entries<any>(raw.agents ?? {}).map(([key, a]) => {
    const at = `evaluations.yaml agents.${key}`;
    if (!str(a?.name)) p.add(at, "missing name");
    if (!GROUPS.includes(a?.group)) p.add(at, `bad group ${a?.group}`);
    if (a?.logo !== undefined && !logos.has(a.logo)) p.add(at, `no logo ${a.logo} in src/assets/logos/`);
    if (a?.agent !== undefined && !agentIds.has(a.agent)) p.add(at, `unknown agent ${a.agent}`);
    if (a?.agent === undefined && str(a?.name) && !skips.has(agentKey(a.name))) p.add(at, "needs agent: <its row>, or a reason in agents-skipped.yaml");
    return { key, name: a?.name, names: a?.names ?? {}, group: a?.group, logo: a?.logo, agent: a?.agent };
  });
  const keys = new Set(rated.map((a) => a.key));
  const used = new Set<string>();
  const ids = new Set<string>();
  const evaluations: Evaluation[] = raw.evaluations.map((e: any, i: number) => {
    const at = `evaluations.yaml ${e?.id ?? `#${i + 1}`}`;
    for (const k of ["id", "publisher", "title_en", "title_ja", "evidence"]) if (!str(e?.[k])) p.add(at, `missing ${k}`);
    if (ids.has(e?.id)) p.add(at, "duplicate id");
    ids.add(e?.id);
    if (!Number.isInteger(e?.year) || e.year > Number(today.slice(0, 4))) p.add(at, `bad year ${e?.year}`);
    if (!EVALUATION_KINDS.includes(e?.kind)) p.add(at, `bad kind ${e?.kind}`);
    if (!["%", "people", "points"].includes(e?.unit)) p.add(at, `bad unit ${e?.unit}`);
    if (!/^https:\/\//.test(e?.source ?? "")) p.add(at, "source must be an https URL");
    if (str(e?.note_en) !== str(e?.note_ja)) p.add(at, "needs note_en and note_ja together");
    const results = e?.results ?? {};
    if (Object.keys(results).length < 2) p.add(at, "needs at least two results");
    for (const [k, v] of Object.entries(results)) {
      // Places come from shares of a sum, which needs figures from zero up, more being better.
      if (Number(v) < 0) p.add(at, `${k} is below zero`);
      if (!keys.has(k)) p.add(at, `unknown agent ${k}`);
      if (typeof v !== "number" || v < 0 || (e.unit === "%" && v > 100)) p.add(at, `bad value for ${k}: ${v}`);
      used.add(k);
    }
    const approx: string[] = e?.approx === true ? Object.keys(results) : (e?.approx ?? []);
    for (const k of approx) if (!(k in results)) p.add(at, `approx names ${k}, which has no result`);
    return {
      id: e?.id,
      year: e?.year,
      kind: e?.kind,
      publisher: e?.publisher,
      title: { en: e?.title_en, ja: e?.title_ja },
      respondents: e?.respondents,
      unit: e?.unit,
      source: e?.source,
      evidence: e?.evidence,
      note: str(e?.note_en) ? { en: e.note_en, ja: e.note_ja } : undefined,
      results,
      approx,
    };
  });
  for (const k of keys) if (!used.has(k)) p.add(`evaluations.yaml agents.${k}`, "no evaluation rates it");
  const years = [...new Set(evaluations.map((e) => e.year))].sort((a, b) => b - a);
  const rankings = years.flatMap((y) => GROUPS.map((g) => rankYear(y, g, rated, evaluations))).filter((r) => r.ranks.length > 1);
  for (const r of rankings) for (const x of r.ranks) if (!x.logo) p.add(`evaluations.yaml agents.${x.key}`, `ranked in ${r.year}, so it needs a logo`);
  return { rated, evaluations, rankings };
}

function loadNotes(p: Problems): Note[] {
  const path = join(DATA, "notes.yaml");
  if (!existsSync(path)) return [];
  const raw = read(path) as any;
  return (raw ?? []).map((n: any, i: number) => {
    const at = `notes.yaml#${i + 1}`;
    if (!/^\d{4}-Q[1-4]$/.test(n?.quarter ?? "")) p.add(at, `bad quarter ${n?.quarter}`);
    if (!str(n?.en) || !str(n?.ja)) p.add(at, "needs en and ja");
    return { quarter: n?.quarter, en: n?.en, ja: n?.ja };
  });
}

export function load(today = new Date().toISOString().slice(0, 10)): { data: Strata; problems: string[] } {
  const p = new Problems();
  const events = loadEvents(p, today);
  const agents = loadAgents(p, today);
  const data: Strata = {
    events,
    series: loadSeries(p, today),
    matrix: loadMatrix(p, today),
    notes: loadNotes(p),
    agents,
    map: loadRelations(p, agents.agents),
    ...loadEvaluations(p, today, agents.agents, agents.skipped),
  };
  return { data, problems: p.list };
}

let cached: Strata | undefined;

/** For the site: throws on any problem so a bad entry never reaches Pages. */
export function strata(): Strata {
  if (cached) return cached;
  const { data, problems } = load();
  if (problems.length) throw new Error(`data/ has ${problems.length} problem(s):\n${problems.join("\n")}`);
  cached = data;
  return data;
}

// ---- time helpers -------------------------------------------------------

export function quarterOf(date: string): string {
  const [y, m] = date.split("-").map(Number);
  return `${y}-Q${Math.floor((m - 1) / 3) + 1}`;
}

/** ISO 8601 week, e.g. 2025-W07. */
export function isoWeek(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const year = d.getUTCFullYear();
  const start = new Date(Date.UTC(year, 0, 1));
  const week = Math.ceil(((d.getTime() - start.getTime()) / 86400000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** Monday and Sunday of an ISO week. */
export function weekRange(week: string): [string, string] {
  const [y, w] = week.split("-W").map(Number);
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() || 7) - 1) + (w - 1) * 7);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return [monday.toISOString().slice(0, 10), sunday.toISOString().slice(0, 10)];
}

export function quartersBetween(first: string, last: string): string[] {
  const [fy, fq] = first.split("-Q").map(Number);
  const [ly, lq] = last.split("-Q").map(Number);
  const out: string[] = [];
  for (let y = fy, q = fq; y < ly || (y === ly && q <= lq); q === 4 ? (y++, (q = 1)) : q++) out.push(`${y}-Q${q}`);
  return out;
}
