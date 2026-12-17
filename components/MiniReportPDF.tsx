"use client";

import React, { useState } from "react";
import { Document, Page, pdf } from "@react-pdf/renderer";
import type { FEGLIEnrollment, TSPTaxType } from "@/types/federal";
import type { WizardState } from "@/components/wizard-state";
import { ageAt } from "@/lib/fers-calculations";
import { usd, yearsMonthsLabel } from "@/lib/format";
import { formatReportDate, preparedForLine, type LabeledValue } from "@/lib/pdf-attribution";
import { sumAllocation } from "@/lib/tsp-funds";
import {
  AlertNote,
  formatEligibilityDate,
  KeyValueRows,
  KpiGrid,
  NextStep,
  pdfStyles,
  ProfileBlock,
  ReportFooter,
  ReportHeader,
  ReportTitleBlock,
  SectionHeading,
} from "@/components/pdf/chrome";

interface Props {
  state: WizardState;
  mra: number;
  service: number;
  eligibilityStatus: string;
  eligibilityDate: string | null;
  pensionMonthly: number;
  fegliCoverage: number;
  fegliCost: number;
  gettingFullMatch: boolean;
  matchTotal: number;
  matchMissed: number;
  profileFacts?: LabeledValue[];
  /** Intake name. Omitted when the session has no name yet. */
  clientName?: string;
}

function taxLabel(tax: TSPTaxType): string {
  if (tax === "roth") return "Roth";
  if (tax === "split") return "Split (traditional and Roth)";
  return "Traditional";
}

function fegliLabel(enrollment: FEGLIEnrollment): string {
  switch (enrollment) {
    case "none":
      return "None";
    case "basic":
      return "Basic only";
    case "basic-a":
      return "Basic + Option A";
    case "basic-b":
      return "Basic + Option B";
    case "basic-c":
      return "Basic + Option C";
    default:
      return enrollment;
  }
}

function formatMra(mra: number): string {
  if (!Number.isFinite(mra)) return "MRA unavailable";
  const whole = Math.floor(mra + 1e-6);
  const months = Math.round((mra - whole) * 12);
  if (months <= 0) return `MRA ${whole}`;
  return `MRA ${whole} and ${months} mo`;
}

export function MiniReportDocument({
  state,
  mra,
  service,
  eligibilityStatus,
  eligibilityDate,
  pensionMonthly,
  fegliCoverage,
  fegliCost,
  gettingFullMatch,
  matchTotal,
  matchMissed,
  profileFacts,
  clientName,
}: Props) {
  const { federal, tsp, fegli } = state;
  const tspPct =
    tsp.contributionMode === "percent"
      ? tsp.contributionValue
      : federal.salary > 0
        ? (tsp.contributionValue / federal.salary) * 100
        : 0;
  const allocated = sumAllocation(tsp.allocationAmounts);
  const balanceShown = tsp.balance > 0 ? tsp.balance : allocated;
  const contributionText =
    tsp.contributionMode === "dollar"
      ? `${usd(tsp.contributionValue)} / year (${tspPct.toFixed(1)}% of salary)`
      : `${tspPct.toFixed(1)}% of salary`;
  const dateStr = formatReportDate();
  const age = federal.dob ? ageAt(federal.dob, new Date()) : NaN;
  const meta = [
    federal.system,
    Number.isFinite(age) && age > 0 && age < 120 ? `Age ${Math.floor(age)}` : "",
    yearsMonthsLabel(service) + " of service",
    formatMra(mra),
  ]
    .filter(Boolean)
    .join("   |   ");
  const eligibleWhen = formatEligibilityDate(eligibilityDate);

  return (
    <Document
      title="United Benefits Mini Retirement Report"
      author="United Benefits"
      subject="Mini retirement readiness snapshot"
    >
      <Page size="LETTER" style={pdfStyles.page}>
        <ReportHeader kicker="Mini Report" />
        <ReportTitleBlock
          eyebrow="Retirement readiness"
          title="Mini Retirement Report"
          attribution={preparedForLine({
            userName: clientName,
            advisorName: state.advisorName,
            date: dateStr,
          })}
          meta={meta}
        />

        <KpiGrid
          items={[
            {
              label: "Eligibility snapshot",
              value: eligibilityStatus,
              sub: eligibleWhen || "Eligibility date pending",
              tone: "good",
            },
            {
              label: federal.system,
              value: `${usd(pensionMonthly)}/mo`,
              sub: federal.salary > 0 ? `Estimated pension on ${usd(federal.salary)} salary` : "Estimated monthly pension",
            },
            {
              label: "TSP",
              value: usd(balanceShown),
              sub: gettingFullMatch
                ? `Full match  |  ${usd(matchTotal)}/year`
                : `Match gap  |  missing ${usd(matchMissed)}/year`,
              tone: gettingFullMatch ? "good" : "alert",
            },
            {
              label: "FEGLI",
              value: usd(fegliCoverage),
              sub: `${fegliLabel(fegli.enrollment)}  |  ${usd(fegliCost)}/year`,
            },
          ]}
        />

        <SectionHeading label="Eligibility detail" />
        <KeyValueRows
          rows={[
            { label: "Minimum retirement age", value: formatMra(mra).replace(/^MRA /, "Age ") },
            { label: "Creditable service", value: yearsMonthsLabel(service) },
            { label: "First eligibility", value: eligibilityStatus, tone: "good" },
            ...(eligibleWhen ? [{ label: "Eligibility date", value: eligibleWhen }] : []),
            { label: "Estimated monthly pension", value: usd(pensionMonthly) },
            ...(federal.salary > 0 ? [{ label: "Current base salary", value: usd(federal.salary) }] : []),
          ]}
        />

        {profileFacts && profileFacts.length > 0 ? <ProfileBlock facts={profileFacts} /> : null}

        <SectionHeading label="Thrift Savings Plan" />
        <KeyValueRows
          rows={[
            {
              label: "Current balance",
              value:
                tsp.balance > 0
                  ? usd(tsp.balance)
                  : allocated > 0
                    ? `${usd(allocated)} (from fund dollars)`
                    : usd(0),
            },
            { label: "Contribution", value: contributionText },
            { label: "Tax treatment", value: taxLabel(tsp.taxType) },
            {
              label: "Agency match",
              value: gettingFullMatch
                ? `Full match  |  ${usd(matchTotal)}/year`
                : `Missing ${usd(matchMissed)}/year`,
              tone: gettingFullMatch ? "good" : "alert",
            },
          ]}
        />
        {!gettingFullMatch && (
          <AlertNote>
            {`Contributing under 5% leaves ${usd(matchMissed)} a year in agency match unclaimed. Raising the contribution to 5% captures the full match.`}
          </AlertNote>
        )}

        <SectionHeading label="FEGLI life insurance" />
        <KeyValueRows
          rows={[
            { label: "Enrollment", value: fegliLabel(fegli.enrollment) },
            ...(fegli.enrollment === "basic-b"
              ? [{ label: "Option B multiple", value: `${fegli.optionBMultiple}x salary` }]
              : []),
            { label: "Coverage amount", value: usd(fegliCoverage) },
            { label: "Annual premium", value: `${usd(fegliCost)}/year` },
            { label: "Monthly premium", value: `${usd(fegliCost / 12)}/month` },
          ]}
        />

        <NextStep
          title="Want the full picture?"
          body="Continue for income gap analysis, TSP projections, Social Security scenarios, and a written plan you can review with your advisor."
        />
        <ReportFooter />
      </Page>
    </Document>
  );
}

export default function MiniReportPDF(props: Props) {
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    setLoading(true);
    try {
      const blob = await pdf(<MiniReportDocument {...props} />).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mini-retirement-report-${new Date().toISOString().slice(0, 10)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button type="button" onClick={handleDownload} disabled={loading} className="btn-primary">
      {loading ? "Generating..." : "Download PDF"}
    </button>
  );
}
