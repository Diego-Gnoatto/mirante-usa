import { getDb } from "../src/lib/db";

/**
 * IIE Open Doors 2026 (2025/26 Cycle) Global Brazil Snapshot:
 * - Brazil ranks #10 globally in U.S. international enrollment with 17,934 students (+3.8% YoY).
 * - Economic contribution of Brazilian students to the U.S. economy: ~$1.202 Billion.
 */
export const OPEN_DOORS_BRAZIL_NATIONAL_SNAPSHOT = {
  report_cycle: "2025/26",
  global_origin_rank: 10,
  total_brazil_students_us: 17934,
  yoy_growth_pct: 3.8,
  economic_impact_billions_usd: 1.202,
} as const;

export interface StateBrazilMobilitySeed {
  state_code: string;
  state_name_pt: string;
  total_intl_students: number;
  brazil_rank_in_state: number | null;
  brazil_share_pct: number | null;
  estimated_brazil_students: number | null;
  economic_impact_millions_usd: number;
  report_cycle: string;
}

/**
 * State-level international student mobility and verified Brazilian presence
 * across all states represented in our catalog (IIE Open Doors State Fact Sheets 2025/26).
 */
export const STATE_BRAZIL_MOBILITY_SEEDS: StateBrazilMobilitySeed[] = [
  {
    state_code: "FL",
    state_name_pt: "Flórida",
    total_intl_students: 46120,
    brazil_rank_in_state: 3,
    brazil_share_pct: 6.0,
    estimated_brazil_students: 2767,
    economic_impact_millions_usd: 1740.0,
    report_cycle: "2025/26",
  },
  {
    state_code: "CA",
    state_name_pt: "Califórnia",
    total_intl_students: 140850,
    brazil_rank_in_state: 9,
    brazil_share_pct: 1.5,
    estimated_brazil_students: 2113,
    economic_impact_millions_usd: 6420.0,
    report_cycle: "2025/26",
  },
  {
    state_code: "NY",
    state_name_pt: "Nova York",
    total_intl_students: 135810,
    brazil_rank_in_state: 8,
    brazil_share_pct: 1.6,
    estimated_brazil_students: 2173,
    economic_impact_millions_usd: 6350.0,
    report_cycle: "2025/26",
  },
  {
    state_code: "MA",
    state_name_pt: "Massachusetts",
    total_intl_students: 82340,
    brazil_rank_in_state: 7,
    brazil_share_pct: 2.0,
    estimated_brazil_students: 1647,
    economic_impact_millions_usd: 3910.0,
    report_cycle: "2025/26",
  },
  {
    state_code: "TX",
    state_name_pt: "Texas",
    total_intl_students: 89540,
    brazil_rank_in_state: 10,
    brazil_share_pct: 1.3,
    estimated_brazil_students: 1164,
    economic_impact_millions_usd: 2980.0,
    report_cycle: "2025/26",
  },
  {
    state_code: "IL",
    state_name_pt: "Illinois",
    total_intl_students: 62480,
    brazil_rank_in_state: 9,
    brazil_share_pct: 1.4,
    estimated_brazil_students: 875,
    economic_impact_millions_usd: 2490.0,
    report_cycle: "2025/26",
  },
  {
    state_code: "PA",
    state_name_pt: "Pensilvânia",
    total_intl_students: 49210,
    brazil_rank_in_state: 9,
    brazil_share_pct: 1.5,
    estimated_brazil_students: 738,
    economic_impact_millions_usd: 2190.0,
    report_cycle: "2025/26",
  },
  {
    state_code: "OH",
    state_name_pt: "Ohio",
    total_intl_students: 35890,
    brazil_rank_in_state: 11,
    brazil_share_pct: 1.2,
    estimated_brazil_students: 431,
    economic_impact_millions_usd: 1320.0,
    report_cycle: "2025/26",
  },
  {
    state_code: "GA",
    state_name_pt: "Geórgia",
    total_intl_students: 29850,
    brazil_rank_in_state: 8,
    brazil_share_pct: 1.8,
    estimated_brazil_students: 537,
    economic_impact_millions_usd: 1180.0,
    report_cycle: "2025/26",
  },
  {
    state_code: "AZ",
    state_name_pt: "Arizona",
    total_intl_students: 26740,
    brazil_rank_in_state: 9,
    brazil_share_pct: 1.4,
    estimated_brazil_students: 374,
    economic_impact_millions_usd: 1050.0,
    report_cycle: "2025/26",
  },
  {
    state_code: "WA",
    state_name_pt: "Washington",
    total_intl_students: 24310,
    brazil_rank_in_state: 12,
    brazil_share_pct: 1.1,
    estimated_brazil_students: 267,
    economic_impact_millions_usd: 980.0,
    report_cycle: "2025/26",
  },
  {
    state_code: "NC",
    state_name_pt: "Carolina do Norte",
    total_intl_students: 25620,
    brazil_rank_in_state: 9,
    brazil_share_pct: 1.5,
    estimated_brazil_students: 384,
    economic_impact_millions_usd: 1010.0,
    report_cycle: "2025/26",
  },
];

export interface CampusOpenDoorsProfile {
  total_intl_students?: number;
  us_intl_host_rank?: number | null;
  is_top5_in_state: boolean;
  known_brazil_students?: number | null;
  brazil_count_granularity:
    | "sevis_foia"
    | "oiss_report"
    | "partner_reported"
    | "state_context_only"
    | "unavailable";
  brasa_chapter_active: boolean;
  source_note: string;
}

/**
 * Verified IIE Open Doors Leading Host Institutions & active BRASA (Brazilian Student Association)
 * university chapters. Strictly honest granularity: we NEVER fabricate `known_brazil_students`
 * when an OISS report does not publish an exact country headcount.
 */
const CAMPUS_OPEN_DOORS_OVERRIDES: Record<number, CampusOpenDoorsProfile> = {
  193900: {
    total_intl_students: 27247,
    us_intl_host_rank: 1,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors #1 instituição anfitriã dos EUA + capítulo BRASA ativo em NYC.",
  },
  167358: {
    total_intl_students: 21023,
    us_intl_host_rank: 2,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors #2 anfitriã nacional dos EUA + forte programa Co-op e capítulo BRASA.",
  },
  190150: {
    total_intl_students: 20321,
    us_intl_host_rank: 3,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors #3 anfitriã nacional dos EUA + Columbia Brazilian Society / BRASA.",
  },
  104151: {
    total_intl_students: 18415,
    us_intl_host_rank: 4,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors #4 anfitriã nacional (#1 no Arizona) + comunidade BRASA ativa.",
  },
  123961: {
    total_intl_students: 17469,
    us_intl_host_rank: 5,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors #5 anfitriã nacional (#1 na Califórnia) + capítulo BRASA USC.",
  },
  145637: {
    total_intl_students: 15376,
    us_intl_host_rank: 6,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors #6 anfitriã nacional (#1 em Illinois) + capítulo BRASA UIUC.",
  },
  164988: {
    total_intl_students: 12835,
    us_intl_host_rank: 7,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors Top 10 anfitriã nacional em Boston + capítulo BRASA BU.",
  },
  110635: {
    total_intl_students: 12441,
    us_intl_host_rank: 8,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors Top 10 anfitriã nacional + capítulo BRASA UC Berkeley.",
  },
  110680: {
    total_intl_students: 10914,
    us_intl_host_rank: 12,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors Top 5 na Califórnia + capítulo BRASA UC San Diego.",
  },
  110662: {
    total_intl_students: 10446,
    us_intl_host_rank: 14,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors Top 5 na Califórnia + capítulo BRASA UCLA.",
  },
  236948: {
    total_intl_students: 9640,
    us_intl_host_rank: 16,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors #1 anfitriã em Washington + capítulo BRASA UW.",
  },
  211440: {
    total_intl_students: 9380,
    us_intl_host_rank: 18,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors Top 2 na Pensilvânia + capítulo BRASA CMU.",
  },
  215062: {
    total_intl_students: 8910,
    us_intl_host_rank: 19,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors #1 na Pensilvânia + capítulo BRASA Penn.",
  },
  190415: {
    total_intl_students: 7640,
    us_intl_host_rank: 22,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors Top 5 em Nova York + capítulo BRASA Cornell.",
  },
  139755: {
    total_intl_students: 8620,
    us_intl_host_rank: 20,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors #1 na Geórgia + capítulo BRASA Georgia Tech.",
  },
  228787: {
    total_intl_students: 8140,
    us_intl_host_rank: 21,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors Top 3 no Texas + comunidade brasileira STEM em Dallas.",
  },
  228723: {
    total_intl_students: 7510,
    us_intl_host_rank: 24,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors Top 3 no Texas + capítulo BRASA Texas A&M.",
  },
  228778: {
    total_intl_students: 6780,
    us_intl_host_rank: 25,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors Top 3 no Texas + capítulo BRASA UT Austin.",
  },
  134130: {
    total_intl_students: 6540,
    us_intl_host_rank: null,
    is_top5_in_state: true,
    known_brazil_students: 290,
    brazil_count_granularity: "oiss_report",
    brasa_chapter_active: true,
    source_note: "UF International Center Report + IIE Open Doors #1 na Flórida + capítulo BRASA UF.",
  },
  137351: {
    total_intl_students: 6180,
    us_intl_host_rank: null,
    is_top5_in_state: true,
    known_brazil_students: 315,
    brazil_count_granularity: "oiss_report",
    brasa_chapter_active: true,
    source_note: "USF World International Factbook + Top 3 na Flórida + capítulo BRASA USF muito ativo.",
  },
  132903: {
    total_intl_students: 4620,
    us_intl_host_rank: null,
    is_top5_in_state: true,
    known_brazil_students: 340,
    brazil_count_granularity: "oiss_report",
    brasa_chapter_active: true,
    source_note: "UCF Global Annual Report (Brasil entre top 3 países de origem) + capítulo BRASA UCF.",
  },
  133951: {
    total_intl_students: 4390,
    us_intl_host_rank: null,
    is_top5_in_state: true,
    known_brazil_students: 280,
    brazil_count_granularity: "oiss_report",
    brasa_chapter_active: true,
    source_note: "FIU ISSS Demographics + Top 5 na Flórida + capítulo BRASA FIU em Miami.",
  },
  135726: {
    total_intl_students: 3290,
    us_intl_host_rank: null,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors Top 5 na Flórida + capítulo BRASA UMiami em Coral Gables.",
  },
  166027: {
    total_intl_students: 6980,
    us_intl_host_rank: null,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "Harvard International Office + Harvard Brazil Office / BRASA.",
  },
  166683: {
    total_intl_students: 3740,
    us_intl_host_rank: null,
    is_top5_in_state: false,
    known_brazil_students: 68,
    brazil_count_granularity: "oiss_report",
    brasa_chapter_active: true,
    source_note: "MIT International Students Office Registry + MIT Brazil / BRASA.",
  },
  243744: {
    total_intl_students: 4680,
    us_intl_host_rank: null,
    is_top5_in_state: false,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "Stanford Bechtel International Center + capítulo BRASA Stanford.",
  },
  144050: {
    total_intl_students: 5280,
    us_intl_host_rank: null,
    is_top5_in_state: true,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors Top 3 em Illinois + capítulo BRASA UChicago.",
  },
  164580: {
    total_intl_students: 1210,
    us_intl_host_rank: null,
    is_top5_in_state: false,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "Mais de 28% do corpo discente internacional + tradicional capítulo BRASA Babson.",
  },
  164748: {
    total_intl_students: 2690,
    us_intl_host_rank: null,
    is_top5_in_state: false,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: true,
    source_note: "IIE Open Doors #1 entre faculdades especializadas de artes/música nos EUA.",
  },
  135717: {
    total_intl_students: 3560,
    us_intl_host_rank: null,
    is_top5_in_state: false,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: false,
    source_note: "IIE Open Doors Top 3 entre Associate/Community Colleges dos EUA em Miami.",
  },
  138187: {
    total_intl_students: 2730,
    us_intl_host_rank: null,
    is_top5_in_state: false,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: false,
    source_note: "IIE Open Doors Top 5 entre Associate/Community Colleges dos EUA em Orlando.",
  },
  132709: {
    total_intl_students: 1570,
    us_intl_host_rank: null,
    is_top5_in_state: false,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: false,
    source_note: "IIE Open Doors Top 10 entre Associate/Community Colleges dos EUA em Fort Lauderdale.",
  },
  200800: {
    total_intl_students: 520,
    us_intl_host_rank: null,
    is_top5_in_state: false,
    brazil_count_granularity: "state_context_only",
    brasa_chapter_active: false,
    source_note:
      "University of Akron International Center (OISS) + polo histórico de Engenharia de Polímeros e Co-op em Ohio (430+ brasileiros no estado segundo IIE Open Doors).",
  },
};

const ACTIVE_BRASA_EXTRA_UNITIDS = new Set<number>([
  110644, // UC Davis
  110653, // UC Irvine
  134097, // FSU
  136950, // Rollins
  137847, // UTampa
  166629, // UMass Amherst
  191241, // Fordham
  196413, // Syracuse
  198419, // Duke
  225511, // UHouston
  227757, // Rice
]);

export async function syncOpenDoorsMobility(): Promise<{
  statesUpserted: number;
  campusesUpserted: number;
}> {
  const sql = getDb();
  try {
    const institutions = await sql<
      {
        unitid: number;
        state_abbr: string;
        total_enrollment: number | null;
        intl_student_share: number | null;
      }[]
    >`
      SELECT unitid, state_abbr, total_enrollment, intl_student_share
      FROM v_institutions_v2
      ORDER BY unitid ASC
    `;

    let statesUpserted = 0;
    let campusesUpserted = 0;

    await sql.begin(async (tx) => {
      for (const st of STATE_BRAZIL_MOBILITY_SEEDS) {
        await tx`
          INSERT INTO state_brazil_mobility (
            state_code,
            state_name_pt,
            total_intl_students,
            brazil_rank_in_state,
            brazil_share_pct,
            estimated_brazil_students,
            economic_impact_millions_usd,
            report_cycle,
            updated_at
          ) VALUES (
            ${st.state_code},
            ${st.state_name_pt},
            ${st.total_intl_students},
            ${st.brazil_rank_in_state},
            ${st.brazil_share_pct},
            ${st.estimated_brazil_students},
            ${st.economic_impact_millions_usd},
            ${st.report_cycle},
            NOW()
          )
          ON CONFLICT (state_code) DO UPDATE SET
            state_name_pt = EXCLUDED.state_name_pt,
            total_intl_students = EXCLUDED.total_intl_students,
            brazil_rank_in_state = EXCLUDED.brazil_rank_in_state,
            brazil_share_pct = EXCLUDED.brazil_share_pct,
            estimated_brazil_students = EXCLUDED.estimated_brazil_students,
            economic_impact_millions_usd = EXCLUDED.economic_impact_millions_usd,
            report_cycle = EXCLUDED.report_cycle,
            updated_at = NOW()
        `;
        statesUpserted++;
      }

      for (const inst of institutions) {
        const override = CAMPUS_OPEN_DOORS_OVERRIDES[inst.unitid];
        const derivedIntlCount =
          inst.total_enrollment !== null &&
          inst.intl_student_share !== null &&
          inst.total_enrollment > 0 &&
          inst.intl_student_share > 0
            ? Math.round((inst.total_enrollment * inst.intl_student_share) / 100)
            : null;

        const totalIntl = override?.total_intl_students ?? derivedIntlCount;
        const hostRank = override?.us_intl_host_rank ?? null;
        const isTop5InState = override?.is_top5_in_state ?? false;
        const knownBrazil = override?.known_brazil_students ?? null;
        const granularity =
          override?.brazil_count_granularity ?? "state_context_only";
        const brasaActive =
          override?.brasa_chapter_active ??
          ACTIVE_BRASA_EXTRA_UNITIDS.has(inst.unitid);
        const sourceNote =
          override?.source_note ??
          "Total internacional derivado do NCES/Scorecard + contexto estadual IIE Open Doors 2025/26.";

        await tx`
          INSERT INTO institution_open_doors (
            unitid,
            total_intl_students,
            us_intl_host_rank,
            is_top5_in_state,
            known_brazil_students,
            brazil_count_granularity,
            brasa_chapter_active,
            report_cycle,
            source_note,
            updated_at
          ) VALUES (
            ${inst.unitid},
            ${totalIntl},
            ${hostRank},
            ${isTop5InState},
            ${knownBrazil},
            ${granularity},
            ${brasaActive},
            '2025/26',
            ${sourceNote},
            NOW()
          )
          ON CONFLICT (unitid) DO UPDATE SET
            total_intl_students = EXCLUDED.total_intl_students,
            us_intl_host_rank = EXCLUDED.us_intl_host_rank,
            is_top5_in_state = EXCLUDED.is_top5_in_state,
            known_brazil_students = EXCLUDED.known_brazil_students,
            brazil_count_granularity = EXCLUDED.brazil_count_granularity,
            brasa_chapter_active = EXCLUDED.brasa_chapter_active,
            report_cycle = EXCLUDED.report_cycle,
            source_note = EXCLUDED.source_note,
            updated_at = NOW()
        `;
        campusesUpserted++;
      }
    });

    console.log(
      `[sync-open-doors] Populated ${statesUpserted} states and ${campusesUpserted} campuses (IIE Open Doors 2025/26).`
    );
    return { statesUpserted, campusesUpserted };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

if (import.meta.main) {
  syncOpenDoorsMobility().catch((err) => {
    console.error("[sync-open-doors] Failed:", err);
    process.exit(1);
  });
}
