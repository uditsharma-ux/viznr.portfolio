"use client";
import Image from "next/image";
import { useMemo, useState } from "react";
import { FACTOR_LABEL } from "@/content/linguistics/scoring";
import { inr } from "@/content/linguistics/format";
import { alternativesFor, buildLook, compose, plans, SKIRT, type Look } from "@/content/linguistics/plans";
import { SLOT_LABEL } from "@/content/linguistics/types";

type State = { budget: number; locks: string[]; look: Look | null; message: string; raise?: number };

const start = (i: number): State => {
  const p = plans[i];
  const r = compose(p.dna, [SKIRT], p.constraints);
  return { budget: p.dna.budgetInr, locks: [SKIRT], look: r.looks[0] ?? null, message: "" };
};

/**
 * "One skirt. Two plans." The same rules that run in the live product, on the
 * same twenty sample garments. No model is called.
 */
export function Demo() {
  const [plan, setPlan] = useState(0);
  const [states, setStates] = useState<State[]>(() => plans.map((_, i) => start(i)));
  const [open, setOpen] = useState<string | null>(null);
  const [why, setWhy] = useState(SKIRT);
  const p = plans[plan];
  const s = states[plan];
  const dna = useMemo(() => ({ ...p.dna, budgetInr: s.budget }), [p, s.budget]);
  const put = (next: Partial<State>) => setStates((all) => all.map((x, i) => (i === plan ? { ...x, ...next } : x)));

  const recompose = (budget: number, locks: string[], excluded: string[] = []) => {
    const r = compose({ ...p.dna, budgetInr: budget }, locks, p.constraints, excluded);
    const look = r.looks[0];
    if (look) put({ budget, locks, look, raise: undefined, message: `${look.items.length} pieces, ${inr(look.totalInr)} in total. ${r.candidateCount} complete ${r.candidateCount === 1 ? "look fits" : "looks fit"} this budget.` });
    else put({ budget, locks, message: r.empty?.message ?? "", raise: r.empty?.minimumInr });
  };
  const toggle = (id: string) => {
    if (!s.look) return;
    const locks = s.locks.includes(id) ? s.locks.filter((x) => x !== id) : [...s.locks, id];
    put({ locks, look: buildLook(s.look.items.map((i) => i.garment), { dna, locks }), message: locks.includes(id) ? "Locked. It stays while everything else changes." : "Unlocked. It can change again." });
  };
  const swaps = open && s.look ? alternativesFor(s.look, open, { dna, locks: s.locks, constraints: p.constraints }, 3) : [];
  const swap = (id: string, next: (typeof swaps)[number]) => {
    if (!s.look) return;
    const items = s.look.items.map((i) => (i.garment.id === id ? next.scored.garment : i.garment));
    const look = buildLook(items, { dna, locks: s.locks });
    put({ look, message: `Swapped in ${next.scored.garment.name}. Total ${inr(look.totalInr)}, match ${look.score} of 100.` });
    setOpen(null);
    setWhy(next.scored.garment.id);
  };
  const reason = s.look?.items.find((i) => i.garment.id === why) ?? s.look?.items[0];

  return (
    <div className="demo">
      <div className="demo__plans" role="group" aria-label="Choose a plan">
        {plans.map((x, i) => (
          <button key={x.id} type="button" aria-pressed={i === plan} onClick={() => { setPlan(i); setOpen(null); setWhy(SKIRT); }}>
            <strong>{x.name}</strong>
            <span>“{x.ask}”</span>
          </button>
        ))}
      </div>

      <ul className="demo__board">
        {s.look?.items.map(({ garment: g, locked }) => (
          <li key={g.slot} className={locked ? "is-locked" : ""}>
            <button type="button" className="demo__img" onClick={() => setWhy(g.id)} aria-pressed={reason?.garment.id === g.id} aria-label={`Why ${g.name}?`}>
              <Image key={g.id} src={g.image} alt={`${g.name}, ${g.colorName.toLowerCase()}`} width={480} height={600} sizes="(max-width: 811px) 44vw, 17vw" />
            </button>
            <div className="demo__row">
              <span>
                <small>{SLOT_LABEL[g.slot]}</small>
                {g.name}
              </span>
              <span>{inr(g.priceInr)}</span>
            </div>
            <div className="demo__acts">
              <button type="button" aria-pressed={locked} onClick={() => toggle(g.id)}>
                {locked ? "Locked" : "Lock"}
                <span className="sr"> {g.name}</span>
              </button>
              <button type="button" disabled={locked} aria-expanded={open === g.id} onClick={() => setOpen(open === g.id ? null : g.id)}>
                Swap<span className="sr"> {g.name}</span>
              </button>
            </div>
            {open === g.id && (
              <ul className="demo__alts" aria-label={`Alternatives to ${g.name}`}>
                {swaps.length === 0 && <li>Nothing else in the catalogue works here.</li>}
                {swaps.map((a) => (
                  <li key={a.scored.garment.id}>
                    <button type="button" disabled={!a.withinBudget} onClick={() => swap(g.id, a)}>
                      <Image src={a.scored.garment.image} alt="" width={96} height={120} sizes="60px" />
                      <span>
                        {a.scored.garment.name}
                        <small>
                          {a.priceDeltaInr === 0 ? "Same price" : `${a.priceDeltaInr > 0 ? "+" : "−"}${inr(Math.abs(a.priceDeltaInr))}`}, match {a.scoreDelta >= 0 ? "+" : "−"}
                          {Math.abs(a.scoreDelta)}
                          {a.withinBudget ? "" : ". Over budget"}
                        </small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      <div className="demo__foot">
        <div className="demo__budget">
          <label htmlFor="demo-budget">
            Budget <output>{inr(s.budget)}</output>
          </label>
          <input id="demo-budget" type="range" min={2000} max={16000} step={500} value={s.budget} onChange={(e) => recompose(Number(e.target.value), s.locks)} />
          <p role="status">{s.message || `${inr(s.budget - (s.look?.totalInr ?? 0))} left after this look.`}</p>
          {s.raise ? (
            <button type="button" className="demo__link" onClick={() => recompose(Math.ceil(s.raise! / 500) * 500, s.locks)}>
              Raise the budget to {inr(Math.ceil(s.raise / 500) * 500)}
            </button>
          ) : (
            <button
              type="button"
              className="demo__link"
              onClick={() => recompose(s.budget, s.locks, s.look?.items.filter((i) => !i.locked).map((i) => i.garment.id))}
            >
              Restyle everything I haven’t locked
            </button>
          )}
          <button type="button" className="demo__link" onClick={() => { setStates((all) => all.map((x, i) => (i === plan ? start(i) : x))); setOpen(null); setWhy(SKIRT); }}>
            Start again
          </button>
        </div>
        <dl className="demo__sum">
          <div>
            <dt>Total</dt>
            <dd>{inr(s.look?.totalInr ?? 0)}</dd>
          </div>
          <div>
            <dt>Match, out of 100</dt>
            <dd>{s.look?.score ?? 0}</dd>
          </div>
        </dl>
        {reason && (
          <div className="demo__why">
            <h4>Why the {reason.garment.name}?</h4>
            <ul>
              {reason.factors.map((f) => (
                <li key={f.id} className={f.matched ? "is-hit" : ""}>
                  <span>{FACTOR_LABEL[f.id]}</span>
                  <span>{f.detail}</span>
                  <span>
                    {Math.round(f.points)}/{Math.round(f.max)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
