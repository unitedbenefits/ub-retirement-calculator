"use client";

import { useEffect, useRef, useState } from "react";
import type {
  FEGLIEnrollment,
  LESParseResult,
  RetirementSystem,
  TSPTaxType,
} from "@/types/federal";
import { fegliAnnualCost } from "@/lib/fegli-rates";
import { ageFromISO, usd, usdCents } from "@/lib/format";
import MoneyInput, { LesBadge } from "@/components/ui/MoneyInput";
import TspAllocationEditor from "@/components/steps/TspAllocationEditor";
import Slider from "@/components/ui/Slider";
import Callout from "@/components/ui/Callout";
import type { WizardState } from "@/components/wizard-state";
import { applyLesParse } from "@/lib/les-autofill";
import Step2Visuals from "@/components/steps/Step2Visuals";
import {
  annualKeepingUnchangedPaycheck,
  irsLimitStatus,
  lowerBelowFullMatch,
  perPaycheckFromAnnual,
  raiseToFullMatch,
  shareFromRothDollars,
  shareFromTraditionalDollars,
  splitAmounts,
  switchContributionMode,
  tspMoneyBreakdown,
  withContribution,
  type IrsLimitStatus,
} from "@/lib/tsp-contributions";

interface Props {
  state: WizardState;
  setState: (updater: (prev: WizardState) => WizardState) => void;
  onNext: () => void;
  onBack: () => void;
}

const MAX_LES_BYTES = 10 * 1024 * 1024;
const LES_ACCEPT = ["application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp"];

function fileMediaType(file: File): string {
  if (file.type && LES_ACCEPT.includes(file.type)) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "application/pdf";
  if (ext === "png") return "image/png";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "gif") return "image/gif";
  if (ext === "webp") return "image/webp";
  return file.type;
}

function LesReadout({ state }: { state: WizardState }) {
  const upload = state.lesUpload;
  if (!upload) return null;
  const filled = state.lesAutofill.summary;
  return (
    <div className="mt-3" role="status">
      <Callout
        variant={filled.length > 0 ? "success" : "info"}
        title={filled.length > 0 ? "Filled in from your LES" : "No fields were filled in"}
      >
        {filled.length > 0 ? (
          <>
            <p>
              Check these and edit anything that doesn&apos;t look right. Salary and service date are
              on the previous step.
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {filled.map((item) => (
                <li key={item.label}>
                  <span className="font-semibold text-navy">{item.label}:</span> {item.value}
                </li>
              ))}
            </ul>
          </>
        ) : upload.mock ? (
          <p>
            Automatic reading isn&apos;t available right now, so nothing was filled in. Enter your
            benefits below — you can still review every field.
          </p>
        ) : (
          <p>We couldn&apos;t find those fields on this statement. Enter them below and change anything that needs it.</p>
        )}
        {upload.message && <p className="mt-2">{upload.message}</p>}
      </Callout>
    </div>
  );
}

function IrsLimitNote({ status }: { status: IrsLimitStatus }) {
  if (status.over) {
    const ageNote =
      status.tier === "super"
        ? " for ages 60–63"
        : status.tier === "standard"
          ? " for your age, including catch-up"
          : "";
    return (
      <Callout variant="alert" title="Over the 2026 IRS limit">
        This is {usd(status.overBy)} over the {usd(status.limit)} elective deferral limit{ageNote}.
        Agency contributions don't count toward this limit.
        {status.age === null &&
          " Add your date of birth on the previous step to see if catch-up room applies."}
      </Callout>
    );
  }

  if (status.unusedCatchUp > 0 && status.age !== null) {
    const who =
      status.tier === "super"
        ? "ages 60–63 (the SECURE 2.0 super catch-up)"
        : "age 50 or older";
    return (
      <Callout variant="info" title="Catch-up room still open">
        You can still contribute {usd(status.remaining)} this year, including{" "}
        {usd(status.unusedCatchUp)} of catch-up room for {who}. The {status.taxYear} limit at your
        age is {usd(status.limit)}.
      </Callout>
    );
  }

  if (status.remaining === 0) {
    return (
      <p className="text-sm text-gray-600">
        You're at the {status.taxYear} IRS elective deferral limit of {usd(status.limit)}.
      </p>
    );
  }

  return (
    <p className="text-sm text-gray-600">
      {usd(status.remaining)} of room left under the {status.taxYear} limit of {usd(status.limit)}.
      {status.age === null && " Add your date of birth to check age 50+ catch-up room."}
    </p>
  );
}

const FEGLI_OPTIONS: { value: FEGLIEnrollment; label: string }[] = [
  { value: "none", label: "None" },
  { value: "basic", label: "Basic Only" },
  { value: "basic-a", label: "Basic + Option A" },
  { value: "basic-b", label: "Basic + Option B" },
  { value: "basic-c", label: "Basic + Option C" },
];

export default function Step2Benefits({ state, setState, onNext, onBack }: Props) {
  const { tsp, fegli, federal } = state;
  const setTsp = (patch: Partial<WizardState["tsp"]>) =>
    setState((prev) => ({ ...prev, tsp: { ...prev.tsp, ...patch } }));
  const setFegli = (patch: Partial<WizardState["fegli"]>) =>
    setState((prev) => ({ ...prev, fegli: { ...prev.fegli, ...patch } }));

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [lesLoading, setLesLoading] = useState(false);
  const [lesError, setLesError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const age = ageFromISO(federal.dob) ?? 45;
  const fegliPremium = fegliAnnualCost(fegli, age, federal.salary);
  const money = tspMoneyBreakdown({
    salary: federal.salary,
    contributionMode: tsp.contributionMode,
    contributionValue: tsp.contributionValue,
  });
  const limit = irsLimitStatus(federal.dob, money.employeeAnnual);
  const split = splitAmounts(money.employeeAnnual, tsp.traditionalShare ?? 50);
  const percentMax = Math.min(
    100,
    Math.max(15, tsp.contributionMode === "percent" ? Math.ceil(tsp.contributionValue) : 15)
  );

  // Salary edits on step 1 can leave the stored Yes/No flag behind the dollars.
  useEffect(() => {
    if (tsp.fullMatch === money.fullMatch) return;
    setState((prev) => {
      if (prev.tsp.fullMatch === money.fullMatch) return prev;
      return { ...prev, tsp: { ...prev.tsp, fullMatch: money.fullMatch } };
    });
  }, [money.fullMatch, setState, tsp.fullMatch]);

  const handleLesFile = async (file: File) => {
    setLesError(null);
    const mediaType = fileMediaType(file);
    if (!LES_ACCEPT.includes(mediaType)) {
      setLesError("Please upload a PDF, PNG, JPG, GIF, or WebP file.");
      return;
    }
    if (file.size > MAX_LES_BYTES) {
      setLesError("That file is over the 10MB limit. Try a smaller scan or photo.");
      return;
    }
    setLesLoading(true);
    try {
      const buf = await file.arrayBuffer();
      // Chunked base64 to avoid call-stack limits on large files.
      const bytes = new Uint8Array(buf);
      let binary = "";
      const CHUNK = 0x8000;
      for (let i = 0; i < bytes.length; i += CHUNK) {
        binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
      }
      const fileBase64 = btoa(binary);

      const res = await fetch("/api/ai/parse-les", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileBase64, mediaType, fileName: file.name }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || "The LES could not be read.");
      }
      const parsed = (await res.json()) as LESParseResult;
      setState((prev) => applyLesParse(prev, parsed));
    } catch (e) {
      setLesError(
        e instanceof Error && e.message
          ? e.message
          : "We couldn't read your LES right now. You can still enter everything manually."
      );
    } finally {
      setLesLoading(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start">
    <div className="card min-w-0 space-y-8 lg:col-start-1">
      <div>
        <h2 className="text-2xl font-bold">Your federal benefits</h2>
        <p className="mt-1 text-gray-600">
          Tell us about your TSP, FEGLI, and health coverage — or upload your LES and we&apos;ll
          fill in what we can.
        </p>
      </div>

      {/* LES upload */}
      <div>
        <span className="label">
          Upload your most recent Leave &amp; Earnings Statement (optional but improves accuracy)
        </span>
        <div
          className={`flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
            dragOver ? "border-navy bg-navy/5" : "border-gray-300 bg-ivory hover:border-navy"
          }`}
          role="button"
          tabIndex={0}
          aria-label="Upload your Leave and Earnings Statement"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void handleLesFile(file);
          }}
        >
          {lesLoading ? (
            <>
              <span
                className="h-6 w-6 animate-spin rounded-full border-2 border-navy border-t-transparent"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-navy" role="status">
                Reading your LES…
              </p>
            </>
          ) : (
            <>
              <p className="font-semibold text-navy">Drag &amp; drop your LES here, or click to browse</p>
              <p className="text-sm text-gray-500">PDF, PNG, JPG, GIF, or WebP — up to 10MB</p>
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/gif,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleLesFile(file);
              e.target.value = "";
            }}
          />
        </div>
        {lesError ? (
          <div className="mt-2">
            <Callout variant="warning" title="We couldn't read that file">
              {lesError} You can still enter everything manually below.
            </Callout>
          </div>
        ) : (
          <LesReadout state={state} />
        )}
      </div>

      {/* Retirement system */}
      <div>
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <label htmlFor="system" className="label mb-0">
            Are you under FERS, CSRS, or FERS-RAE?
          </label>
          {state.lesAutofill.retirementSystem && <LesBadge />}
        </div>
        <select
          id="system"
          className="input"
          value={federal.system}
          onChange={(e) => {
            const system = e.target.value as RetirementSystem;
            setState((prev) => ({
              ...prev,
              federal: { ...prev.federal, system },
              goals: {
                ...prev.goals,
                ssPlan: system === "CSRS" ? "csrs" : prev.goals.ssPlan === "csrs" ? "yes" : prev.goals.ssPlan,
              },
            }));
          }}
        >
          <option value="FERS">FERS</option>
          <option value="CSRS">CSRS</option>
          <option value="FERS-RAE">FERS-RAE</option>
        </select>
        {federal.system === "CSRS" && (
          <p className="mt-1 text-sm text-gray-600">
            Note: CSRS employees do not receive Social Security or the FERS supplement.
          </p>
        )}
      </div>

      {/* TSP */}
      <fieldset className="space-y-5">
        <legend className="font-heading text-lg font-semibold text-navy">
          Thrift Savings Plan (TSP)
        </legend>

        <div className="space-y-3">
          <span className="label">Current TSP balance</span>
          <MoneyInput value={tsp.balance} onChange={(v) => setTsp({ balance: v })} placeholder="120,000" />
          <Slider
            label="Adjust balance"
            value={Math.min(1_000_000, Math.round(tsp.balance))}
            min={0}
            max={1_000_000}
            step={5_000}
            format={(v) => `$${(v / 1000).toFixed(0)}k`}
            onChange={(v) => setTsp({ balance: v })}
          />
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className="label mb-0">TSP contribution</span>
            {state.lesAutofill.tsp && <LesBadge />}
          </div>
          <div className="mb-3 flex gap-2" role="group" aria-label="Contribution type">
            <button
              type="button"
              className={`pill flex-1 ${tsp.contributionMode === "percent" ? "pill-active" : ""}`}
              aria-pressed={tsp.contributionMode === "percent"}
              onClick={() => setTsp(switchContributionMode(tsp, "percent", federal.salary))}
            >
              % of salary
            </button>
            <button
              type="button"
              className={`pill flex-1 ${tsp.contributionMode === "dollar" ? "pill-active" : ""}`}
              aria-pressed={tsp.contributionMode === "dollar"}
              onClick={() => setTsp(switchContributionMode(tsp, "dollar", federal.salary))}
            >
              Dollar amount
            </button>
          </div>
          {tsp.contributionMode === "percent" ? (
            <>
              <Slider
                label="Contribution (% of salary)"
                value={Math.min(percentMax, tsp.contributionValue)}
                min={0}
                max={percentMax}
                step={0.1}
                format={(v) => {
                  const rounded = Math.round(v * 10) / 10;
                  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
                }}
                onChange={(v) => setTsp(withContribution("percent", v, federal.salary))}
              />
              <p className="mt-2 text-sm text-gray-600">
                {federal.salary > 0 ? (
                  <>
                    That&apos;s <strong className="text-navy">{usd(money.employeeAnnual)}</strong> a year, or{" "}
                    <strong className="text-navy">{usdCents(money.employeePerPaycheck)}</strong> per paycheck
                    (26 pay periods — the same figure on your LES).
                  </>
                ) : (
                  "Enter your salary on the previous step to see the yearly and per-paycheck amounts."
                )}
              </p>
            </>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <MoneyInput
                id="tsp-annual"
                label="Yearly contribution"
                value={tsp.contributionValue}
                onChange={(v) => setTsp(withContribution("dollar", v, federal.salary))}
                placeholder="5,200.00"
                fractionDigits={2}
                lesBadge={state.lesAutofill.tsp}
              />
              <MoneyInput
                id="tsp-paycheck"
                label="Per paycheck"
                value={perPaycheckFromAnnual(tsp.contributionValue)}
                onChange={(v) =>
                  setTsp(
                    withContribution(
                      "dollar",
                      annualKeepingUnchangedPaycheck(tsp.contributionValue, v),
                      federal.salary
                    )
                  )
                }
                placeholder="200.00"
                fractionDigits={2}
                note="26 pay periods. Matches a biweekly LES."
              />
            </div>
          )}
          <div className="mt-3">
            <IrsLimitNote status={limit} />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <label htmlFor="tsp-tax" className="label mb-0">
              Is your TSP Roth, Traditional, or Split?
            </label>
            {state.lesAutofill.tspTax && <LesBadge />}
          </div>
          <select
            id="tsp-tax"
            className="input"
            value={tsp.taxType}
            onChange={(e) => {
              const taxType = e.target.value as TSPTaxType;
              setTsp({
                taxType,
                traditionalShare: tsp.traditionalShare ?? 50,
              });
            }}
          >
            <option value="traditional">Traditional</option>
            <option value="roth">Roth</option>
            <option value="split">Split (both)</option>
          </select>
          {tsp.taxType === "split" && (
            <div className="mt-3 space-y-4 rounded-lg border border-gray-200 bg-ivory p-4">
              <Slider
                label="Traditional share"
                value={split.traditionalShare}
                min={0}
                max={100}
                step={1}
                format={(v) => `${Math.round(v)}% Traditional`}
                onChange={(v) => setTsp({ traditionalShare: v })}
                note={`Roth is the rest (${Math.round(100 - split.traditionalShare)}%). The two sides always add up to your yearly contribution.`}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <MoneyInput
                  id="tsp-traditional"
                  label="Traditional"
                  value={split.traditional}
                  fractionDigits={2}
                  onChange={(v) =>
                    setTsp({
                      traditionalShare: shareFromTraditionalDollars(money.employeeAnnual, v),
                    })
                  }
                  note={money.employeeAnnual > 0 ? "Dollars per year" : "Enter a contribution to split dollars"}
                />
                <MoneyInput
                  id="tsp-roth"
                  label="Roth"
                  value={split.roth}
                  fractionDigits={2}
                  onChange={(v) =>
                    setTsp({ traditionalShare: shareFromRothDollars(money.employeeAnnual, v) })
                  }
                  note="Dollars per year"
                />
              </div>
              <p className="text-sm font-semibold text-navy">
                {usdCents(split.traditional)} Traditional + {usdCents(split.roth)} Roth ={" "}
                {usdCents(money.employeeAnnual)} / year
              </p>
            </div>
          )}
        </div>

        <div>
          <span className="label">
            Are you contributing at least 5% to get the full agency match?
          </span>
          <div className="flex gap-2" role="group" aria-label="Full agency match">
            {([true, false] as const).map((v) => (
              <button
                key={String(v)}
                type="button"
                className={`pill flex-1 ${money.fullMatch === v ? "pill-active" : ""}`}
                aria-pressed={money.fullMatch === v}
                onClick={() => {
                  if (v === money.fullMatch) return;
                  setTsp(
                    v
                      ? raiseToFullMatch(tsp.contributionMode, federal.salary)
                      : lowerBelowFullMatch(tsp.contributionMode, federal.salary)
                  );
                }}
              >
                {v ? "Yes" : "No"}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-gray-600">
            This follows your contribution, in percent or dollars. Yes sets it to 5% of salary. No sets it to 4%.
          </p>
          {!money.fullMatch && (
            <div className="mt-3">
              <Callout variant="warning" title="You may be leaving free money on the table.">
                {federal.salary > 0 ? (
                  <>
                    The agency contributes 1% automatically and matches up to another 4%. You&apos;re missing{" "}
                    {usd(money.missedAnnual)} a year ({usdCents(money.missedPerPaycheck)} per paycheck).
                  </>
                ) : (
                  "The agency contributes 1% automatically and matches up to another 4% when you contribute 5%."
                )}
              </Callout>
            </div>
          )}
        </div>

        <TspAllocationEditor
          amounts={tsp.allocationAmounts}
          balance={tsp.balance}
          onAmounts={(next) => setTsp(next)}
        />
      </fieldset>
    </div>

    <div className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2">
      <Step2Visuals state={state} />
    </div>

    <div className="card min-w-0 space-y-8 lg:col-start-1">
      {/* FEGLI */}
      <fieldset className="space-y-5">
        <legend className="font-heading text-lg font-semibold text-navy">
          FEGLI — Federal Employees Group Life Insurance
        </legend>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <label htmlFor="fegli" className="label mb-0">
              Current FEGLI enrollment
            </label>
            {state.lesAutofill.fegli && <LesBadge />}
          </div>
          <select
            id="fegli"
            className="input"
            value={fegli.enrollment}
            onChange={(e) => setFegli({ enrollment: e.target.value as FEGLIEnrollment })}
          >
            {FEGLI_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        {fegli.enrollment === "basic-b" && (
          <div>
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <label htmlFor="option-b" className="label mb-0">
                Option B multiple of salary
              </label>
              {state.lesAutofill.fegli && <LesBadge />}
            </div>
            <select
              id="option-b"
              className="input max-w-[10rem]"
              value={fegli.optionBMultiple}
              onChange={(e) =>
                setFegli({ optionBMultiple: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 })
              }
            >
              {[1, 2, 3, 4, 5].map((m) => (
                <option key={m} value={m}>
                  {m}× salary
                </option>
              ))}
            </select>
          </div>
        )}

        {fegli.enrollment !== "none" && (
          <div className="rounded-lg bg-ivory px-4 py-3">
            <p className="text-sm text-gray-600">Estimated current annual FEGLI premium</p>
            <p className="font-heading text-2xl font-bold text-navy">{usdCents(fegliPremium)}</p>
            <p className="text-xs text-gray-500">
              Based on your age and salary using standard FEGLI rate tables (approximate).
            </p>
          </div>
        )}

        <div>
          <span className="label">
            Would you like to see a cost comparison with private term life?
          </span>
          <div className="flex gap-2" role="group" aria-label="FEGLI cost comparison">
            {([true, false] as const).map((v) => (
              <button
                key={String(v)}
                type="button"
                className={`pill flex-1 ${state.seeFegliComparison === v ? "pill-active" : ""}`}
                aria-pressed={state.seeFegliComparison === v}
                onClick={() => setState((prev) => ({ ...prev, seeFegliComparison: v }))}
              >
                {v ? "Yes" : "No"}
              </button>
            ))}
          </div>
        </div>
      </fieldset>

      {/* Health */}
      <fieldset className="space-y-5">
        <legend className="font-heading text-lg font-semibold text-navy">Health insurance</legend>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="label mb-0">FEHB enrolled?</span>
              {state.lesAutofill.fehb && <LesBadge />}
            </div>
            <div className="flex gap-2" role="group" aria-label="FEHB enrolled">
              {([true, false] as const).map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  className={`pill flex-1 ${state.fehb === v ? "pill-active" : ""}`}
                  aria-pressed={state.fehb === v}
                  onClick={() => setState((prev) => ({ ...prev, fehb: v }))}
                >
                  {v ? "Yes" : "No"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="label mb-0">HSA-eligible plan?</span>
              {state.lesAutofill.hsa && <LesBadge />}
            </div>
            <div className="flex gap-2" role="group" aria-label="HSA eligible">
              {([true, false] as const).map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  className={`pill flex-1 ${state.hsa === v ? "pill-active" : ""}`}
                  aria-pressed={state.hsa === v}
                  onClick={() => setState((prev) => ({ ...prev, hsa: v }))}
                >
                  {v ? "Yes" : "No"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </fieldset>

      <div className="flex justify-between pt-2">
        <button type="button" className="btn-secondary" onClick={onBack}>
          ← Back
        </button>
        <button type="button" className="btn-primary" onClick={onNext}>
          Next: Retirement goals →
        </button>
      </div>
    </div>
    </div>
  );
}
