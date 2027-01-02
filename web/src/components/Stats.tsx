"use client";

import { use, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { browser } from "react-dom";
import { ApiError, api, friendlyError } from "@/lib/api";
import { RACERS } from "@/lib/content";
import type { Report } from "@/lib/gen/stats";
import { ENOUGH, racerRows, sortRows, type SortKey, type Who } from "@/lib/racerStats";
import { Button, Card, ErrorText, Input } from "./ui";

const KEY = "mm.statsKey";
const PERIODS = [
  [7, "7 days"],
  [30, "30 days"],
  [0, "All time"],
] as const;
const WHO = [
  ["people", "People"],
  ["bots", "Bots"],
  ["all", "Everyone"],
] as const;

const percent = (n: number, of: number) => (of ? `${Math.round((100 * n) / of)}%` : "–");
const times = (x: number | null) => (x === null ? "–" : `${x.toFixed(2)}×`);

/** How the game is doing, for whoever has the key. */
export function Stats() {
  use(browser("Reads the key from sessionStorage."));
  const [key, setKey] = useState(() => sessionStorage.getItem(KEY) ?? "");
  const [days, setDays] = useState(30);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!key) return;
    let stale = false;
    api.getStats(key, days).then(
      (r) => {
        if (stale) return;
        sessionStorage.setItem(KEY, key);
        setReport(r);
        setError(null);
      },
      (err) => {
        if (stale) return;
        setReport(null);
        setError(err instanceof ApiError && err.code === "wrong_key" ? "That key doesn’t fit." : friendlyError(err));
      },
    );
    return () => {
      stale = true;
    };
  }, [key, days]);

  if (!report) {
    const unlock = (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      setKey(String(new FormData(e.currentTarget).get("key")).trim());
    };
    return (
      <Card className="mx-auto mt-10 w-full max-w-md">
        <form onSubmit={unlock} className="flex flex-col gap-3">
          <h1 className="font-title text-2xl">Stats</h1>
          <Input name="key" type="password" aria-label="Key" placeholder="Key" autoComplete="off" />
          <Button type="submit">Open</Button>
          <ErrorText>{error}</ErrorText>
        </form>
      </Card>
    );
  }

  const { matches } = report;
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-title text-2xl">Stats</h1>
        <Choice label="Period" options={PERIODS} value={days} onChange={setDays} />
      </header>
      <ErrorText>{error}</ErrorText>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Tile label="Players" value={report.players} note="different browsers, of people who agreed to be counted" />
        <Tile label="Came back" value={percent(report.returned, report.newcomers)} note={`${report.returned} of ${report.newcomers} newcomers, within 7 days`} />
        <Tile label="Matches finished" value={percent(matches.finished, matches.started)} note={`${matches.finished} of ${matches.started} started`} />
        <Tile label="Played together" value={matches.together} note="matches started by 2 people or more" />
        <Tile label="Want it printed" value={percent(report.wishes.yes, report.wishes.yes + report.wishes.no)} note={`${report.wishes.yes} of ${report.wishes.yes + report.wishes.no} answers`} />
      </dl>
      <Weeks report={report} />
      <Racers report={report} />
    </>
  );
}

function Choice<T extends string | number>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1.5">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
          className={`min-h-11 cursor-pointer rounded-full border-2 border-ink px-3.5 text-sm font-extrabold ${v === value ? "bg-ink text-white" : "bg-white"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: ReactNode; note: string }) {
  return (
    <div className="panel flex flex-col p-3">
      <dt className="text-sm font-extrabold">{label}</dt>
      <dd className="font-title text-3xl">{value}</dd>
      <dd className="text-xs font-bold text-muted">{note}</dd>
    </div>
  );
}

const cell = "px-2 py-1.5 text-right tabular-nums first:text-left";

function Weeks({ report }: { report: Report }) {
  return (
    <Card>
      <h2 className="mb-2 font-title text-lg">Week by week</h2>
      <table className="w-full text-sm font-bold">
        <thead>
          <tr className="border-b-2 border-ink">
            {["Week of", "Players", "Matches", "Together"].map((h) => (
              <th key={h} scope="col" className={cell}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.weeks.toReversed().map((w) => (
            <tr key={w.from} className="border-b border-ink/15 last:border-0">
              <th scope="row" className={cell}>
                {w.from}
              </th>
              <td className={cell}>{w.players}</td>
              <td className={cell}>{w.matches}</td>
              <td className={cell}>{w.together}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

const COLUMNS: [SortKey, string][] = [
  ["pick", "Picked"],
  ["win", "Wins"],
  ["points", "Points a race"],
  ["offered", "Offers"],
  ["races", "Races"],
];

function Racers({ report }: { report: Report }) {
  const [who, setWho] = useState<Who>("people");
  const [sort, setSort] = useState<SortKey>("win");
  const rows = sortRows(racerRows(report.racers, who), sort);
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-title text-lg">Racers</h2>
        <Choice label="Played by" options={WHO} value={who} onChange={setWho} />
      </div>
      <p className="mb-3 text-sm font-semibold">
        Picked and wins are compared to pure chance: 1.00× is average, 2.00× is twice as often. Grey numbers come from fewer than {ENOUGH} offers or races, so don’t rebalance on those.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm font-bold">
          <thead>
            <tr className="border-b-2 border-ink">
              <th scope="col" className={cell}>
                Racer
              </th>
              {COLUMNS.map(([key, text]) => (
                <th key={key} scope="col" aria-sort={key === sort ? "descending" : undefined} className={cell}>
                  <button type="button" onClick={() => setSort(key)} className={`min-h-11 cursor-pointer whitespace-nowrap ${key === sort ? "underline" : ""}`}>
                    {text}
                    {key === sort && " ↓"}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const grey = (n: number) => `${cell} ${n < ENOUGH ? "text-muted/70" : ""}`;
              return (
                <tr key={r.id} className="border-b border-ink/15 last:border-0">
                  <th scope="row" className={`${cell} whitespace-nowrap`}>
                    {RACERS.find((x) => x.id === r.id)?.name ?? r.id}
                  </th>
                  <td className={grey(r.offered)}>{times(r.pick)}</td>
                  <td className={grey(r.races)}>{times(r.win)}</td>
                  <td className={grey(r.races)}>{r.points?.toFixed(1) ?? "–"}</td>
                  <td className={cell}>{r.offered}</td>
                  <td className={cell}>{r.races}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="py-6 text-center text-sm font-bold text-muted">No races yet.</p>}
      </div>
    </Card>
  );
}
