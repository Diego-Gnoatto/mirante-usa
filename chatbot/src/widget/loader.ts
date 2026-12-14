(() => {
  if (typeof document === "undefined") return;
  const currentScript =
    (document.currentScript as HTMLScriptElement | null) ||
    document.querySelector<HTMLScriptElement>("script[data-tenant]");

  const tenantId = currentScript?.dataset.tenant || "mirante-usa";
  const scriptSrc = currentScript?.src || window.location.href;
  const apiOrigin = new URL(scriptSrc, window.location.href).origin;

  // Reuse MiranteUSA website visitor ID when embedded on the main site/PWA so conversation
  // history travels seamlessly with the returning visitor.
  const SESSION_KEY = `mirante_bot_session_${tenantId}`;
  let sessionId = "";
  try {
    sessionId =
      localStorage.getItem(SESSION_KEY) ||
      localStorage.getItem("mirante_vid") ||
      "";
  } catch {}
  if (!sessionId) {
    sessionId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
  try {
    localStorage.setItem(SESSION_KEY, sessionId);
  } catch {}

  interface UniversityCard {
    unitid: number;
    slug: string;
    inst_name: string;
    city: string;
    state_abbr: string;
    image_url: string;
    profile_url: string;
    tuition_usd: number | null;
    acceptance_rate: number | null;
    duolingo_accepted: boolean;
    intl_scholarships_available: boolean;
  }

  interface HistoryTurn {
    role: "user" | "assistant";
    content: string;
    tier?: string;
    university_cards?: UniversityCard[];
  }

  // Approximate normalized coordinates on a 320x190 US SVG canvas
  const STATE_COORDS: Record<string, [number, number]> = {
    WA: [38, 22], OR: [32, 44], CA: [26, 98], NV: [48, 86], ID: [66, 46],
    MT: [92, 32], WY: [98, 58], UT: [74, 86], AZ: [72, 122], CO: [108, 90],
    NM: [104, 126], ND: [142, 32], SD: [142, 54], NE: [144, 76], KS: [152, 98],
    OK: [154, 118], TX: [148, 146], MN: [172, 42], IA: [176, 72], MO: [182, 98],
    AR: [184, 122], LA: [186, 148], WI: [194, 54], IL: [200, 82], MS: [202, 132],
    MI: [222, 58], IN: [218, 84], KY: [224, 100], TN: [222, 114], AL: [218, 134],
    OH: [236, 80], GA: [238, 130], FL: [252, 162], SC: [252, 122], NC: [258, 108],
    VA: [262, 94], WV: [248, 92], MD: [272, 88], DE: [280, 88], PA: [264, 74],
    NJ: [282, 74], NY: [274, 54], CT: [292, 62], RI: [300, 62], MA: [296, 52],
    VT: [286, 40], NH: [294, 42], ME: [304, 28],
  };

  const host = document.createElement("div");
  host.id = "mirante-bot-host";
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = `
    :host {
      --bot-primary: #0F4C81;
      --bot-accent: #E63946;
      --bot-bg: #ffffff;
      --bot-surface: #f8fafc;
      --bot-ink: #0f172a;
      --bot-muted: #64748b;
      --bot-border: #e2e8f0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    * { box-sizing: border-box; }
    .wrap {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 2147483000;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 12px;
    }
    .wrap.left { right: auto; left: 20px; align-items: flex-start; }
    .fab {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 12px 18px;
      border-radius: 999px;
      border: 0;
      background: linear-gradient(135deg, var(--bot-primary), #1d4ed8);
      color: #fff;
      font-weight: 700;
      font-size: 14px;
      cursor: pointer;
      box-shadow: 0 12px 30px rgba(15, 76, 129, 0.32);
      transition: transform 0.16s ease;
    }
    .fab:hover { transform: translateY(-2px); }
    .panel {
      width: min(410px, calc(100vw - 24px));
      height: min(620px, calc(100vh - 96px));
      background: var(--bot-bg);
      color: var(--bot-ink);
      border: 1px solid var(--bot-border);
      border-radius: 20px;
      box-shadow: 0 24px 64px rgba(15, 23, 42, 0.24);
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    .panel.open { display: flex; }
    .header {
      background: linear-gradient(135deg, var(--bot-primary), #1e3a8a);
      color: #fff;
      padding: 14px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .header-title { font-size: 15px; font-weight: 700; margin: 0; }
    .header-sub { font-size: 11px; opacity: 0.88; margin: 2px 0 0 0; }
    .close-btn {
      background: rgba(255,255,255,0.16);
      border: 0;
      color: #fff;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      cursor: pointer;
      font-size: 16px;
    }
    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      background: var(--bot-surface);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .turn-group { display: flex; flex-direction: column; gap: 8px; width: 100%; }
    .msg {
      max-width: 90%;
      padding: 11px 14px;
      border-radius: 16px;
      font-size: 13.5px;
      line-height: 1.5;
      word-break: break-word;
    }
    .msg.bot {
      align-self: flex-start;
      background: #fff;
      border: 1px solid var(--bot-border);
      border-bottom-left-radius: 4px;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
    }
    .msg.user {
      align-self: flex-end;
      background: var(--bot-primary);
      color: #fff;
      border-bottom-right-radius: 4px;
    }
    .msg p { margin: 0 0 8px 0; }
    .msg p:last-child { margin-bottom: 0; }
    .msg ul { margin: 4px 0 8px 0; padding-left: 18px; }
    .msg li { margin-bottom: 4px; }
    .msg a { color: var(--bot-primary); font-weight: 600; text-decoration: underline; }
    .msg.user a { color: #fff; }
    .tier-badge {
      display: inline-block;
      margin-top: 6px;
      font-size: 10px;
      color: var(--bot-muted);
    }
    .ucards-rail {
      display: flex;
      gap: 10px;
      overflow-x: auto;
      padding: 2px 2px 6px 2px;
      scroll-snap-type: x mandatory;
    }
    .ucard {
      flex: 0 0 250px;
      scroll-snap-align: start;
      background: #fff;
      border: 1px solid var(--bot-border);
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06);
      display: flex;
      flex-direction: column;
    }
    .ucard-img {
      width: 100%;
      height: 104px;
      object-fit: cover;
      background: linear-gradient(135deg, #0F4C81, #3b82f6);
      display: block;
    }
    .ucard-body { padding: 10px 12px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
    .ucard-title { font-size: 13px; font-weight: 700; margin: 0; color: var(--bot-ink); line-height: 1.3; }
    .ucard-loc { font-size: 11px; color: var(--bot-muted); }
    .ucard-pills { display: flex; flex-wrap: wrap; gap: 4px; }
    .ucard-pill {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      background: #eff6ff;
      color: #0F4C81;
    }
    .ucard-pill.ok { background: #ecfdf5; color: #047857; }
    .ucard-stats {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      padding: 6px 8px;
      background: var(--bot-surface);
      border-radius: 8px;
      font-size: 11px;
    }
    .ucard-stats span { display: block; color: var(--bot-muted); font-size: 10px; }
    .ucard-actions { display: flex; gap: 6px; margin-top: auto; padding-top: 4px; }
    .ucard-btn {
      flex: 1;
      text-align: center;
      padding: 6px 8px;
      border-radius: 8px;
      font-size: 11px;
      font-weight: 700;
      text-decoration: none;
    }
    .ucard-btn.primary { background: var(--bot-primary); color: #fff; }
    .ucard-btn.secondary { border: 1px solid var(--bot-border); color: var(--bot-ink); background: #fff; }
    .map-card {
      background: #fff;
      border: 1px solid var(--bot-border);
      border-radius: 14px;
      padding: 10px 12px;
      box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
    }
    .map-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11.5px;
      font-weight: 700;
      color: var(--bot-ink);
      margin-bottom: 6px;
    }
    .map-svg { width: 100%; height: auto; display: block; background: #f1f5f9; border-radius: 10px; }
    .map-caption { font-size: 11px; color: var(--bot-muted); margin-top: 6px; }
    .cards {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding: 0 14px 10px 14px;
      background: var(--bot-surface);
    }
    .card-btn {
      padding: 6px 11px;
      border-radius: 999px;
      border: 1px solid var(--bot-primary);
      background: #fff;
      color: var(--bot-primary);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .card-btn:hover { background: var(--bot-primary); color: #fff; }
    .composer {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 10px 12px;
      border-top: 1px solid var(--bot-border);
      background: #fff;
    }
    .input {
      flex: 1;
      padding: 9px 12px;
      border: 1px solid var(--bot-border);
      border-radius: 10px;
      font-size: 13.5px;
      outline: none;
    }
    .input:focus { border-color: var(--bot-primary); }
    .mic-btn {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      border: 1px solid var(--bot-border);
      background: var(--bot-surface);
      color: var(--bot-ink);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      flex-shrink: 0;
    }
    .mic-btn.recording {
      background: #fee2e2;
      border-color: #ef4444;
      color: #b91c1c;
      animation: pulse 1s infinite;
    }
    @keyframes pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.06); } }
    .send-btn {
      height: 36px;
      padding: 0 14px;
      border: 0;
      border-radius: 10px;
      background: var(--bot-primary);
      color: #fff;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    .send-btn:disabled { opacity: 0.55; cursor: wait; }
    .lead-pill, .history-pill {
      font-size: 11px;
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
      padding: 4px 10px;
      border-radius: 999px;
      align-self: center;
    }
    .history-pill { background: #eff6ff; color: #0F4C81; border-color: #bfdbfe; }
    .wa-link { display: inline-block; margin-top: 6px; font-weight: 700; }
  `;

  const wrap = document.createElement("div");
  wrap.className = "wrap";

  const panel = document.createElement("div");
  panel.className = "panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Assistente Virtual");

  const header = document.createElement("div");
  header.className = "header";
  const headText = document.createElement("div");
  const titleEl = document.createElement("p");
  titleEl.className = "header-title";
  titleEl.textContent = "Mirante USA";
  const subEl = document.createElement("p");
  subEl.className = "header-sub";
  subEl.textContent = "Consultor Inteligente · Memória Contínua";
  headText.append(titleEl, subEl);

  const closeBtn = document.createElement("button");
  closeBtn.className = "close-btn";
  closeBtn.type = "button";
  closeBtn.textContent = "×";
  closeBtn.setAttribute("aria-label", "Fechar chat");
  header.append(headText, closeBtn);

  const messagesEl = document.createElement("div");
  messagesEl.className = "messages";

  const cardsEl = document.createElement("div");
  cardsEl.className = "cards";

  const composer = document.createElement("form");
  composer.className = "composer";
  const input = document.createElement("input");
  input.className = "input";
  input.type = "text";
  input.placeholder = "Digite ou clique no microfone...";

  const micBtn = document.createElement("button");
  micBtn.className = "mic-btn";
  micBtn.type = "button";
  micBtn.textContent = "🎙";
  micBtn.title = "Falar com a IA em Português";
  micBtn.setAttribute("aria-label", "Falar com a IA pelo microfone");

  const sendBtn = document.createElement("button");
  sendBtn.className = "send-btn";
  sendBtn.type = "submit";
  sendBtn.textContent = "Enviar";
  composer.append(input, micBtn, sendBtn);

  panel.append(header, messagesEl, cardsEl, composer);

  const fab = document.createElement("button");
  fab.className = "fab";
  fab.type = "button";
  fab.textContent = "Tirar Dúvidas · EUA";

  wrap.append(panel, fab);
  shadow.append(style, wrap);

  let fallbackContact = "";
  let leadBannerShown = false;

  // XSS-safe rich text formatter (parses paragraphs, bullets, **bold**, and https links cleanly)
  function appendFormattedInline(target: HTMLElement, line: string) {
    const tokenRe = /(\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g;
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    while ((match = tokenRe.exec(line)) !== null) {
      if (match.index > lastIdx) {
        target.appendChild(document.createTextNode(line.slice(lastIdx, match.index)));
      }
      const token = match[0];
      if (token.startsWith("**") && token.endsWith("**")) {
        const strong = document.createElement("strong");
        strong.textContent = token.slice(2, -2);
        target.appendChild(strong);
      } else {
        const a = document.createElement("a");
        a.href = token;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = token.replace(/^https?:\/\/(www\.)?/, "").slice(0, 36);
        target.appendChild(a);
      }
      lastIdx = match.index + token.length;
    }
    if (lastIdx < line.length) {
      target.appendChild(document.createTextNode(line.slice(lastIdx)));
    }
  }

  function renderRichMarkdown(container: HTMLElement, rawText: string) {
    const blocks = rawText.split(/\n{2,}/);
    for (const block of blocks) {
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.length === 0) continue;
      const isBulletBlock = lines.every((l) => /^([-•*]|\d+\.)\s+/.test(l));
      if (isBulletBlock) {
        const ul = document.createElement("ul");
        for (const l of lines) {
          const li = document.createElement("li");
          appendFormattedInline(li, l.replace(/^([-•*]|\d+\.)\s+/, ""));
          ul.appendChild(li);
        }
        container.appendChild(ul);
      } else {
        const p = document.createElement("p");
        lines.forEach((l, idx) => {
          if (idx > 0) p.appendChild(document.createElement("br"));
          appendFormattedInline(p, l);
        });
        container.appendChild(p);
      }
    }
  }

  function renderUniversityCards(cards: UniversityCard[]): HTMLElement {
    const rail = document.createElement("div");
    rail.className = "ucards-rail";
    for (const u of cards) {
      const card = document.createElement("article");
      card.className = "ucard";

      const img = document.createElement("img");
      img.className = "ucard-img";
      img.src = u.image_url;
      img.alt = u.inst_name;
      img.loading = "lazy";
      img.addEventListener("error", () => {
        img.removeAttribute("src");
      });

      const body = document.createElement("div");
      body.className = "ucard-body";

      const h = document.createElement("h4");
      h.className = "ucard-title";
      h.textContent = u.inst_name;

      const loc = document.createElement("div");
      loc.className = "ucard-loc";
      loc.textContent = `${u.city}, ${u.state_abbr}`;

      const pills = document.createElement("div");
      pills.className = "ucard-pills";
      if (u.duolingo_accepted) {
        const p1 = document.createElement("span");
        p1.className = "ucard-pill ok";
        p1.textContent = "Duolingo OK";
        pills.appendChild(p1);
      }
      if (u.intl_scholarships_available) {
        const p2 = document.createElement("span");
        p2.className = "ucard-pill";
        p2.textContent = "Bolsas Intl";
        pills.appendChild(p2);
      }

      const stats = document.createElement("div");
      stats.className = "ucard-stats";
      const s1 = document.createElement("div");
      const s1Lbl = document.createElement("span");
      s1Lbl.textContent = "Anuidade F-1";
      const s1Val = document.createElement("strong");
      s1Val.textContent = u.tuition_usd
        ? `US$ ${Math.round(u.tuition_usd).toLocaleString("en-US")}`
        : "Consultar";
      s1.append(s1Lbl, s1Val);

      const s2 = document.createElement("div");
      const s2Lbl = document.createElement("span");
      s2Lbl.textContent = "Aceitação";
      const s2Val = document.createElement("strong");
      s2Val.textContent =
        typeof u.acceptance_rate === "number" ? `${u.acceptance_rate}%` : "—";
      s2.append(s2Lbl, s2Val);
      stats.append(s1, s2);

      const actions = document.createElement("div");
      actions.className = "ucard-actions";
      const aProfile = document.createElement("a");
      aProfile.className = "ucard-btn secondary";
      aProfile.href = u.profile_url;
      aProfile.target = "_blank";
      aProfile.rel = "noopener noreferrer";
      aProfile.textContent = "Ver Perfil ↗";

      const aCalc = document.createElement("a");
      aCalc.className = "ucard-btn primary";
      aCalc.href = `https://miranteusa.com.br/calculadora?unitid=${u.unitid}`;
      aCalc.target = "_blank";
      aCalc.rel = "noopener noreferrer";
      aCalc.textContent = "Chances →";
      actions.append(aProfile, aCalc);

      body.append(h, loc, pills, stats, actions);
      card.append(img, body);
      rail.appendChild(card);
    }
    return rail;
  }

  function renderUsMapWidget(cards: UniversityCard[]): HTMLElement | null {
    const pinned = cards.filter((c) => STATE_COORDS[c.state_abbr]);
    if (pinned.length === 0) return null;

    const mapCard = document.createElement("div");
    mapCard.className = "map-card";
    const head = document.createElement("div");
    head.className = "map-head";
    head.textContent = `📍 Localização nos EUA (${pinned.map((p) => p.state_abbr).join(", ")})`;

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 320 190");
    svg.setAttribute("class", "map-svg");
    svg.setAttribute("aria-label", "Mapa das universidades nos Estados Unidos");

    // Simplified US landmass silhouette
    const land = document.createElementNS(svgNS, "path");
    land.setAttribute(
      "d",
      "M28,22 L76,22 L120,26 L168,26 L216,32 L252,44 L298,22 L310,36 L296,64 L276,86 L264,122 L256,166 L246,164 L236,138 L206,136 L186,152 L162,152 L148,166 L132,146 L104,132 L72,128 L34,112 L22,74 Z"
    );
    land.setAttribute("fill", "#dbeafe");
    land.setAttribute("stroke", "#93c5fd");
    land.setAttribute("stroke-width", "1.5");
    svg.appendChild(land);

    const caption = document.createElement("div");
    caption.className = "map-caption";
    caption.textContent = pinned.map((p) => `${p.inst_name} (${p.city}, ${p.state_abbr})`).join(" · ");

    for (const p of pinned) {
      const coords = STATE_COORDS[p.state_abbr];
      if (!coords) continue;
      const [cx, cy] = coords;
      const halo = document.createElementNS(svgNS, "circle");
      halo.setAttribute("cx", String(cx));
      halo.setAttribute("cy", String(cy));
      halo.setAttribute("r", "9");
      halo.setAttribute("fill", "rgba(230, 57, 70, 0.22)");

      const dot = document.createElementNS(svgNS, "circle");
      dot.setAttribute("cx", String(cx));
      dot.setAttribute("cy", String(cy));
      dot.setAttribute("r", "4.5");
      dot.setAttribute("fill", "#E63946");
      dot.setAttribute("stroke", "#ffffff");
      dot.setAttribute("stroke-width", "1.5");
      dot.style.cursor = "pointer";
      dot.addEventListener("click", () => {
        caption.textContent = `Selecionada: ${p.inst_name} — ${p.city}, ${p.state_abbr}`;
      });

      const lbl = document.createElementNS(svgNS, "text");
      lbl.setAttribute("x", String(cx + 7));
      lbl.setAttribute("y", String(cy + 3));
      lbl.setAttribute("font-size", "9");
      lbl.setAttribute("font-weight", "700");
      lbl.setAttribute("fill", "#0F4C81");
      lbl.textContent = p.state_abbr;

      svg.append(halo, dot, lbl);
    }

    mapCard.append(head, svg, caption);
    return mapCard;
  }

  function addMessage(
    role: "user" | "bot",
    text: string,
    tier?: string,
    waUrl?: string,
    universityCards?: UniversityCard[]
  ) {
    const group = document.createElement("div");
    group.className = "turn-group";

    const bubble = document.createElement("div");
    bubble.className = `msg ${role}`;
    renderRichMarkdown(bubble, text);

    if (waUrl) {
      const a = document.createElement("a");
      a.className = "wa-link";
      a.href = waUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = "Abrir WhatsApp Oficial →";
      bubble.appendChild(document.createElement("br"));
      bubble.appendChild(a);
    }
    if (tier && role === "bot") {
      const tag = document.createElement("div");
      tag.className = "tier-badge";
      tag.textContent = `Rota: ${tier}`;
      bubble.appendChild(tag);
    }
    group.appendChild(bubble);

    if (role === "bot" && universityCards && universityCards.length > 0) {
      group.appendChild(renderUniversityCards(universityCards));
      const mapEl = renderUsMapWidget(universityCards);
      if (mapEl) group.appendChild(mapEl);
    }

    messagesEl.appendChild(group);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function renderCards(cards?: Array<{ label: string; payload: string }>) {
    cardsEl.replaceChildren();
    if (!cards || cards.length === 0) return;
    for (const c of cards) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "card-btn";
      btn.textContent = c.label;
      btn.addEventListener("click", () => {
        sendMessage(c.label, c.payload);
      });
      cardsEl.appendChild(btn);
    }
  }

  async function sendMessage(text: string, payload?: string) {
    const clean = text.trim();
    if (!clean && !payload) return;
    addMessage("user", clean || payload || "");
    input.value = "";
    sendBtn.disabled = true;

    const typing = document.createElement("div");
    typing.className = "msg bot";
    typing.textContent = "Analisando catálogo e preparando sua resposta...";
    messagesEl.appendChild(typing);
    messagesEl.scrollTop = messagesEl.scrollHeight;

    try {
      const res = await fetch(`${apiOrigin}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenant_id: tenantId,
          session_id: sessionId,
          message: clean,
          payload,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        tier?: string;
        quick_cards?: Array<{ label: string; payload: string }>;
        university_cards?: UniversityCard[];
        lead_captured?: boolean;
        fallback_contact?: string;
      };
      typing.remove();
      addMessage(
        "bot",
        data.reply || "Desculpe, não consegui responder agora.",
        data.tier,
        data.tier === "quota_blocked" ? data.fallback_contact || fallbackContact : undefined,
        data.university_cards
      );
      if (data.quick_cards) {
        renderCards(data.quick_cards);
      }
      if (data.lead_captured && !leadBannerShown) {
        leadBannerShown = true;
        const pill = document.createElement("div");
        pill.className = "lead-pill";
        pill.textContent = "✓ Contato registrado para atendimento consultivo";
        messagesEl.appendChild(pill);
      }
    } catch {
      typing.remove();
      addMessage(
        "bot",
        "Conexão instável no momento. Você pode falar direto com nossa equipe pelo WhatsApp:",
        undefined,
        fallbackContact || undefined
      );
    } finally {
      sendBtn.disabled = false;
    }
  }

  // Voice input controller: prefer MediaRecorder + Groq Whisper (/api/transcribe) for reliable
  // click-to-start / click-to-stop recording across all browsers, with SpeechRecognition fallback.
  let mediaRecorder: MediaRecorder | null = null;
  let audioChunks: Blob[] = [];
  let isRecording = false;
  const defaultPlaceholder = input.placeholder;

  micBtn.addEventListener("click", async () => {
    if (
      typeof navigator.mediaDevices?.getUserMedia === "function" &&
      typeof MediaRecorder !== "undefined"
    ) {
      if (isRecording && mediaRecorder && mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioChunks = [];
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunks.push(ev.data);
        };
        mediaRecorder.onstop = async () => {
          isRecording = false;
          micBtn.classList.remove("recording");
          stream.getTracks().forEach((t) => t.stop());
          if (audioChunks.length === 0) {
            input.placeholder = defaultPlaceholder;
            return;
          }
          input.placeholder = "Transcrevendo áudio...";
          const blob = new Blob(audioChunks, { type: "audio/webm" });
          const fd = new FormData();
          fd.append("file", blob, "voice.webm");
          try {
            const tr = await fetch(`${apiOrigin}/api/transcribe`, {
              method: "POST",
              body: fd,
            });
            const json = (await tr.json()) as { text?: string };
            if (json.text) {
              input.value = json.text;
              input.focus();
            }
          } catch {}
          input.placeholder = defaultPlaceholder;
        };
        isRecording = true;
        micBtn.classList.add("recording");
        input.placeholder = "Gravando... clique no microfone para parar";
        mediaRecorder.start();
        return;
      } catch {
        isRecording = false;
        micBtn.classList.remove("recording");
        input.placeholder = defaultPlaceholder;
      }
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (SpeechRec && !isRecording) {
      isRecording = true;
      micBtn.classList.add("recording");
      const rec = new SpeechRec();
      rec.lang = "pt-BR";
      rec.interimResults = true;
      rec.onresult = (ev) => {
        const res = ev.results[ev.results.length - 1];
        if (res?.[0]?.transcript) {
          input.value = res[0].transcript;
        }
      };
      rec.onend = () => {
        isRecording = false;
        micBtn.classList.remove("recording");
        input.focus();
      };
      rec.onerror = () => {
        isRecording = false;
        micBtn.classList.remove("recording");
      };
      rec.start();
    }
  });

  composer.addEventListener("submit", (e) => {
    e.preventDefault();
    sendMessage(input.value);
  });

  function toggleOpen(open?: boolean) {
    const next = open ?? !panel.classList.contains("open");
    panel.classList.toggle("open", next);
    if (next) input.focus();
  }

  fab.addEventListener("click", () => toggleOpen(true));
  closeBtn.addEventListener("click", () => toggleOpen(false));

  // Boot: load tenant theme + previous cross-visit conversation history in parallel
  Promise.all([
    fetch(`${apiOrigin}/api/config?tenant=${encodeURIComponent(tenantId)}`).then(
      (r) =>
        r.json() as Promise<{
          ui?: {
            brand_name?: string;
            primary_color?: string;
            accent_color?: string;
            position?: string;
            welcome_message?: string;
            placeholder?: string;
            quick_cards?: Array<{ label: string; payload: string }>;
          };
          fallback_contact?: string;
        }>
    ),
    fetch(
      `${apiOrigin}/api/history?tenant=${encodeURIComponent(tenantId)}&session_id=${encodeURIComponent(sessionId)}`
    )
      .then((r) => r.json() as Promise<{ turns?: HistoryTurn[]; lead_captured?: boolean }>)
      .catch(() => ({ turns: [], lead_captured: false })),
  ])
    .then(([cfg, history]) => {
      if (cfg.ui?.primary_color) {
        host.style.setProperty("--bot-primary", cfg.ui.primary_color);
      }
      if (cfg.ui?.accent_color) {
        host.style.setProperty("--bot-accent", cfg.ui.accent_color);
      }
      if (cfg.ui?.position === "bottom-left") {
        wrap.classList.add("left");
      }
      if (cfg.ui?.brand_name) {
        titleEl.textContent = cfg.ui.brand_name;
      }
      if (cfg.ui?.placeholder) {
        input.placeholder = cfg.ui.placeholder;
      }
      if (cfg.fallback_contact) {
        fallbackContact = cfg.fallback_contact;
      }

      const prevTurns = history.turns ?? [];
      if (prevTurns.length > 0) {
        const badge = document.createElement("div");
        badge.className = "history-pill";
        badge.textContent = "↺ Conversa anterior restaurada";
        messagesEl.appendChild(badge);
        for (const t of prevTurns) {
          addMessage(
            t.role === "assistant" ? "bot" : "user",
            t.content,
            t.tier,
            undefined,
            t.university_cards
          );
        }
        if (history.lead_captured && !leadBannerShown) {
          leadBannerShown = true;
          const pill = document.createElement("div");
          pill.className = "lead-pill";
          pill.textContent = "✓ Contato já registrado anteriormente";
          messagesEl.appendChild(pill);
        }
      } else {
        addMessage(
          "bot",
          cfg.ui?.welcome_message ||
            "Olá! Como posso ajudar você a estudar nos EUA?"
        );
      }
      renderCards(cfg.ui?.quick_cards);
    })
    .catch(() => {
      addMessage("bot", "Olá! Como posso ajudar você a estudar nos EUA?");
    });
})();
