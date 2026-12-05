import type postgres from "postgres";
import { getDb } from "../src/lib/db";

export interface InstitutionSeedTarget {
  unitid: number;
  inst_name: string;
  inst_control: number;
  state_abbr: string;
}

export interface BrazilGuideSeedRow {
  unitid: number;
  min_toefl_ibt: number | null;
  min_ielts: number | null;
  duolingo_accepted: boolean;
  duolingo_min_score: number | null;
  english_waiver_available: boolean;
  recommended_gpa_us: number | null;
  requires_wes_evaluation: boolean;
  accepts_enem: boolean;
  intl_scholarships_available: boolean;
  scholarship_notes_pt: string | null;
  application_deadline_fall: string | null;
  partner_affiliate_url: null;
  curator_notes_pt: string | null;
}

type BrazilGuidePreset = Omit<BrazilGuideSeedRow, "unitid" | "partner_affiliate_url">;

export const TOP_10_BRAZIL_GUIDE_PRESETS: Record<number, BrazilGuidePreset> = {
  134130: {
    min_toefl_ibt: 80,
    min_ielts: 6.0,
    duolingo_accepted: true,
    duolingo_min_score: 110,
    english_waiver_available: false,
    recommended_gpa_us: 3.6,
    requires_wes_evaluation: true,
    accepts_enem: false,
    intl_scholarships_available: true,
    scholarship_notes_pt:
      "Bolsas de mérito limitadas para calouros internacionais com destaque acadêmico; alunos de pós-graduação podem concorrer a assistantships.",
    application_deadline_fall: "2026-11-01",
    curator_notes_pt:
      "Uma das públicas mais procuradas por brasileiros na Flórida. Exige avaliação de histórico escolar (NACES/WES) para diplomas emitidos fora dos EUA.",
  },
  135717: {
    min_toefl_ibt: 61,
    min_ielts: 5.5,
    duolingo_accepted: true,
    duolingo_min_score: 95,
    english_waiver_available: true,
    recommended_gpa_us: 2.5,
    requires_wes_evaluation: false,
    accepts_enem: false,
    intl_scholarships_available: true,
    scholarship_notes_pt:
      "Oferece bolsas institucionais e opção de pathway acessível antes da transferência (2+2) para universidades da Flórida.",
    application_deadline_fall: "2026-05-01",
    curator_notes_pt:
      "Porta de entrada muito popular em Miami para estudantes brasileiros, com opção de EAP (Inglês Acadêmico) no campus para dispensa do TOEFL na admissão.",
  },
  138187: {
    min_toefl_ibt: 61,
    min_ielts: 5.5,
    duolingo_accepted: true,
    duolingo_min_score: 95,
    english_waiver_available: true,
    recommended_gpa_us: 2.5,
    requires_wes_evaluation: false,
    accepts_enem: false,
    intl_scholarships_available: true,
    scholarship_notes_pt:
      "Tuition significativamente menor que universidades de 4 anos e programa DirectConnect to UCF garantido após o Associate Degree.",
    application_deadline_fall: "2026-05-15",
    curator_notes_pt:
      "Excelente custo-benefício em Orlando com transferência direta para a UCF. Aceita programa intensivo de inglês como alternativa ao TOEFL.",
  },
  132903: {
    min_toefl_ibt: 80,
    min_ielts: 6.5,
    duolingo_accepted: true,
    duolingo_min_score: 115,
    english_waiver_available: false,
    recommended_gpa_us: 3.3,
    requires_wes_evaluation: true,
    accepts_enem: false,
    intl_scholarships_available: true,
    scholarship_notes_pt:
      "Programa Pegasus e bolsas de mérito para estudantes internacionais; forte conexão com o setor de engenharia e tecnologia de Orlando.",
    application_deadline_fall: "2026-03-01",
    curator_notes_pt:
      "Comunidade brasileira ativa em Orlando. Recomenda-se enviar o histórico traduzido e avaliado com antecedência para cumprir os prazos de visto F-1.",
  },
  133951: {
    min_toefl_ibt: 80,
    min_ielts: 6.5,
    duolingo_accepted: true,
    duolingo_min_score: 110,
    english_waiver_available: true,
    recommended_gpa_us: 3.2,
    requires_wes_evaluation: true,
    accepts_enem: false,
    intl_scholarships_available: true,
    scholarship_notes_pt:
      "Bolsas de mérito internacionais (Ambassador e Presidential) e isenção parcial de out-of-state tuition para perfis elegíveis.",
    application_deadline_fall: "2026-04-01",
    curator_notes_pt:
      "Localizada em Miami com forte presença latino-americana e cursos reconhecidos em Negócios Internacionais e Hospitalidade.",
  },
  110635: {
    min_toefl_ibt: 80,
    min_ielts: 6.5,
    duolingo_accepted: true,
    duolingo_min_score: 115,
    english_waiver_available: false,
    recommended_gpa_us: 3.85,
    requires_wes_evaluation: false,
    accepts_enem: false,
    intl_scholarships_available: false,
    scholarship_notes_pt:
      "Financiamento institucional é muito restrito para não-residentes na graduação; considere bolsas externas como Fundação Estudar ou Fulbright.",
    application_deadline_fall: "2025-11-30",
    curator_notes_pt:
      "Admissão altamente competitiva na rede University of California, com prazo único em novembro e avaliação holística via UC Application.",
  },
  166027: {
    min_toefl_ibt: 100,
    min_ielts: 7.5,
    duolingo_accepted: true,
    duolingo_min_score: 130,
    english_waiver_available: true,
    recommended_gpa_us: 3.95,
    requires_wes_evaluation: false,
    accepts_enem: false,
    intl_scholarships_available: true,
    scholarship_notes_pt:
      "Política Need-Blind e Need-Based 100% para estudantes internacionais na graduação: famílias com renda anual até US$ 85 mil podem receber bolsa integral.",
    application_deadline_fall: "2026-01-01",
    curator_notes_pt:
      "Embora não exija TOEFL obrigatoriamente na graduação, exige proficiência fluente comprovada em entrevistas, redações e histórico escolar.",
  },
  166683: {
    min_toefl_ibt: 90,
    min_ielts: 7.0,
    duolingo_accepted: true,
    duolingo_min_score: 125,
    english_waiver_available: false,
    recommended_gpa_us: 3.95,
    requires_wes_evaluation: false,
    accepts_enem: false,
    intl_scholarships_available: true,
    scholarship_notes_pt:
      "Need-Blind também para estrangeiros na graduação, cobrindo 100% da necessidade financeira demonstrada pela família.",
    application_deadline_fall: "2026-01-05",
    curator_notes_pt:
      "Portal próprio de candidatura (MyMIT) e foco intenso em olimpíadas científicas, projetos STEM e iniciativa extracurricular.",
  },
  193900: {
    min_toefl_ibt: 100,
    min_ielts: 7.5,
    duolingo_accepted: true,
    duolingo_min_score: 130,
    english_waiver_available: false,
    recommended_gpa_us: 3.75,
    requires_wes_evaluation: false,
    accepts_enem: true,
    intl_scholarships_available: true,
    scholarship_notes_pt:
      "Concede ajuda financeira baseada em necessidade (CSS Profile) e bolsas de mérito em campi como Nova York e Abu Dhabi.",
    application_deadline_fall: "2026-01-05",
    curator_notes_pt:
      "Aceita o ENEM como exame nacional opcional na política de testes flexíveis para candidatos do Brasil, além de aceitar Duolingo English Test.",
  },
  228778: {
    min_toefl_ibt: 79,
    min_ielts: 6.5,
    duolingo_accepted: false,
    duolingo_min_score: null,
    english_waiver_available: false,
    recommended_gpa_us: 3.7,
    requires_wes_evaluation: false,
    accepts_enem: false,
    intl_scholarships_available: true,
    scholarship_notes_pt:
      "Bolsas competitivas como Texas Exes e waivers parciais após o primeiro ano em cursos de Engenharia, Computação e Negócios.",
    application_deadline_fall: "2025-12-01",
    curator_notes_pt:
      "Referência em tecnologia e negócios em Austin. Atenção: não aceita Duolingo para comprovação de inglês na graduação.",
  },
  200800: {
    min_toefl_ibt: 71,
    min_ielts: 6.0,
    duolingo_accepted: true,
    duolingo_min_score: 95,
    english_waiver_available: true,
    recommended_gpa_us: 2.8,
    requires_wes_evaluation: false,
    accepts_enem: false,
    intl_scholarships_available: true,
    scholarship_notes_pt:
      "Bolsas de mérito internacionais (como Akron Guarantee Scholarship e Akron Advantage Award) com renovação anual e redução expressiva de anuidade para perfis qualificados.",
    application_deadline_fall: "2027-06-01",
    curator_notes_pt:
      "Universidade pública em Ohio com forte tradição em Engenharia, Ciência de Polímeros e programas de Co-op remunerados. Taxa de inscrição gratuita (US$ 0) para internacionais e opção de English Language Institute (ELI) no campus para admissão condicional.",
  },
};

/**
 * Builds an idempotent `institution_brazil_guides` seed record for any ingested
 * institution, using rich curated presets for the top 10 and conservative
 * Brazilian-market defaults for the remaining schools.
 */
export function buildBrazilGuideSeed(
  inst: InstitutionSeedTarget
): BrazilGuideSeedRow {
  const preset = TOP_10_BRAZIL_GUIDE_PRESETS[inst.unitid];
  if (preset) {
    return {
      unitid: inst.unitid,
      ...preset,
      partner_affiliate_url: null,
    };
  }

  const isPrivateNonProfit = inst.inst_control === 2;
  return {
    unitid: inst.unitid,
    min_toefl_ibt: isPrivateNonProfit ? 85 : 79,
    min_ielts: 6.5,
    duolingo_accepted: true,
    duolingo_min_score: isPrivateNonProfit ? 115 : 105,
    english_waiver_available: !isPrivateNonProfit,
    recommended_gpa_us: isPrivateNonProfit ? 3.4 : 3.0,
    requires_wes_evaluation: inst.state_abbr === "FL",
    accepts_enem: false,
    intl_scholarships_available: isPrivateNonProfit,
    scholarship_notes_pt: isPrivateNonProfit
      ? "Avalia bolsas de mérito e auxílio financeiro para estudantes internacionais mediante envio de histórico escolar e perfil financeiro."
      : "Bolsas institucionais limitadas para estudantes internacionais; consulte departamentos acadêmicos e programas de isenção parcial.",
    application_deadline_fall: "2026-02-01",
    partner_affiliate_url: null,
    curator_notes_pt: `Guia inicial para candidatos do Brasil interessados na ${inst.inst_name}. Confirme prazos do visto F-1 e requisitos atualizados no site oficial de admissões.`,
  };
}

export interface SeedSampleGuidesResult {
  totalInstitutions: number;
  insertedCount: number;
}

/**
 * Seeds starter `institution_brazil_guides` rows for all ingested institutions
 * without overwriting any existing curator-managed records.
 */
export async function seedSampleBrazilGuides(
  sql: postgres.Sql = getDb()
): Promise<SeedSampleGuidesResult> {
  const institutions = await sql<InstitutionSeedTarget[]>`
    SELECT unitid, inst_name, inst_control, state_abbr
    FROM institutions
    ORDER BY unitid ASC
  `;

  if (institutions.length === 0) {
    console.log("[seed-sample-guides] No institutions found to seed.");
    return { totalInstitutions: 0, insertedCount: 0 };
  }

  let insertedCount = 0;

  await sql.begin(async (tx) => {
    for (const inst of institutions) {
      const seed = buildBrazilGuideSeed(inst);
      const result = await tx`
        INSERT INTO institution_brazil_guides (
          unitid,
          min_toefl_ibt,
          min_ielts,
          duolingo_accepted,
          duolingo_min_score,
          english_waiver_available,
          recommended_gpa_us,
          requires_wes_evaluation,
          accepts_enem,
          intl_scholarships_available,
          scholarship_notes_pt,
          application_deadline_fall,
          partner_affiliate_url,
          curator_notes_pt,
          updated_at
        ) VALUES (
          ${seed.unitid},
          ${seed.min_toefl_ibt},
          ${seed.min_ielts},
          ${seed.duolingo_accepted},
          ${seed.duolingo_min_score},
          ${seed.english_waiver_available},
          ${seed.recommended_gpa_us},
          ${seed.requires_wes_evaluation},
          ${seed.accepts_enem},
          ${seed.intl_scholarships_available},
          ${seed.scholarship_notes_pt},
          ${seed.application_deadline_fall},
          ${seed.partner_affiliate_url},
          ${seed.curator_notes_pt},
          NOW()
        )
        ON CONFLICT (unitid) DO NOTHING
        RETURNING unitid
      `;
      if (result.length > 0) {
        insertedCount++;
      }
    }
  });

  console.log(
    `[seed-sample-guides] Seeded ${insertedCount} new Brazil guides (${institutions.length} total institutions).`
  );
  return { totalInstitutions: institutions.length, insertedCount };
}

if (import.meta.main) {
  const sql = getDb();
  seedSampleBrazilGuides(sql)
    .catch((err) => {
      console.error("[seed-sample-guides] Failed:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await sql.end({ timeout: 5 });
    });
}
