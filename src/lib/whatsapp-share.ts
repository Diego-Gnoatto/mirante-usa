export interface ParentShareMatchItem {
  inst_name: string;
  state_abbr: string;
  tier: string;
  est_net_usd: number | null;
}

export function buildParentWhatsappShareText(params: {
  studentName: string;
  gpaUs: number | null;
  fxRate: number;
  matches: ParentShareMatchItem[];
}): string {
  const firstName = params.studentName.trim().split(/\s+/)[0] || "Estudante";
  const top = params.matches.slice(0, 3);
  const lines: string[] = [
    `Oi! Fiz minha simulação de universidades nos EUA no MiranteUSA (${firstName}):`,
  ];
  if (typeof params.gpaUs === "number" && Number.isFinite(params.gpaUs)) {
    lines.push(`• Média convertida EUA: ${params.gpaUs.toFixed(2)} / 4.00`);
  }
  if (top.length > 0) {
    lines.push("• Melhores opções para o meu perfil:");
    for (const m of top) {
      if (typeof m.est_net_usd === "number" && m.est_net_usd > 0) {
        const usdStr = `US$ ${Math.round(m.est_net_usd).toLocaleString("en-US")}/ano`;
        const brlStr = `~R$ ${Math.round(m.est_net_usd * params.fxRate).toLocaleString("pt-BR")}/ano`;
        lines.push(`  - ${m.inst_name} (${m.state_abbr}) [${m.tier}]: ${usdStr} (${brlStr})`);
      } else {
        lines.push(`  - ${m.inst_name} (${m.state_abbr}) [${m.tier}]`);
      }
    }
  }
  lines.push(
    "Veja os dados oficiais completos em: https://miranteusa.com.br/calculadora?utm_source=whatsapp&utm_medium=parent_share"
  );
  return lines.join("\n");
}
