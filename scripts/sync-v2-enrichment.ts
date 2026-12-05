import { getDb, readEnv } from "../src/lib/db";
import { fetchOpenAlexInstitution } from "./openalex-client";
import {
  isStemOptCip,
  mapCampusSetting,
  mapCarnegieTier,
} from "./stem-cip";

interface InstitutionTarget {
  unitid: number;
  inst_name: string;
  inst_control: number;
  website_url: string | null;
  state_abbr: string;
}

interface RawScorecardV2Item {
  id?: number | null;
  "school.carnegie_basic"?: number | null;
  "school.locale"?: number | null;
  "latest.student.demographics.race_ethnicity.non_resident_alien"?: number | null;
  "latest.student.demographics.student_faculty_ratio"?: number | null;
}

interface GuideSourceRow {
  unitid: number;
  min_toefl_ibt: number | null;
  min_ielts: number | null;
  duolingo_accepted: boolean;
  duolingo_min_score: number | null;
  english_waiver_available: boolean;
  recommended_gpa_us: number | null;
  application_deadline_fall: string | Date | null;
}

const CURATED_SYNONYMS: Record<number, string[]> = {
  104151: ["ASU", "Arizona State"],
  110404: ["Caltech", "CIT"],
  110635: ["UC Berkeley", "Cal", "Berkeley"],
  110644: ["UC Davis", "UCD"],
  110653: ["UC Irvine", "UCI"],
  110662: ["UCLA", "UC Los Angeles"],
  110680: ["UC San Diego", "UCSD"],
  122409: ["SDSU", "San Diego State"],
  122931: ["SCU", "Santa Clara"],
  123961: ["USC", "Southern Cal"],
  132709: ["Broward", "BC"],
  132903: ["UCF", "Central Florida"],
  133669: ["FAU", "Florida Atlantic"],
  133951: ["FIU", "Florida International"],
  134097: ["FSU", "Florida State"],
  134130: ["UF", "Florida", "Gators"],
  135717: ["MDC", "Miami Dade"],
  135726: ["UM", "UMiami", "Miami"],
  136215: ["NSU", "Nova"],
  136950: ["Rollins"],
  137351: ["USF", "South Florida"],
  137847: ["UTampa", "Tampa"],
  138187: ["Valencia", "Valencia College"],
  139755: ["Georgia Tech", "GT"],
  144050: ["UChicago", "Chicago"],
  145637: ["UIUC", "Illinois"],
  164580: ["Babson"],
  164748: ["Berklee"],
  164988: ["BU", "Boston U"],
  166027: ["Harvard"],
  166629: ["UMass", "UMass Amherst"],
  166683: ["MIT"],
  167358: ["NEU", "Northeastern"],
  190150: ["Columbia"],
  190415: ["Cornell"],
  191241: ["Fordham"],
  193900: ["NYU", "New York U"],
  194310: ["Pace"],
  195809: ["SJU", "St. John's"],
  196413: ["Syracuse", "SU", "Cuse"],
  198419: ["Duke"],
  200800: ["UAkron", "Akron", "UA", "Zips"],
  211440: ["CMU", "Carnegie Mellon"],
  215062: ["UPenn", "Penn"],
  225511: ["UH", "Houston"],
  227757: ["Rice"],
  228723: ["Texas A&M", "TAMU", "Aggies"],
  228778: ["UT Austin", "UT"],
  228787: ["UT Dallas", "UTD"],
  236948: ["UW", "UWash", "Washington"],
  243744: ["Stanford"],
};

interface VerifiedFrictionOverride {
  no_application_fee?: boolean;
  test_optional?: boolean;
  no_essay_required?: boolean;
  no_recommendation_required?: boolean;
  offers_pathway_program?: boolean;
  pathway_notes_pt?: string;
  commonapp_member_id?: string;
  virtual_tour_url?: string;
}

const VERIFIED_FRICTION_OVERRIDES: Record<number, VerifiedFrictionOverride> = {
  200800: {
    no_application_fee: true,
    test_optional: true,
    no_essay_required: false,
    no_recommendation_required: false,
    offers_pathway_program: true,
    pathway_notes_pt:
      "English Language Institute (ELI) no campus permite admissão condicional caso o candidato ainda não tenha atingido TOEFL 71 / Duolingo 95.",
  },
  133951: {
    no_application_fee: false,
    test_optional: false,
    offers_pathway_program: true,
    pathway_notes_pt:
      "Oferece trilhas Global First Year / Academic Accelerator (2 ou 3 semestres) com suporte acadêmico, visto F-1 e preparação ESL.",
  },
  104151: {
    no_application_fee: false,
    test_optional: true,
    no_essay_required: true,
    no_recommendation_required: true,
    offers_pathway_program: true,
    commonapp_member_id: "901",
    pathway_notes_pt:
      "Possui Global Launch ESL no campus para admissão condicional e processo sem redação obrigatória no Common App para calouros.",
  },
  164988: {
    no_application_fee: false,
    test_optional: true,
    no_essay_required: false,
    no_recommendation_required: false,
    offers_pathway_program: false,
    commonapp_member_id: "38",
    virtual_tour_url: "https://www.youvisit.com/",
  },
  135717: {
    no_application_fee: false,
    test_optional: true,
    no_essay_required: true,
    no_recommendation_required: true,
    offers_pathway_program: true,
    pathway_notes_pt:
      "English for Academic Purposes (EAP) dispensa TOEFL prévio e prepara transferência 2+2 para universidades públicas da Flórida.",
  },
  138187: {
    no_application_fee: false,
    test_optional: true,
    no_essay_required: true,
    no_recommendation_required: true,
    offers_pathway_program: true,
    pathway_notes_pt:
      "Intensive English Program (IEP) integrado + garantia DirectConnect para transferência à UCF após o Associate Degree.",
  },
  132709: {
    no_application_fee: false,
    test_optional: true,
    no_essay_required: true,
    no_recommendation_required: true,
    offers_pathway_program: true,
    pathway_notes_pt:
      "Trilha de inglês acadêmico no campus e transferência facilitada 2+2 no sistema universitário da Flórida.",
  },
  166683: {
    test_optional: false,
    offers_pathway_program: false,
  },
  110404: {
    test_optional: false,
    offers_pathway_program: false,
  },
  166027: {
    test_optional: false,
    offers_pathway_program: false,
  },
  134130: {
    test_optional: false,
    offers_pathway_program: false,
  },
  134097: {
    test_optional: false,
    offers_pathway_program: false,
  },
};

function buildEnglishEntryMatrix(guide: GuideSourceRow, hasPathway: boolean) {
  const directToefl = guide.min_toefl_ibt ?? 79;
  const directIelts = guide.min_ielts ?? 6.5;
  const directDet = guide.duolingo_accepted ? guide.duolingo_min_score ?? 105 : null;

  const tiers: Array<{
    tier: string;
    label_pt: string;
    toefl: string;
    ielts: string;
    duolingo: string;
    note_pt: string;
  }> = [
    {
      tier: "direct",
      label_pt: "Admissão Direta (Graduação)",
      toefl: `${directToefl}+`,
      ielts: `${directIelts.toFixed(1)}+`,
      duolingo: directDet !== null ? `${directDet}+` : "Não aceito",
      note_pt: "Ingresso imediato nas matérias regulares do curso escolhido.",
    },
  ];

  if (hasPathway || guide.english_waiver_available) {
    tiers.push({
      tier: "pathway",
      label_pt: "Pathway / Accelerator (2-3 semestres)",
      toefl: `${Math.max(55, directToefl - 15)}–${Math.max(60, directToefl - 1)}`,
      ielts: `${Math.max(5.0, directIelts - 1.0).toFixed(1)}–${(directIelts - 0.5).toFixed(1)}`,
      duolingo: directDet !== null ? `${Math.max(85, directDet - 15)}–${directDet - 5}` : "Sob consulta",
      note_pt: "Combina créditos acadêmicos com reforço de inglês no campus sem perder o semestre.",
    });
    tiers.push({
      tier: "esl",
      label_pt: "Inglês Intensivo / Condicional (ESL)",
      toefl: `Abaixo de ${Math.max(55, directToefl - 15)}`,
      ielts: `Abaixo de ${Math.max(5.0, directIelts - 1.0).toFixed(1)}`,
      duolingo: directDet !== null ? `Abaixo de ${Math.max(85, directDet - 15)}` : "Nivelamento local",
      note_pt: "Carta condicional sujeita à conclusão do módulo de inglês acadêmico da universidade.",
    });
  }

  return {
    brazil_diploma_rule_pt:
      "Certificado de Conclusão do Ensino Médio + Histórico Escolar (escala 0-10 traduzida)",
    tiers,
  };
}

function addDaysIso(rawDate: string | Date | null, days: number): string | null {
  if (!rawDate) return null;
  const iso = rawDate instanceof Date ? rawDate.toISOString().slice(0, 10) : String(rawDate).slice(0, 10);
  const parsed = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

function computeFallArrivalIso(rawDeadline: string | Date | null): string | null {
  if (!rawDeadline) return "2027-08-18";
  const iso = rawDeadline instanceof Date ? rawDeadline.toISOString().slice(0, 10) : String(rawDeadline).slice(0, 10);
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  if (!Number.isFinite(year) || !Number.isFinite(month)) return "2027-08-18";
  // Nov/Dec deadlines are for the following calendar year's Fall term; Jan–Jul deadlines are same-year Fall.
  const arrivalYear = month >= 9 ? year + 1 : year;
  return `${arrivalYear}-08-18`;
}

export async function syncV2Enrichment(): Promise<void> {
  const apiKey = readEnv("SCORECARD_API_KEY")?.trim() || "DEMO_KEY";
  const sql = getDb();

  try {
    const institutions = await sql<InstitutionTarget[]>`
      SELECT unitid, inst_name, inst_control, website_url, state_abbr
      FROM institutions
      ORDER BY unitid ASC
    `;

    console.log(`[sync-v2] Enriching ${institutions.length} institutions...`);

    // 1. College Scorecard extended institutional characteristics & demographics
    const fields = [
      "id",
      "school.carnegie_basic",
      "school.locale",
      "latest.student.demographics.race_ethnicity.non_resident_alien",
      "latest.student.demographics.student_faculty_ratio",
    ].join(",");

    const scMap = new Map<number, RawScorecardV2Item>();
    for (let i = 0; i < institutions.length; i += 50) {
      const batch = institutions.slice(i, i + 50).map((r) => r.unitid);
      const url = `https://api.data.gov/ed/collegescorecard/v1/schools?api_key=${encodeURIComponent(
        apiKey
      )}&id=${batch.join(",")}&per_page=100&fields=${encodeURIComponent(fields)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) {
        throw new Error(`College Scorecard v2 HTTP ${res.status}`);
      }
      const json = (await res.json()) as { results?: RawScorecardV2Item[] };
      for (const item of json.results ?? []) {
        if (item.id) scMap.set(Number(item.id), item);
      }
    }
    console.log(`[sync-v2] Fetched College Scorecard metadata for ${scMap.size} institutions.`);

    // 2. OpenAlex research telemetry (sequential polite bursts of 4)
    const oaMap = new Map<
      number,
      { id: string; works: number; cited: number; hIndex: number | null }
    >();
    for (let i = 0; i < institutions.length; i += 4) {
      const chunk = institutions.slice(i, i + 4);
      const results = await Promise.allSettled(
        chunk.map(async (inst) => {
          const oa = await fetchOpenAlexInstitution(inst.inst_name, inst.website_url);
          return { unitid: inst.unitid, oa };
        })
      );
      for (const res of results) {
        if (res.status === "fulfilled" && res.value.oa) {
          oaMap.set(res.value.unitid, {
            id: res.value.oa.openalex_id,
            works: res.value.oa.works_count,
            cited: res.value.oa.cited_by_count,
            hIndex: res.value.oa.h_index,
          });
        }
      }
    }
    console.log(`[sync-v2] Matched OpenAlex telemetry for ${oaMap.size}/${institutions.length} institutions.`);

    // 3. Persist institutions, metrics, DHS STEM OPT majors, and Brazil guide enrichment
    const guides = await sql<GuideSourceRow[]>`
      SELECT
        unitid,
        min_toefl_ibt,
        min_ielts,
        COALESCE(duolingo_accepted, FALSE) AS duolingo_accepted,
        duolingo_min_score,
        COALESCE(english_waiver_available, FALSE) AS english_waiver_available,
        recommended_gpa_us,
        application_deadline_fall
      FROM institution_brazil_guides
    `;
    const guideMap = new Map(guides.map((g) => [g.unitid, g]));

    const allMajors = await sql<{ id: number; unitid: number; cipcode: number }[]>`
      SELECT id, unitid, cipcode FROM institution_majors
    `;

    await sql.begin(async (tx) => {
      // Tag STEM OPT majors first
      const stemIds: number[] = [];
      const nonStemIds: number[] = [];
      for (const row of allMajors) {
        if (isStemOptCip(Number(row.cipcode))) {
          stemIds.push(row.id);
        } else {
          nonStemIds.push(row.id);
        }
      }

      if (stemIds.length > 0) {
        await tx`UPDATE institution_majors SET is_stem_opt = TRUE WHERE id = ANY(${stemIds})`;
      }
      if (nonStemIds.length > 0) {
        await tx`UPDATE institution_majors SET is_stem_opt = FALSE WHERE id = ANY(${nonStemIds})`;
      }

      // Compute STEM major counts per unitid on latest year
      await tx`
        WITH latest_major_year AS (
          SELECT unitid, MAX(academic_year) AS max_year
          FROM institution_majors
          GROUP BY unitid
        ),
        stem_counts AS (
          SELECT m.unitid, COUNT(*) FILTER (WHERE m.is_stem_opt = TRUE)::int AS stem_count
          FROM institution_majors m
          JOIN latest_major_year ly ON ly.unitid = m.unitid AND ly.max_year = m.academic_year
          GROUP BY m.unitid
        )
        UPDATE institution_metrics im
        SET
          stem_majors_count = COALESCE(sc.stem_count, 0),
          has_stem_opt_majors = COALESCE(sc.stem_count, 0) > 0
        FROM stem_counts sc
        WHERE im.unitid = sc.unitid
      `;

      for (const inst of institutions) {
        const sc = scMap.get(inst.unitid);
        const oa = oaMap.get(inst.unitid);
        const synonyms = CURATED_SYNONYMS[inst.unitid] ?? [];
        const carnegieTier = mapCarnegieTier(sc?.["school.carnegie_basic"]);
        const campusSetting = mapCampusSetting(sc?.["school.locale"]);

        await tx`
          UPDATE institutions
          SET
            alternate_names = ${tx.array(synonyms, 25)},
            campus_setting = COALESCE(${campusSetting}, campus_setting),
            carnegie_tier = COALESCE(${carnegieTier}, carnegie_tier),
            openalex_id = COALESCE(${oa?.id ?? null}, openalex_id),
            openalex_works_count = COALESCE(${oa?.works ?? null}, openalex_works_count),
            openalex_cited_by_count = COALESCE(${oa?.cited ?? null}, openalex_cited_by_count),
            openalex_h_index = COALESCE(${oa?.hIndex ?? null}, openalex_h_index)
          WHERE unitid = ${inst.unitid}
        `;

        const rawIntlShare = sc?.["latest.student.demographics.race_ethnicity.non_resident_alien"];
        const intlSharePct =
          typeof rawIntlShare === "number" && Number.isFinite(rawIntlShare)
            ? Math.round(rawIntlShare * 10000) / 100
            : null;
        const sfRatio = sc?.["latest.student.demographics.student_faculty_ratio"];
        const sfClean =
          typeof sfRatio === "number" && Number.isFinite(sfRatio) && sfRatio > 0
            ? Math.round(sfRatio * 10) / 10
            : null;

        await tx`
          UPDATE institution_metrics
          SET
            intl_student_share = COALESCE(${intlSharePct}, intl_student_share),
            student_faculty_ratio = COALESCE(${sfClean}, student_faculty_ratio)
          WHERE unitid = ${inst.unitid}
            AND academic_year = (
              SELECT MAX(academic_year) FROM institution_metrics WHERE unitid = ${inst.unitid}
            )
        `;

        const guide = guideMap.get(inst.unitid);
        if (guide) {
          const override = VERIFIED_FRICTION_OVERRIDES[inst.unitid] ?? {};
          const isCommunity = inst.inst_control === 1 && (carnegieTier?.startsWith("Associate") ?? false);
          const hasPathway =
            override.offers_pathway_program ??
            (guide.english_waiver_available || isCommunity);
          const testOptional = override.test_optional ?? true;
          const noFee = override.no_application_fee ?? false;
          const noEssay = override.no_essay_required ?? isCommunity;
          const noRec = override.no_recommendation_required ?? isCommunity;
          const gpaBr10 =
            guide.recommended_gpa_us !== null
              ? Math.round(((guide.recommended_gpa_us / 4) * 10) * 10) / 10
              : null;
          const matrix = buildEnglishEntryMatrix(guide, hasPathway);
          const i20Date = addDaysIso(guide.application_deadline_fall, 45);
          const arrivalDate = computeFallArrivalIso(guide.application_deadline_fall);

          await tx`
            UPDATE institution_brazil_guides
            SET
              no_application_fee = ${noFee},
              test_optional = ${testOptional},
              no_essay_required = ${noEssay},
              no_recommendation_required = ${noRec},
              offers_pathway_program = ${hasPathway},
              pathway_notes_pt = COALESCE(${override.pathway_notes_pt ?? null}, pathway_notes_pt),
              english_entry_matrix = ${tx.json(matrix)},
              brazil_gpa_min_10 = COALESCE(${gpaBr10}, brazil_gpa_min_10),
              i20_deadline_fall = COALESCE(${i20Date}, i20_deadline_fall),
              arrival_date_fall = COALESCE(${arrivalDate}, arrival_date_fall),
              commonapp_member_id = COALESCE(${override.commonapp_member_id ?? null}, commonapp_member_id),
              virtual_tour_url = COALESCE(${override.virtual_tour_url ?? null}, virtual_tour_url)
            WHERE unitid = ${inst.unitid}
          `;
        }
      }
    });

    console.log("[sync-v2] Enrichment committed cleanly.");
  } finally {
    await sql.end({ timeout: 5 });
  }
}

if (import.meta.main) {
  syncV2Enrichment().catch((err) => {
    console.error("[sync-v2] Failed:", err);
    process.exit(1);
  });
}
