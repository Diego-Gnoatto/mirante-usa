import * as React from "react";

interface MatchItem {
  unitid: number;
  slug: string;
  inst_name: string;
  city: string;
  state_abbr: string;
  tier: "Safety" | "Target" | "Reach";
  estNetUsd: number | null;
  estNetBrl: number | null;
  overall_grade: string | null;
}

interface DiagnosticResponse {
  ok: boolean;
  gpaUs: number;
  fxRate: number;
  annualBudgetUsd: number;
  summary: {
    totalMatches: number;
    safetyCount: number;
    targetCount: number;
    reachCount: number;
    withinBudgetCount: number;
  };
  matches: MatchItem[];
  error?: string;
}

interface DiagnosticWizardProps {
  initialFxRate: number;
}

export function DiagnosticWizard({ initialFxRate }: DiagnosticWizardProps) {
  const [stage, setStage] = React.useState<1 | 2 | 3>(1);
  const [gpaBrazil, setGpaBrazil] = React.useState<number>(8.2);
  const [annualBudgetBrl, setAnnualBudgetBrl] = React.useState<number>(180000);
  const [englishLevel, setEnglishLevel] = React.useState<
    "beginner" | "intermediate" | "advanced" | "fluent"
  >("intermediate");

  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<DiagnosticResponse | null>(null);

  // Stage 3 LGPD Unlock
  const [fullName, setFullName] = React.useState("");
  const [whatsapp, setWhatsapp] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [lgpdConsent, setLgpdConsent] = React.useState(false); // Strictly unchecked by default
  const [leadStatus, setLeadStatus] = React.useState<"idle" | "saving" | "done" | "error">("idle");
  const [leadError, setLeadError] = React.useState<string | null>(null);

  const fxRate = result?.fxRate ?? initialFxRate ?? 5.8;
  const monthlyBrl = Math.round(annualBudgetBrl / 12);
  const spPrivateMonthly = 4800;

  async function runDiagnostic(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/diagnostic-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gpa_brazil: gpaBrazil,
          annual_budget_brl: annualBudgetBrl,
          english_level: englishLevel,
          lens: "student",
        }),
      });
      const data = (await res.json()) as DiagnosticResponse;
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Erro ao calcular diagnóstico.");
      }
      setResult(data);
      setStage(2);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao processar diagnóstico.");
    } finally {
      setLoading(false);
    }
  }

  async function submitLead(e: React.FormEvent) {
    e.preventDefault();
    if (!lgpdConsent) {
      setLeadError("Marque a autorização LGPD acima para desbloquear o dossiê completo.");
      return;
    }
    setLeadStatus("saving");
    setLeadError(null);
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          whatsapp,
          email,
          target_degree: "undergrad",
          gpa_brazil: gpaBrazil,
          english_level: englishLevel,
          annual_budget_brl: annualBudgetBrl,
          matched_unitids: (result?.matches ?? []).map((m) => m.unitid),
          lgpd_consent: true,
          lgpd_policy_version: "2026-12-14-v2.1",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível salvar seu dossiê.");
      }
      setLeadStatus("done");
    } catch (err) {
      setLeadStatus("error");
      setLeadError(err instanceof Error ? err.message : "Erro ao enviar solicitação.");
    }
  }

  const topMatches = (result?.matches ?? []).slice(0, 4);
  const topSchool = topMatches[0];
  const i20ProofBrl = topSchool?.estNetBrl ?? annualBudgetBrl;
  const i20CoveragePct = Math.min(100, Math.round((annualBudgetBrl / Math.max(1, i20ProofBrl)) * 100));
  const whatsappShareText = encodeURIComponent(
    `Simulação MiranteUSA: Média ${gpaBrazil}/10 (GPA ${result?.gpaUs ?? "3.3"}), orçamento R$ ${monthlyBrl.toLocaleString("pt-BR")}/mês. Top opções: ${topMatches.map((m) => m.inst_name).join(", ")}.`
  );

  return (
    <div className="bg-paper-elevated border border-gold-hairline rounded-2xl p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-mirante pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-gold-ink">
            Diagnóstico Familiar · Etapa {stage} de 3
          </p>
          <h2 className="text-2xl font-bold text-navy mt-1">
            {stage === 1 && "1. Perfil Acadêmico & Orçamento (30s)"}
            {stage === 2 && "2. Resultado Gratuito & Realidade F-1"}
            {stage === 3 && "3. Desbloquear Dossiê Completo (LGPD)"}
          </h2>
        </div>
        <div className="flex gap-2">
          {[1, 2, 3].map((s) => (
            <button
              key={s}
              type="button"
              disabled={s > 1 && !result}
              onClick={() => setStage(s as 1 | 2 | 3)}
              className={`min-h-[44px] min-w-[44px] px-3 rounded-lg text-xs font-bold border transition-colors ${
                stage === s
                  ? "bg-navy text-paper border-navy"
                  : "bg-paper text-navy border-border-mirante disabled:opacity-40"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {stage === 1 && (
        <form onSubmit={runDiagnostic} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-navy">Média escolar no Brasil (0–10)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={gpaBrazil}
                onChange={(e) => setGpaBrazil(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-lg border border-border-mirante bg-paper px-3 text-navy tabular-nums"
                required
              />
            </label>
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-navy">Orçamento anual da família (R$)</span>
              <input
                type="number"
                step="5000"
                min="20000"
                max="2000000"
                value={annualBudgetBrl}
                onChange={(e) => setAnnualBudgetBrl(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-lg border border-border-mirante bg-paper px-3 text-navy tabular-nums"
                required
              />
              <span className="text-xs text-muted block tabular-nums">
                ≈ R$ {monthlyBrl.toLocaleString("pt-BR")}/mês (Câmbio R$ {fxRate.toFixed(2)})
              </span>
            </label>
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-navy">Nível de Inglês atual</span>
              <select
                value={englishLevel}
                onChange={(e) => setEnglishLevel(e.target.value as typeof englishLevel)}
                className="w-full min-h-[44px] rounded-lg border border-border-mirante bg-paper px-3 text-navy"
              >
                <option value="beginner">Iniciante (sem prova)</option>
                <option value="intermediate">Intermediário (Duolingo / TOEFL em preparo)</option>
                <option value="advanced">Avançado (TOEFL 80+ / Duolingo 110+)</option>
                <option value="fluent">Fluente (TOEFL 100+ / Duolingo 125+)</option>
              </select>
            </label>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-lg border border-crimson bg-paper p-3 text-sm text-crimson">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] px-6 py-3 rounded-lg bg-navy text-paper font-semibold text-sm hover:bg-navy-deep transition-colors disabled:opacity-60"
          >
            {loading ? "Calculando seu diagnóstico..." : "Ver Minhas Universidades Gratuitamente →"}
          </button>
        </form>
      )}

      {stage === 2 && result && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-border-mirante bg-paper p-4">
              <p className="text-xs font-bold uppercase text-gold-ink">Custo Mensal vs. SP Privada</p>
              <p className="text-xl font-bold text-navy mt-1 tabular-nums">
                R$ {monthlyBrl.toLocaleString("pt-BR")}/mês
              </p>
              <p className="text-xs text-muted mt-1 tabular-nums">
                Ref. privada SP (Insper/FGV/PUC): ~R$ {spPrivateMonthly.toLocaleString("pt-BR")}/mês
              </p>
            </div>
            <div className="rounded-xl border border-border-mirante bg-paper p-4">
              <p className="text-xs font-bold uppercase text-gold-ink">Termômetro I-20 (Ano 1)</p>
              <p className="text-xl font-bold text-navy mt-1 tabular-nums">{i20CoveragePct}% coberto</p>
              <div className="h-2 rounded-full bg-paper-muted mt-2 overflow-hidden">
                <div className="h-full bg-emerald" style={{ width: `${i20CoveragePct}%` }} />
              </div>
              <p className="text-xs text-muted mt-1">Comprovação líquida exigida para visto F-1</p>
            </div>
            <div className="rounded-xl border border-border-mirante bg-paper p-4">
              <p className="text-xs font-bold uppercase text-gold-ink">Retorno STEM OPT (36 meses)</p>
              <p className="text-xl font-bold text-navy mt-1 tabular-nums">GPA {result.gpaUs.toFixed(2)} / 4.0</p>
              <p className="text-xs text-muted mt-1">
                {result.summary.totalMatches} universidades compatíveis ({result.summary.withinBudgetCount} no orçamento)
              </p>
            </div>
          </div>

          {topMatches.length === 0 ? (
            <div className="rounded-xl border border-border-mirante bg-paper p-5 text-sm text-slate">
              Nenhuma opção direta encontrada para esse orçamento. Recomendamos a trilha <strong>2+2 Community College</strong> ou ajustar o orçamento na Etapa 1.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {topMatches.map((m) => (
                <a
                  key={m.unitid}
                  href={`/universidade/${m.slug}`}
                  className="block rounded-xl border border-border-mirante bg-paper p-4 hover:border-gold-hairline transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase text-gold-ink">{m.tier}</span>
                    <span className="text-xs font-bold text-navy">Nota {m.overall_grade ?? "B"}</span>
                  </div>
                  <p className="font-bold text-navy mt-1">{m.inst_name}</p>
                  <p className="text-xs text-muted">{m.city}, {m.state_abbr}</p>
                  <p className="text-sm font-semibold text-navy mt-2 tabular-nums">
                    {m.estNetBrl ? `R$ ${Math.round(m.estNetBrl / 12).toLocaleString("pt-BR")}/mês est.` : "Consultar bolsa"}
                  </p>
                </a>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setStage(3)}
              className="min-h-[44px] px-6 py-3 rounded-lg bg-navy text-paper font-semibold text-sm hover:bg-navy-deep transition-colors"
            >
              Desbloquear Dossiê Completo &amp; Resumo WhatsApp →
            </button>
            <a
              href={`https://wa.me/?text=${whatsappShareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center px-5 py-3 rounded-lg border border-gold-hairline text-navy font-semibold text-sm hover:bg-paper-muted transition-colors"
            >
              Compartilhar com Pais no WhatsApp
            </a>
          </div>
        </div>
      )}

      {stage === 3 && (
        <form onSubmit={submitLead} className="space-y-4">
          {leadStatus === "done" ? (
            <div className="rounded-xl border border-emerald bg-paper p-5 space-y-2">
              <p className="font-bold text-emerald">Dossiê desbloqueado com sucesso!</p>
              <p className="text-sm text-slate">
                Registramos seu perfil com consentimento LGPD. Nossa equipe pode enviar o resumo detalhado pelo WhatsApp.
              </p>
              <a
                href={`https://wa.me/?text=${whatsappShareText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center px-5 py-2 rounded-lg bg-navy text-paper font-semibold text-sm mt-2"
              >
                Abrir Resumo no WhatsApp
              </a>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <label className="block space-y-1">
                  <span className="text-sm font-semibold text-navy">Nome completo</span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-border-mirante bg-paper px-3 text-navy"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-sm font-semibold text-navy">WhatsApp com DDD</span>
                  <input
                    type="tel"
                    required
                    placeholder="(11) 99999-9999"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-border-mirante bg-paper px-3 text-navy"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-sm font-semibold text-navy">E-mail</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-border-mirante bg-paper px-3 text-navy"
                  />
                </label>
              </div>

              <label className="flex items-start gap-3 p-3 rounded-lg border border-border-mirante bg-paper cursor-pointer">
                <input
                  type="checkbox"
                  checked={lgpdConsent}
                  onChange={(e) => setLgpdConsent(e.target.checked)}
                  className="mt-1 h-5 w-5 shrink-0"
                />
                <span className="text-xs text-slate">
                  Autorizo o tratamento dos meus dados conforme a{" "}
                  <a href="/privacidade" className="underline text-gold-ink font-semibold">
                    Política de Privacidade (LGPD)
                  </a>{" "}
                  para receber meu Dossiê Familiar e eventual contato de orientação. (Se menor de 18 anos, declaro autorização de responsável legal).
                </span>
              </label>

              {leadError && (
                <div role="alert" className="rounded-lg border border-crimson bg-paper p-3 text-sm text-crimson">
                  {leadError}
                </div>
              )}

              <button
                type="submit"
                disabled={leadStatus === "saving"}
                className="min-h-[44px] px-6 py-3 rounded-lg bg-navy text-paper font-semibold text-sm hover:bg-navy-deep transition-colors disabled:opacity-60"
              >
                {leadStatus === "saving" ? "Salvando..." : "Desbloquear Dossiê Completo"}
              </button>
            </>
          )}
        </form>
      )}
    </div>
  );
}
