"use client";

import type { WizardState } from "@/components/wizard-state";
import FEGLIAgeBandChart from "@/components/charts/FEGLIAgeBandChart";
import TSPAllocationDonut from "@/components/charts/TSPAllocationDonut";
import TSPYearlyBar from "@/components/charts/TSPYearlyBar";
import { ageFromISO, usd, usdCents } from "@/lib/format";
import { irsLimitStatus, tspMoneyBreakdown, type IrsLimitStatus, type TspMoneyBreakdown } from "@/lib/tsp-contributions";
import { sumAllocation } from "@/lib/tsp-funds";

interface Props {
  state: WizardState;
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-ivory px-2.5 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-1 break-words font-heading text-lg font-bold leading-tight text-navy tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-xs leading-snug text-gray-600">{detail}</p>
    </div>
  );
}

function MatchMeter({ money }: { money: TspMoneyBreakdown }) {
  const scale = 10;
  const capped = Math.min(Math.max(money.employeePercent, 0), scale);
  const fill = (capped / scale) * 100;
  const marker = (5 / scale) * 100;
  const full = money.fullMatch;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <h3 className="font-heading text-base font-semibold text-navy">5% agency match</h3>
        <p className="text-sm tabular-nums text-gray-600">
          {money.employeePercent.toFixed(1)}% contributed
        </p>
      </div>
      <div
        className="relative h-3 rounded-full bg-gray-200"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={Math.min(5, Math.round(money.employeePercent * 10) / 10)}
        aria-label="Progress toward the 5 percent agency match"
      >
        <div
          className="h-full rounded-full"
          style={{ width: `${fill}%`, backgroundColor: full ? "#2e7d4f" : "#9c221f" }}
        />
        <span
          className="absolute bottom-0 h-4 w-0.5 -translate-x-1/2 bg-navy"
          style={{ left: `${marker}%` }}
          aria-hidden="true"
        />
      </div>
      <div className="relative mt-1.5 h-4 text-[11px] font-semibold text-navy">
        <span className="absolute top-0 -translate-x-1/2 whitespace-nowrap" style={{ left: `${marker}%` }}>
          5% target
        </span>
      </div>
      {money.salary > 0 && !full && (
        <p className="text-sm text-gray-700">
          Missing <strong className="text-mulberry">{usd(money.missedAnnual)}</strong> a year
          {" · "}
          <strong className="text-mulberry">{usdCents(money.missedPerPaycheck)}</strong> per paycheck.
        </p>
      )}
      {full && money.salary > 0 && (
        <p className="text-sm text-green">You're receiving the full agency contribution.</p>
      )}
    </div>
  );
}

function LimitMeter({ status }: { status: IrsLimitStatus }) {
  const scale = Math.max(status.limit, status.annual, 1);
  const withinPct = (Math.min(status.annual, status.limit) / scale) * 100;
  const overPct = (Math.max(0, status.annual - status.limit) / scale) * 100;
  const catchUpMarker =
    status.catchUp > 0 ? (status.base / scale) * 100 : null;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <h3 className="font-heading text-base font-semibold text-navy">2026 IRS limit</h3>
        <p className={`text-sm tabular-nums ${status.over ? "font-semibold text-mulberry" : "text-gray-600"}`}>
          {usd(status.annual)} of {usd(status.limit)}
        </p>
      </div>
      <div
        className="relative h-3 overflow-hidden rounded-full bg-gray-200"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={Math.round(Math.max(status.limit, status.annual, 1))}
        aria-valuenow={Math.round(status.annual)}
        aria-label={`Yearly TSP contribution compared with the ${status.taxYear} IRS limit`}
      >
        <div
          className="absolute inset-y-0 left-0"
          style={{
            width: `${withinPct}%`,
            backgroundColor: "#21205f",
          }}
        />
        {overPct > 0 && (
          <div
            className="absolute inset-y-0 bg-mulberry"
            style={{ left: `${withinPct}%`, width: `${overPct}%` }}
          />
        )}
        {catchUpMarker !== null && (
          <span
            className="absolute inset-y-0 w-0.5 bg-gold"
            style={{ left: `${catchUpMarker}%` }}
            aria-hidden="true"
          />
        )}
      </div>
      <p className="mt-1.5 text-xs text-gray-500">
        {status.tier === "super"
          ? `Includes the $${status.catchUp.toLocaleString("en-US")} super catch-up for ages 60–63.`
          : status.tier === "standard"
            ? `Includes the $${status.catchUp.toLocaleString("en-US")} catch-up for age 50+.`
            : status.age === null
              ? "Base limit until a date of birth is added. Catch-up room starts at 50."
              : "Under 50, so catch-up contributions aren't available yet."}
        {status.over ? ` Over by ${usd(status.overBy)}.` : ` ${usd(status.remaining)} left.`}
      </p>
    </div>
  );
}

/** Live summary beside the Step 2 form (below the TSP fields on a phone). */
export default function Step2Visuals({ state }: Props) {
  const { federal, tsp, fegli } = state;
  const money = tspMoneyBreakdown({
    salary: federal.salary,
    contributionMode: tsp.contributionMode,
    contributionValue: tsp.contributionValue,
  });
  const limit = irsLimitStatus(federal.dob, money.employeeAnnual);
  const age = ageFromISO(federal.dob) ?? 45;
  const hasFundDollars = sumAllocation(tsp.allocationAmounts) > 0;
  const showMoneyChart = money.salary > 0 || money.employeeAnnual > 0;

  return (
    <section className="card space-y-6" aria-label="TSP and FEGLI summary">
      <div>
        <h2 className="font-heading text-lg font-semibold text-navy">This year at a glance</h2>
        <p className="mt-1 text-sm text-gray-600">
          Updates as you edit. Agency figures use the same match the report does.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat
          label="You"
          value={usd(money.employeeAnnual)}
          detail={`${usdCents(money.employeePerPaycheck)} per paycheck`}
        />
        <Stat
          label="Agency"
          value={usd(money.agencyAnnual)}
          detail="1% automatic + match"
        />
        <Stat
          label="Total"
          value={usd(money.totalAnnual)}
          detail="into TSP this year"
        />
      </div>

      <MatchMeter money={money} />
      <LimitMeter status={limit} />

      <div>
        <h3 className="font-heading text-base font-semibold text-navy">Yearly TSP money</h3>
        <p className="mt-1 text-sm text-gray-600">
          Your contribution, the 1% automatic agency contribution, and the match — next to a 5% contribution.
          {money.missedAnnual >= 1 && " Mulberry is match you're not receiving."}
        </p>
        {showMoneyChart ? (
          <div className="mt-3">
            <TSPYearlyBar money={money} />
          </div>
        ) : (
          <p className="mt-3 rounded-lg bg-ivory px-3 py-4 text-sm text-gray-600">
            Enter a salary and contribution to compare your TSP deposits with the full match.
          </p>
        )}
      </div>

      <div>
        <h3 className="font-heading text-base font-semibold text-navy">Fund allocation</h3>
        {hasFundDollars ? (
          <TSPAllocationDonut amounts={tsp.allocationAmounts} />
        ) : (
          <p className="mt-2 rounded-lg bg-ivory px-3 py-4 text-sm text-gray-600">
            Enter a dollar amount in any fund and the mix shows up here.
          </p>
        )}
      </div>

      <div>
        <h3 className="font-heading text-base font-semibold text-navy">FEGLI cost by age</h3>
        {fegli.enrollment === "none" ? (
          <p className="mt-2 text-sm text-gray-600">
            Choose a FEGLI enrollment to see how the premium changes in later age bands.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-gray-600">
              Annual premium for the coverage you selected. The mulberry bar is your age band.
              {fegli.enrollment === "basic"
                ? " Basic coverage stays level; Options A, B, and C step up with age."
                : " Optional coverage steps up sharply after 50."}
            </p>
            <div className="mt-2">
              <FEGLIAgeBandChart profile={fegli} salary={federal.salary} currentAge={age} />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
