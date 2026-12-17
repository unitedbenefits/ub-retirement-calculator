/**
 * Branded United Benefits full retirement report.
 * Shares the Mini Report header, attribution line, cards, and footer.
 */

import React from "react";
import { Document, Page, Text, View } from "@react-pdf/renderer";
import type {
  EligibilityScenario,
  GapNarrativeResponse,
  IncomeBreakdown,
  Age57Snapshot,
  SSEstimateResponse,
} from "@/types/federal";
import { usd } from "@/lib/format";
import {
  formatReportDate,
  preparedForLine,
  type LabeledValue,
} from "@/lib/pdf-attribution";
import {
  AlertNote,
  BodyText,
  formatEligibilityDate,
  GREEN,
  KpiGrid,
  LedgerRow,
  MIDBLUE,
  MULBERRY,
  NAVY,
  pdfStyles,
  ProfileBlock,
  ReportFooter,
  ReportHeader,
  ReportTitleBlock,
  SectionHeading,
  SLATE,
  GOLD,
  LINE,
} from "@/components/pdf/chrome";

export interface ReportPDFProps {
  currentAge: number;
  retirementAge: number;
  replacementPercent: number;
  system: string;
  advisorName: string;
  /** Intake name shown in the prepared-for line. */
  clientName?: string;
  scenarios: EligibilityScenario[];
  breakdown: IncomeBreakdown;
  snapshot: Age57Snapshot;
  ssEstimate: SSEstimateResponse | null;
  narrative: GapNarrativeResponse | null;
  fegliAnnual: number;
  fegliTwentyYearTotal: number;
  privateTwentyYearTotal: number;
  fegliCoverage: number;
  underinsuredShortfall: number;
  disabilityCareerEarnings: number;
  fersDisabilityYear1: number;
  fersDisabilityAfter: number;
  missedMatchAnnual: number;
  /** Marital status, union, client notes, referral, and TSP dollar allocation. */
  profileFacts?: LabeledValue[];
}

function Recommendation({ index, title, detail }: { index: number; title: string; detail: string }) {
  return (
    <View
      minPresenceAhead={36}
      style={{ flexDirection: "row", marginBottom: 8 }}
    >
      <View
        style={{
          width: 16,
          height: 16,
          borderRadius: 8,
          backgroundColor: NAVY,
          alignItems: "center",
          justifyContent: "center",
          marginRight: 8,
          marginTop: 1,
        }}
      >
        <Text style={{ color: "#ffffff", fontSize: 8, fontFamily: "Open Sans", fontWeight: 700 }}>{index}</Text>
      </View>
      <View style={{ width: 500 }}>
        <Text style={{ fontFamily: "Open Sans", fontWeight: 700, fontSize: 10, color: NAVY }}>{title}</Text>
        <Text style={{ fontSize: 9, color: "#374151", lineHeight: 1.4, marginTop: 1 }}>{detail}</Text>
      </View>
    </View>
  );
}

export default function ReportPDF(props: ReportPDFProps) {
  const {
    currentAge,
    retirementAge,
    replacementPercent,
    system,
    advisorName,
    clientName,
    scenarios,
    breakdown,
    snapshot,
    ssEstimate,
    narrative,
  } = props;

  const dateStr = formatReportDate();
  const hasGap = breakdown.gapMonthly > 0;
  const gapColor = hasGap ? MULBERRY : GREEN;
  const pctOfTarget =
    breakdown.targetMonthly > 0
      ? Math.min(150, (breakdown.totalMonthly / breakdown.targetMonthly) * 100)
      : 100;
  const barWidth = `${Math.max(0, Math.min(100, pctOfTarget))}%`;
  const ageLabel =
    Number.isFinite(currentAge) && currentAge > 0 ? `Age ${Math.floor(currentAge)}` : "";

  return (
    <Document
      title="United Benefits Retirement Report"
      author="United Benefits"
      subject="Full retirement readiness report"
    >
      <Page size="LETTER" style={pdfStyles.page}>
        <ReportHeader kicker="Full Report" />
        <ReportTitleBlock
          eyebrow="Retirement readiness"
          title="Your Retirement Report"
          attribution={preparedForLine({
            userName: clientName,
            advisorName,
            date: dateStr,
          })}
          meta={[ageLabel, `${system} employee`, `Target retirement age ${retirementAge}`]
            .filter(Boolean)
            .join("   |   ")}
        />

        {props.profileFacts && props.profileFacts.length > 0 ? (
          <ProfileBlock facts={props.profileFacts} />
        ) : null}

        <SectionHeading label="A. Retirement eligibility" />
        <KpiGrid
          items={scenarios.map((scenario) => ({
            label: scenario.earliest ? `${scenario.rule}  |  Earliest` : scenario.rule,
            value: formatEligibilityDate(scenario.eligibleDate),
            sub: `Age ${Math.floor(scenario.ageAtDate)}  |  about ${Math.round(scenario.serviceAtDate)} yrs\n${
              scenario.yearsUntil > 0 ? `${scenario.yearsUntil.toFixed(1)} years away` : "Eligible now"
            }`,
            tone: scenario.earliest ? ("good" as const) : ("default" as const),
          }))}
        />

        <SectionHeading label={`B. Projected monthly income at ${retirementAge}`} />
        <LedgerRow color={NAVY} label={`${system} basic pension`} value={`${usd(breakdown.pensionMonthly)}/mo  |  ${usd(breakdown.pensionMonthly * 12)}/yr`} />
        {breakdown.supplementMonthly > 0 && (
          <LedgerRow
            color={GOLD}
            label="FERS supplement (ends at age 62)"
            value={`${usd(breakdown.supplementMonthly)}/mo  |  ${usd(breakdown.supplementMonthly * 12)}/yr`}
          />
        )}
        <LedgerRow
          color={MIDBLUE}
          label={`Social Security (from age ${breakdown.ssStartAgeNumeric})`}
          value={`${usd(breakdown.ssMonthly)}/mo  |  ${usd(breakdown.ssMonthly * 12)}/yr`}
        />
        <LedgerRow
          color={MULBERRY}
          label="TSP drawdown (4% rule)"
          value={`${usd(breakdown.tspMonthly)}/mo  |  ${usd(breakdown.tspMonthly * 12)}/yr`}
        />
        {breakdown.outsideMonthly > 0 && (
          <LedgerRow
            color={SLATE}
            label="Outside accounts and other income"
            value={`${usd(breakdown.outsideMonthly)}/mo  |  ${usd(breakdown.outsideMonthly * 12)}/yr`}
          />
        )}
        <LedgerRow
          emphasize
          label="Total projected income"
          value={`${usd(breakdown.totalMonthly)}/mo`}
        />

        {ssEstimate && (
          <>
            <SectionHeading label="Social Security scenarios" />
            <KpiGrid
              items={[
                { label: "Claim at 62", value: `${usd(ssEstimate.at62)}/mo` },
                { label: `At FRA (${ssEstimate.fra})`, value: `${usd(ssEstimate.atFRA)}/mo` },
                { label: "At 70", value: `${usd(ssEstimate.at70)}/mo` },
              ]}
            />
          </>
        )}

        <SectionHeading label="Key projections" />
        <KpiGrid
          items={[
            { label: `TSP balance at ${retirementAge}`, value: usd(breakdown.tspBalanceAtRetirement) },
            { label: "Projected high-3 salary", value: usd(breakdown.high3) },
            {
              label: "Service at retirement",
              value: `~${Math.round(breakdown.serviceAtRetirement)} yrs`,
            },
          ]}
        />

        <SectionHeading label="C. Gap analysis" />
        <KpiGrid
          items={[
            {
              label: `Target (${Math.round(replacementPercent * 100)}% of final salary)`,
              value: `${usd(breakdown.targetMonthly)}/mo`,
            },
            { label: "Projected income", value: `${usd(breakdown.totalMonthly)}/mo` },
            {
              label: hasGap ? "Monthly gap" : "Monthly surplus",
              value: `${usd(Math.abs(breakdown.gapMonthly))}/mo`,
              tone: hasGap ? "alert" : "good",
            },
          ]}
        />
        <View wrap={false} minPresenceAhead={28} style={{ marginTop: 2, marginBottom: 4 }}>
          <View style={{ height: 8, backgroundColor: LINE, borderRadius: 4 }}>
            <View style={{ height: 8, width: barWidth, backgroundColor: gapColor, borderRadius: 4 }} />
          </View>
          <Text style={{ marginTop: 3, fontSize: 8, color: SLATE }}>
            {`${Math.round(pctOfTarget)}% of your income target`}
          </Text>
        </View>
        {props.missedMatchAnnual > 0 && (
          <AlertNote>
            {`TSP match alert: contributing under 5% leaves ${usd(props.missedMatchAnnual)} a year in agency match unclaimed.`}
          </AlertNote>
        )}
        {narrative?.gapNarrative ? <BodyText>{narrative.gapNarrative}</BodyText> : null}

        <SectionHeading label="D. Risk analysis" />
        <KpiGrid
          items={[
            {
              label: "FEGLI premium now",
              value: `${usd(props.fegliAnnual)}/yr`,
              sub: `${usd(props.fegliCoverage)} of coverage`,
            },
            {
              label: "20-year premium total",
              value: usd(props.fegliTwentyYearTotal),
              sub: `Private term estimate ${usd(props.privateTwentyYearTotal)}`,
            },
            {
              label: "Career earnings at risk",
              value: usd(props.disabilityCareerEarnings),
              tone: "alert",
              sub: "If earned income stopped through MRA",
            },
          ]}
        />
        <BodyText>
          {`Federal benefits do not include disability insurance. FERS disability retirement pays roughly 60% of high-3 in year 1 (${usd(props.fersDisabilityYear1)}/yr) and 40% thereafter (${usd(props.fersDisabilityAfter)}/yr). ${
            props.underinsuredShortfall > 0
              ? `The death benefit is about ${usd(props.underinsuredShortfall)} below a 10x income rule of thumb.`
              : "The death benefit meets a 10x income rule of thumb."
          }`}
        </BodyText>
        {narrative?.riskNarrative ? <BodyText>{narrative.riskNarrative}</BodyText> : null}

        <SectionHeading label="E. At age 57" />
        <KpiGrid
          items={[
            { label: "Projected salary at 57", value: usd(snapshot.projectedSalaryAt57) },
            {
              label: "Income at 57",
              value: `${usd(snapshot.totalMonthly)}/mo`,
              sub: "Pension, supplement, and TSP",
            },
            {
              label: "Replacement achieved",
              value: `${Math.round(snapshot.replacementPercentAchieved * 100)}%`,
              sub: "Compared with 70-80% often cited",
              tone: snapshot.replacementPercentAchieved >= 0.7 ? "good" : "alert",
            },
          ]}
        />

        {narrative && narrative.topRecommendations.length > 0 && (
          <>
            <SectionHeading label="Top recommendations" />
            {narrative.topRecommendations.map((item, index) => (
              <Recommendation key={`${item.title}-${index}`} index={index + 1} title={item.title} detail={item.detail} />
            ))}
          </>
        )}

        <ReportFooter />
      </Page>
    </Document>
  );
}
