"use client";
import Image from "next/image";
import { useState } from "react";
import { Go } from "@/components/Go";
import { PillText, Split } from "@/components/Text";
import { cuts } from "@/content/linguistics/cuts";
import { inr } from "@/content/linguistics/format";
import { alternativesFor, buildLook, compose, plans, SKIRT, type Look } from "@/content/linguistics/plans";
import type { Slot } from "@/content/linguistics/types";

/** The two requests, broken where a person would breathe. */
const ASK = {
  day: ["“I'm presenting at 10.", "Keep the skirt, make", "it look like I mean it.”"],
  night: ["“Same skirt, dinner", "at 8. Something softer,", "and it'll be cold.”"],
} as const;
const SHOWN: Slot[] = ["layer", "top", "shoes"];
const first = () => plans.map((p) => compose(p.dna, [SKIRT], p.constraints).looks[0]!);

/**
 * The flagship on the home page: one skirt, two plans, one day. The markup is a
 * complete, usable list on its own; `flagship.ts` hangs it in a room and ties
 * the hour to the scroll. Prices and scores come from the product's own rules.
 */
export function Flagship() {
  const [looks, setLooks] = useState<Look[]>(first);
  const [said, setSaid] = useState("");
  const skirt = looks[0].items.find((i) => i.garment.id === SKIRT)!.garment;

  const swap = (plan: number, id: string) => {
    const p = plans[plan];
    const look = looks[plan];
    const slot = look.items.find((i) => i.garment.id === id)!.garment.slot;
    // Everything that could hang here, in one fixed order, so repeated taps go round.
    const ring = alternativesFor(look, id, { dna: p.dna, locks: [SKIRT], constraints: p.constraints }, 9)
      .filter((a) => a.withinBudget && cuts[a.scored.garment.id])
      .map((a) => a.scored.garment)
      .concat(look.items.find((i) => i.garment.id === id)!.garment)
      .sort((a, b) => a.id.localeCompare(b.id));
    const next = ring[(ring.findIndex((g) => g.id === id) + 1) % ring.length];
    if (next.id === id) return setSaid("Nothing else in the catalogue fits this budget.");
    const made = buildLook(look.items.map((i) => (i.garment.slot === slot ? next : i.garment)), { dna: p.dna, locks: [SKIRT] });
    setLooks((all) => all.map((l, i) => (i === plan ? made : l)));
    setSaid(`${next.name} in. ${inr(made.totalInr)} in total, match ${made.score} of 100.`);
  };

  const shoes = looks.map((l) => l.items.find((i) => i.garment.slot === "shoes")!.garment.id);
  return (
    <section className="lx" data-lx aria-labelledby="lx-title" data-scores={looks.map((l) => l.score).join()} data-budgets={plans.map((p) => p.dna.budgetInr).join()}>
      <div className="lx__pin">
        <h2 id="lx-title" className="lx__name">
          Linguistics
        </h2>
        <p className="lx__lead">Getting dressed starts with a simple question.</p>
        {plans.map((p) => (
          <Split key={p.id} as="p" fx="none" className="lx__ask" lines={ASK[p.id]} />
        ))}

        <ul className="lx__rail">
          <li className="lx__piece" data-slot="bottom" data-plan="both" data-id={skirt.id} data-src={cuts[skirt.id].src} data-tall={cuts[skirt.id].tall} data-price={skirt.priceInr}>
            <button type="button" onClick={() => setSaid("Locked. It stays while everything else changes.")} aria-label={`${skirt.name} locked, ${inr(skirt.priceInr)}`}>
              <Image src={cuts[skirt.id].src} alt="" width={cuts[skirt.id].w} height={cuts[skirt.id].h} sizes="30vw" />
              <span className="lx__tag" aria-hidden="true">
                {skirt.name}
                <b>
                  <Lock /> Locked
                </b>
              </span>
            </button>
          </li>
          {looks.map((look, plan) =>
            SHOWN.map((slot) => {
              const g = look.items.find((i) => i.garment.slot === slot)?.garment;
              // the same shoes in both plans hang there all day
              if (!g || (slot === "shoes" && plan === 1 && shoes[0] === shoes[1])) return null;
              const c = cuts[g.id];
              const both = slot === "shoes" && shoes[0] === shoes[1];
              return (
                <li key={`${plan}-${slot}`} className="lx__piece" data-slot={slot} data-plan={both ? "both" : plan} data-id={g.id} data-src={c.src} data-tall={c.tall} data-price={g.priceInr}>
                  <button type="button" onClick={() => swap(plan, g.id)} aria-label={`Swap the ${g.name}, ${inr(g.priceInr)}`}>
                    <Image src={c.src} alt="" width={c.w} height={c.h} sizes="24vw" />
                    <span className="lx__tag" aria-hidden="true">
                      {g.name}
                      <b>{inr(g.priceInr)}</b>
                    </span>
                  </button>
                </li>
              );
            }),
          )}
        </ul>

        <div className="lx__desk">
          <dl>
            <div>
              <dt>Total</dt>
              <dd data-lx-total>{inr(looks[0].totalInr)}</dd>
            </div>
            <div>
              <dt>Match, out of 100</dt>
              <dd data-lx-match>{looks[0].score}</dd>
            </div>
          </dl>
          <div className="lx__hour">
            <label htmlFor="lx-hour">Time of day</label>
            <output htmlFor="lx-hour" data-lx-clock>
              10:00
            </output>
            <input id="lx-hour" type="range" min={600} max={1200} step={5} defaultValue={600} data-lx-hour />
          </div>
          <p className="lx__said" role="status">
            {said || "Tap a piece to swap it."}
          </p>
          <Go href="/projects/linguistics" className="pill pill--fill lx__go">
            <PillText>Open the case study</PillText>
          </Go>
        </div>
      </div>
    </section>
  );
}

function Lock() {
  return (
    <svg viewBox="0 0 12 14" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M3 6V4a3 3 0 0 1 6 0v2M1.700 6h8.600v7H1.700z" />
    </svg>
  );
}
