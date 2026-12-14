# MiranteUSA — Roadmap de Produção (MVP v1) & Parking Lot (v2)

**Data:** 05 de dezembro de 2026  
**Responsáveis:** Diego Gnoatto & Nate Carden  
**Domínio Oficial:** [https://miranteusa.com.br](https://miranteusa.com.br)  
**Contexto:** Documento consolidado após a chamada de alinhamento em 05/12/2026 (15:15 UTC), separando o que está no ar em produção (**v1**) e o que fica estacionado (**Parking Lot v2**) para sessão dedicada de brainstorm.

---

## 1. Em Produção Agora — MVP v1 (`main` / `miranteusa.com.br`)

### 1.1 Infraestrutura, Domínio & SEO Técnico
- **Domínio e Roteamento Canônico:** `https://miranteusa.com.br` ativo com HTTPS forçado (HSTS), redirecionamento permanente `308` de `www.miranteusa.com.br` → `https://miranteusa.com.br` (compatível com proxy `x-forwarded-host`).
- **Acesso Público Liberado:** Trava de PIN (`mirantepreview2026`) removida das rotas públicas na `main`.
- **Arquitetura:** Astro 5 SSR (`@astrojs/vercel`), TypeScript, Tailwind/CSS customizado, PostgreSQL dedicado no Supabase e motor de busca Meilisearch com fallback automático em PostgreSQL (`pg_trgm` / `tsvector`).
- **SEO Técnico e On-Page:**
  - `public/robots.txt` liberado (`Allow: /`), bloqueando apenas `/admin` e `/api/`, apontando para `https://miranteusa.com.br/sitemap.xml`.
  - `src/pages/sitemap.xml.ts` dinâmico indexando Home, Diretório, Calculadora, Comparador, 4 Rankings programáticos e todos os perfis de universidades publicados.
  - Tags `<link rel="canonical">`, `meta[name="robots"]`, OpenGraph (`og:image` raster `1200x670`) e Twitter Card configuradas por página.
  - Dados estruturados Schema.org (`JSON-LD`) para `Organization`, `WebSite`, `CollegeOrUniversity`, `ItemList`, `CollectionPage`, `WebApplication` e `BreadcrumbList`.
  - Proteção `X-Robots-Tag: noindex, nofollow` preservada estritamente em `/admin`, `/api/*` e previews `.vercel.app`.

### 1.2 Base de Dados & Destaque Imediato (Reunião de Segunda)
- **Catálogo Oficial:** **51 universidades americanas** sincronizadas com dados públicos federais (IPEDS via Urban Institute API + métricas financeiras de retorno do College Scorecard).
- **University of Akron (`unitid 200800`):** Cadastrada com dados completos (`$17,239/ano` de anuidade *out-of-state*, taxa de aceitação `70,91%`, retenção `73%`, graduação 6 anos `53,23%`, salário em 10 anos `$51,221`, taxa de inscrição `$0`, requisitos TOEFL `71` / IELTS `6.0` / Duolingo `95`), foto real de campus otimizada (`1200x670` AVIF/WebP/JPG) e promovida como destaque principal no Hero da página inicial.

### 1.3 Funcionalidades Ativas no MVP v1
1. **Página Inicial (`/`):**
   - Busca direta por nome, curso ou estado + filtros rápidos clicáveis.
   - Cotação comercial **USD/BRL ao vivo** (BCB PTAX com fallback Frankfurter ECB).
   - **Simulador Instantâneo:** conversão de nota escolar brasileira (0–10) para GPA americano (0.0–4.0) e filtro de orçamento anual em Reais.
   - Vitrine interativa de universidades em destaque com seleção rápida para comparação.
2. **Diretório (`/universidades`):**
   - Filtros combinados por estado, natureza (pública/privada), teto de anuidade em USD/BRL, taxa de aceitação, Duolingo, isenção de inglês (*waiver*), bolsas internacionais e aceitação de ENEM, com ordenação e paginação.
3. **Perfil Completo (`/universidade/[slug]`):**
   - **Report Card (`A+` a `D-`)** em 4 dimensões + nota geral.
   - **Breakdown de Custos USD & BRL:** anuidade, moradia/alimentação, materiais e cenários para visto **F-1** (sem bolsa, bolsa média estimada e mérito competitivo).
   - **Admissão & Guia Brasil:** SAT/ACT (percentil 75), requisitos TOEFL/IELTS/Duolingo, avaliação WES, ENEM, prazo de inscrição *Fall* com contagem regressiva e principais cursos oferecidos.
4. **Rankings Programáticos (`/rankings/[category]`):**
   - `/rankings/melhores-universidades-eua`
   - `/rankings/mais-acessiveis-eua`
   - `/rankings/melhores-universidades-florida`
   - `/rankings/sem-toefl-ou-com-duolingo`
5. **Comparador Lado a Lado (`/comparar`) & Bandeja Flutuante:**
   - Comparação simultânea de 2 a 4 universidades em custos USD/BRL, notas, seletividade e requisitos para brasileiros.
6. **Calculadora Completa (`/calculadora`):**
   - Fluxo guiado de elegibilidade com classificação **Safety / Target / Reach** e captura de leads interessados.
7. **Painel Administrativo (`/admin`):**
   - Acesso autenticado para curadoria dos guias Brasil por instituição e exportação segura de leads em CSV.

### 1.4 Ações Imediatas Pós-Go-Live (Curto Prazo na v1)
- [ ] **Google Search Console:** verificar propriedade `miranteusa.com.br` e submeter `https://miranteusa.com.br/sitemap.xml` para acelerar a indexação.
- [ ] **Analytics (PostHog):** avaliar e instalar o SDK do PostHog (*free tier*) na `main` para rastrear funis, buscas e cliques reais dos usuários.
- [ ] **Curadoria Visual do Catálogo:** revisar e atualizar fotos reais de campus das demais 50 universidades (seguindo o padrão aplicado na University of Akron).

---

## 2. Parking Lot — V2 (Para Brainstorm Conjunto Antes da Produção)

> **Regra de Governança:** Os itens abaixo ficam **estacionados** aguardando uma sessão dedicada de brainstorm entre Diego e Nate para validação de prioridade, modelo de receita e momento do *flip*. Protótipos técnicos iniciais já existem isolados nas branches `feat/v2-features` e `feat/v2-design-alt` para facilitar a demonstração.

1. **Rating v2 Multi-API (5 Pilares):**
   - Evolução da fórmula v1 incorporando taxa de conclusão em 6 anos e salário mediano em 10 anos (College Scorecard), impacto científico (`OpenAlex` h-index e citações + classificação `Carnegie`), elegibilidade **STEM OPT (3 anos)** por código CIP, busca por acrônimos (`UAkron`, `MIT`, `FIU`, `BU`), matriz *Direct vs. Pathway/ESL* e exportação de prazos `.ics`.
2. **Integração Open Doors Data (`opendoorsdata.org`):**
   - Adicionar estatísticas oficiais de mobilidade internacional mostrando para quais universidades americanas estudantes brasileiros mais vão e qual o volume de alunos do Brasil no campus.
3. **Diferencial Humano, Reviews de Brasileiros & Monetização:**
   - **Proposta B2B (teste com Akron na segunda-feira):** modelo em que universidades pagam taxa de adesão na plataforma + entrevistas patrocinadas com *alumni* e estudantes brasileiros atuais.
   - **Canal YouTube & Conteúdo:** entrevistas com ex-alunos brasileiros nos EUA para gerar tráfego qualificado para o site.
   - **Curadoria de Relatos Reais:** testar coleta, limpeza e sumarização via IA de experiências reais (ex.: Reddit) **filtradas especificamente pela ótica de estudantes brasileiros**.
4. **Experiência & Testes A/B Visuais:**
   - Adaptar tom e jornada para uma UX mais calorosa e fluida para o público brasileiro, validando variações visuais como o conceito *Observatory* (`feat/v2-design-alt`) via testes A/B após os dados-base estabilizarem.
5. **Busca AI-First / LLM Embutido:**
   - Arquitetura de agente/assistente conversacional mapeada e reservada para implementação após consolidação da base de dados e avaliação de custo x infraestrutura.
6. **Avaliação de Fontes de Dados Pagas:**
   - Caso surjam APIs ou bases pagas relevantes durante a evolução da v2, alinhar o custo-benefício com o Nate antes de contratar.

---

## 3. Demanda Paralela Fora do Escopo MiranteUSA (Alinhada na Call)
- **Jesus Academy:** página de vendas simples para venda de livro/diário (alinhado que **80%+ do foco** permanece no MiranteUSA como projeto principal).

---

## 4. Checkpoint Atual — Onde Paramos (`05/12/2026`)

### Estado da v1 (`main` · Produção `https://miranteusa.com.br`)
- **Acesso & Domínio:** Trava de PIN removida; redirect `308` ativo para `http://` e `https://www.miranteusa.com.br` → `https://miranteusa.com.br`.
- **SEO:** `robots.txt` liberado (`Allow: /`), `/sitemap.xml` dinâmico (59 URLs), tags `<link rel="canonical">`, OpenGraph/Twitter raster e Schema.org (`Organization`, `WebSite`, `CollegeOrUniversity`, `ItemList`, `CollectionPage`, `WebApplication`, `BreadcrumbList`). `/admin` e `/api/*` seguem com `X-Robots-Tag: noindex, nofollow`.
- **Hero & Marca:** Removidas 100% das referências legadas a portais terceiros na UI pública (`HeroShowcase`, SVG e `miranteusa-leads.csv`, com trava anti-regressão em `tests/ui-consistency.test.ts`). No card em destaque da **University of Akron Main Campus** na Hero, **não é exibida nota/rating** por enquanto (`Universidade em Destaque`), aguardando o brainstorm do novo **Mirante Rating**.
- **Próximo passo imediato na v1:** Acompanhar a reunião de segunda-feira com a Akron, submeter o `sitemap.xml` no Google Search Console e avaliar instalação do PostHog.

### Estado da v2 (`Parking Lot` · Branches de Protótipo)
- **`feat/v2-features` (`h:\Miranteusa\.worktrees\v2-features`, commit `c710472`):** Schema aditivo `004_v2_enrichment_and_rating_v2.sql` aplicado no banco, sincronização de Scorecard (`51/51`), OpenAlex (`48/51`), Carnegie, STEM OPT por CIP, busca por siglas (`UAkron`), matriz Direct vs. Pathway/ESL, exportação `.ics`, além do deck/vídeo executivo em `docs/presentations/nate-miranteusa-v2/`.
- **`feat/v2-design-alt` (`h:\Miranteusa\.worktrees\v2-design-alt`, commit `631069c`):** Mesmas features da `feat/v2-features` com sistema visual alternativo **Mirante Editorial Observatory** (`DESIGN_ALT.md`), dark mode, sliders Base UI e sticky `.profile-jump-nav` validados.
- **Onde paramos no Brainstorm da v2:** Definido com o Nate que o **Rating Público** gratuito usará dados oficiais dos EUA, enquanto um futuro **Mirante Rating** (camada paga) focará em critérios críticos para brasileiros (melhores bolsas, facilidade de entrada/acolhimento), além de integrar **Open Doors Data** e **reviews reais de brasileiros**. Falta retomar o brainstorm para decidir o peso de parcerias/bolsas no índice, estratégia de reviews e ordem de *flip* para produção.

