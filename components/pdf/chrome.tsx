/**
 * Shared United Benefits PDF chrome: logo header, attribution block,
 * section headings, KPI cards, tables, and the navy footer.
 * Both the Mini Report and the Full Report render through this system.
 */

import React from "react";
import { Image, Font, StyleSheet, Text, View } from "@react-pdf/renderer";
import {
  displayIsoDate,
  splitProfileFacts,
  type LabeledValue,
} from "@/lib/pdf-attribution";
import { UB_LOGO_DATA_URL } from "@/components/pdf/logo-data";

function fontSrc(file: string): string {
  if (typeof window !== "undefined") return `${window.location.origin}/fonts/${file}`;
  return `${process.cwd()}/public/fonts/${file}`;
}

Font.register({
  family: "Open Sans",
  fonts: [
    { src: fontSrc("OpenSans-Regular.ttf"), fontWeight: 400 },
    { src: fontSrc("OpenSans-SemiBold.ttf"), fontWeight: 600 },
    { src: fontSrc("OpenSans-Bold.ttf"), fontWeight: 700 },
  ],
});

Font.registerHyphenationCallback((word) => [word]);

export const NAVY = "#21205f";
export const MULBERRY = "#9c221f";
export const GOLD = "#c9a227";
export const GREEN = "#2e7d4f";
export const MIDBLUE = "#3d5a8a";
export const SLATE = "#5c6478";
export const INK = "#1c2130";
export const IVORY = "#f4f5f8";
export const LINE = "#e2e4ea";
export const MUTED = "#6b7280";

export const pdfStyles = StyleSheet.create({
  page: {
    fontFamily: "Open Sans",
    fontSize: 10,
    color: INK,
    paddingTop: 86,
    paddingBottom: 72,
    paddingHorizontal: 40,
    backgroundColor: "#ffffff",
  },
  header: {
    position: "absolute",
    top: 22,
    left: 40,
    right: 40,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logo: { width: 121, height: 34 },
  kicker: {
    fontFamily: "Open Sans", fontWeight: 700,
    fontSize: 8,
    color: NAVY,
    textAlign: "right",
    letterSpacing: 0.8,
  },
  headerSite: {
    marginTop: 2,
    fontSize: 8,
    color: SLATE,
    textAlign: "right",
  },
  ruleNavy: { marginTop: 8, height: 2.5, backgroundColor: NAVY },
  ruleGold: { height: 2.5, width: 56, backgroundColor: GOLD },
  eyebrow: {
    fontFamily: "Open Sans", fontWeight: 700,
    fontSize: 8,
    color: MULBERRY,
    letterSpacing: 0.6,
    marginBottom: 3,
  },
  title: {
    width: 532,
    fontFamily: "Open Sans", fontWeight: 700,
    fontSize: 20,
    color: NAVY,
    marginBottom: 4,
  },
  attribution: {
    width: 532,
    fontSize: 10,
    color: INK,
    lineHeight: 1.4,
  },
  meta: {
    width: 532,
    marginTop: 3,
    marginBottom: 12,
    fontSize: 9,
    color: SLATE,
    lineHeight: 1.4,
  },
  section: { marginTop: 12, marginBottom: 6 },
  sectionRow: { flexDirection: "row", alignItems: "center" },
  sectionBar: { width: 3, height: 12, backgroundColor: MULBERRY, marginRight: 7 },
  sectionTitle: {
    width: 500,
    fontFamily: "Open Sans", fontWeight: 700,
    fontSize: 11,
    color: NAVY,
  },
  sectionRule: { marginTop: 4, height: 0.6, backgroundColor: LINE },
  kpiRow: { flexDirection: "row", marginBottom: 8 },
  kpiCard: {
    backgroundColor: IVORY,
    borderRadius: 4,
    paddingTop: 7,
    paddingBottom: 8,
    paddingHorizontal: 8,
    borderTopWidth: 2.5,
    borderTopColor: NAVY,
    minHeight: 62,
  },
  kpiLabel: {
    fontSize: 7,
    color: SLATE,
    textTransform: "uppercase",
    marginBottom: 3,
  },
  kpiValue: {
    fontFamily: "Open Sans", fontWeight: 700,
    fontSize: 12,
    color: NAVY,
    lineHeight: 1.25,
  },
  kpiSub: { marginTop: 2, fontSize: 7.5, color: SLATE, lineHeight: 1.35 },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: LINE,
  },
  rowLabel: { width: 168, fontSize: 9, color: SLATE, lineHeight: 1.35 },
  rowValue: {
    width: 364,
    fontSize: 9,
    fontFamily: "Open Sans", fontWeight: 700,
    color: NAVY,
    textAlign: "right",
    lineHeight: 1.35,
  },
  noteLabel: {
    fontSize: 7,
    color: SLATE,
    textTransform: "uppercase",
    marginBottom: 2,
    marginTop: 6,
  },
  noteBody: { width: 532, fontSize: 9, color: INK, lineHeight: 1.45 },
  tableHead: {
    flexDirection: "row",
    backgroundColor: NAVY,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  tableHeadText: {
    fontFamily: "Open Sans", fontWeight: 700,
    fontSize: 7.5,
    color: "#ffffff",
    textTransform: "uppercase",
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: LINE,
  },
  tableFund: { width: 250, fontSize: 9, color: INK },
  tableAmount: {
    width: 266,
    fontSize: 9,
    fontFamily: "Open Sans", fontWeight: 700,
    color: NAVY,
    textAlign: "right",
  },
  alert: {
    marginTop: 6,
    backgroundColor: "#f8eeee",
    borderLeftWidth: 3,
    borderLeftColor: MULBERRY,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  alertText: { fontSize: 9, color: MULBERRY, lineHeight: 1.4 },
  body: { fontSize: 10, lineHeight: 1.45, color: "#374151" },
  cta: {
    marginTop: 14,
    backgroundColor: NAVY,
    borderRadius: 4,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  ctaKicker: {
    fontFamily: "Open Sans", fontWeight: 700,
    fontSize: 7.5,
    color: GOLD,
    marginBottom: 3,
  },
  ctaTitle: {
    width: 508,
    fontFamily: "Open Sans", fontWeight: 700,
    fontSize: 11,
    color: "#ffffff",
  },
  ctaBody: { width: 508, marginTop: 3, fontSize: 9, color: "#e6e7f2", lineHeight: 1.4 },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  footerGold: { height: 3, backgroundColor: GOLD },
  footerBar: {
    backgroundColor: NAVY,
    paddingTop: 7,
    paddingBottom: 8,
    paddingHorizontal: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  footerCopy: { width: 430 },
  footerBrand: { width: 400, color: "#ffffff", fontSize: 7.5, fontFamily: "Open Sans", fontWeight: 700 },
  footerFine: { width: 400, color: "#d9dbe8", fontSize: 7.5, marginTop: 1 },
  footerPage: {
    width: 90,
    color: "#ffffff",
    fontSize: 8,
    fontFamily: "Open Sans", fontWeight: 700,
    textAlign: "right",
  },
});

export function ReportHeader({ kicker }: { kicker: string }) {
  return (
    <View style={pdfStyles.header} fixed>
      <View style={pdfStyles.headerRow}>
        <Image style={pdfStyles.logo} src={UB_LOGO_DATA_URL} />
        <View>
          <Text style={pdfStyles.kicker}>{kicker.toUpperCase()}</Text>
          <Text style={pdfStyles.headerSite}>unitedbenefits.com</Text>
        </View>
      </View>
      <View style={pdfStyles.ruleNavy} />
      <View style={pdfStyles.ruleGold} />
    </View>
  );
}

export function ReportFooter() {
  return (
    <View style={pdfStyles.footer} fixed>
      <View style={pdfStyles.footerGold} />
      <View style={pdfStyles.footerBar}>
        <View style={pdfStyles.footerCopy}>
          <Text style={pdfStyles.footerBrand}>United Benefits  |  unitedbenefits.com</Text>
          <Text style={pdfStyles.footerFine}>
            Educational estimate only. Not financial, tax, or investment advice.
          </Text>
        </View>
        <Text
          style={pdfStyles.footerPage}
          render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
        />
      </View>
    </View>
  );
}

export function ReportTitleBlock({
  eyebrow,
  title,
  attribution,
  meta,
}: {
  eyebrow: string;
  title: string;
  attribution: string;
  meta?: string;
}) {
  return (
    <View>
      <Text style={pdfStyles.eyebrow}>{eyebrow.toUpperCase()}</Text>
      <Text style={pdfStyles.title}>{title}</Text>
      <Text style={pdfStyles.attribution}>{attribution}</Text>
      {meta ? <Text style={pdfStyles.meta}>{meta}</Text> : <View style={{ height: 10 }} />}
    </View>
  );
}

export function SectionHeading({ label }: { label: string }) {
  return (
    <View style={pdfStyles.section} wrap={false} minPresenceAhead={108}>
      <View style={pdfStyles.sectionRow}>
        <View style={pdfStyles.sectionBar} />
        <Text style={pdfStyles.sectionTitle}>{label}</Text>
      </View>
      <View style={pdfStyles.sectionRule} />
    </View>
  );
}

export interface KpiItem {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "good" | "alert";
}

export function KpiGrid({ items }: { items: KpiItem[] }) {
  const columns = items.length === 4 ? 2 : items.length >= 3 ? 3 : Math.max(1, items.length);
  const gap = 8;
  const cardWidth = (532 - gap * (columns - 1)) / columns;
  const textWidth = cardWidth - 16;
  const rows: KpiItem[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));

  return (
    <View>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={pdfStyles.kpiRow} wrap={false}>
          {row.map((item, index) => (
            <View
              key={`${item.label}-${index}`}
              style={[
                pdfStyles.kpiCard,
                { width: cardWidth },
                index > 0 ? { marginLeft: gap } : {},
                item.tone === "good" ? { borderTopColor: GREEN } : {},
                item.tone === "alert" ? { borderTopColor: MULBERRY } : {},
              ]}
            >
              <Text style={[pdfStyles.kpiLabel, { width: textWidth }]}>{item.label}</Text>
              <Text
                style={[
                  pdfStyles.kpiValue,
                  { width: textWidth },
                  item.tone === "good" ? { color: GREEN } : {},
                  item.tone === "alert" ? { color: MULBERRY } : {},
                ]}
              >
                {item.value}
              </Text>
              {item.sub ? (
                <Text style={[pdfStyles.kpiSub, { width: textWidth }]}>{item.sub}</Text>
              ) : null}
            </View>
          ))}
          {row.length < columns
            ? Array.from({ length: columns - row.length }).map((_, pad) => (
                <View key={pad} style={{ width: cardWidth, marginLeft: gap }} />
              ))
            : null}
        </View>
      ))}
    </View>
  );
}

export function KeyValueRows({
  rows,
}: {
  rows: { label: string; value: string; tone?: "default" | "good" | "alert" }[];
}) {
  return (
    <View>
      {rows.map((row) => (
        <View key={row.label} style={pdfStyles.row} wrap={false} minPresenceAhead={18}>
          <Text style={pdfStyles.rowLabel}>{row.label}</Text>
          <Text
            style={[
              pdfStyles.rowValue,
              row.tone === "good" ? { color: GREEN } : {},
              row.tone === "alert" ? { color: MULBERRY } : {},
            ]}
          >
            {row.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

function isTotalAllocation(label: string): boolean {
  return label === "TSP allocation total";
}

export function ProfileBlock({ facts }: { facts: LabeledValue[] }) {
  const { profile, allocation } = splitProfileFacts(facts);
  const notes = profile.filter((fact) => fact.label === "Client Notes");
  const shorts = profile.filter((fact) => fact.label !== "Client Notes");
  if (shorts.length === 0 && notes.length === 0 && allocation.length === 0) return null;

  return (
    <View>
      {shorts.length > 0 && (
        <>
          <SectionHeading label="Profile" />
          <KeyValueRows rows={shorts} />
        </>
      )}
      {notes.map((note) => (
        <View key={note.label} minPresenceAhead={36}>
          <Text style={pdfStyles.noteLabel}>{note.label}</Text>
          <Text style={pdfStyles.noteBody}>{note.value}</Text>
        </View>
      ))}
      {allocation.length > 0 && (
        <View wrap={false}>
          <SectionHeading label="TSP dollar allocation" />
          <View style={pdfStyles.tableHead} wrap={false}>
            <Text style={[pdfStyles.tableHeadText, { width: 250 }]}>Fund</Text>
            <Text style={[pdfStyles.tableHeadText, { width: 266, textAlign: "right" }]}>Amount</Text>
          </View>
          {allocation.map((row) => {
            const total = isTotalAllocation(row.label);
            return (
              <View
                key={row.label}
                style={[
                  pdfStyles.tableRow,
                  total ? { backgroundColor: IVORY, borderBottomWidth: 0 } : {},
                ]}
                wrap={false}
              >
                <Text style={[pdfStyles.tableFund, total ? { fontFamily: "Open Sans", fontWeight: 700 } : {}]}>
                  {total ? "Total" : row.label.replace(/^TSP /, "")}
                </Text>
                <Text style={pdfStyles.tableAmount}>{row.value}</Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

export function LedgerRow({
  color,
  label,
  value,
  emphasize = false,
}: {
  color?: string;
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <View
      wrap={false}
      style={[
        pdfStyles.row,
        emphasize ? { backgroundColor: IVORY, borderBottomWidth: 0, marginTop: 2, paddingHorizontal: 4 } : {},
      ]}
    >
      <View style={{ width: 310, flexDirection: "row", alignItems: "flex-start" }}>
        {color ? (
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: color,
              marginRight: 6,
              marginTop: 2,
            }}
          />
        ) : null}
        <Text
          style={{
            width: color ? 290 : 310,
            fontSize: emphasize ? 10 : 9,
            fontFamily: "Open Sans",
            fontWeight: emphasize ? 700 : 400,
            color: emphasize ? NAVY : INK,
            lineHeight: 1.35,
          }}
        >
          {label}
        </Text>
      </View>
      <Text
        style={{
          width: 210,
          textAlign: "right",
          fontSize: emphasize ? 10 : 9,
          fontFamily: "Open Sans", fontWeight: 700,
          color: NAVY,
          lineHeight: 1.35,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

export function AlertNote({ children }: { children: string }) {
  return (
    <View style={pdfStyles.alert} wrap={false} minPresenceAhead={28}>
      <Text style={pdfStyles.alertText}>{children}</Text>
    </View>
  );
}

export function BodyText({ children }: { children: string }) {
  return <Text style={[pdfStyles.body, { marginTop: 4 }]}>{children}</Text>;
}

export function NextStep({ title, body }: { title: string; body: string }) {
  return (
    <View style={pdfStyles.cta} wrap={false} minPresenceAhead={52}>
      <Text style={pdfStyles.ctaKicker}>NEXT STEP</Text>
      <Text style={pdfStyles.ctaTitle}>{title}</Text>
      <Text style={pdfStyles.ctaBody}>{body}</Text>
    </View>
  );
}

export function formatEligibilityDate(value: string | null | undefined): string {
  return displayIsoDate(value);
}
