# MiranteUSA V2.1 — Master Architecture & Product Proposal

> **Executive Overview**: A data-driven, zero-subscription B2C platform guiding Brazilian students to U.S. higher education. Designed to eliminate page overcrowding, establish deep trust via authentic Brazilian student telemetry, and drive high-converting lead handoffs to counselors.

---

## 1. Executive Summary & Core Direction

- **Target Audience**: High school students & parents in Brazil seeking undergraduate degrees in the United States.
- **Value Proposition**: Transparent net-price calculations, authentic Brazilian cohort data, and an interactive "Irmão Mais Velho" AI mentor—completely free for families.
- **Business Model**: Reciprocity-based B2C model (no monthly paywalls/subscriptions). Data is monetized via direct qualified counselor/partner referrals and university placement handoffs.

---

## 2. Council Options & Trade-Off Matrix

The 4-specialist council evaluated 5 distinct concepts across UX, AI, Conversion, and Infrastructure:

| Concept | Specialization | Core Focus | Assessment & Trade-offs | Decision |
| :--- | :--- | :--- | :--- | :--- |
| **Concept A** *(Editorial Atelier)* | UX & Motion | Clean magazine typography, high whitespace, subtle scroll cues. | Replaces telemetry clutter; elegant, but needs interactive guidance. | **Adopted (Visual Theme)** |
| **Concept B** *(Obsidian Observatory)* | UX & Motion | Dark-mode telemetry terminal with heavy charts. | High cognitive load for parents; felt too industrial/academic. | **Rejected** |
| **Concept C** *(Family Dossier)* | UX / Conversion | Dual-perspective layout (Student Aspirations vs. Parent Financial ROI). | Solves parent/student alignment on U.S. college affordability. | **Adopted (Structure)** |
| **Concept D** *(Predictive Net-Price)* | B2C Strategy | Real-cost simulator subtracting aid from $60k-$80k sticker prices. | Essential for overcoming U.S. tuition sticker shock in Brazil. | **Adopted (Core Feature)** |
| **Concept E** *(Passo a Passo EUA)* | Gamified Journey | 3-stage step-by-step diagnostic roadmap (Discovery → Fit → Action). | Prevents decision paralysis; clear progress indicators. | **Adopted (User Flow)** |

> [!TIP]
> **Final Recommendation**: **Hybrid A + C + D + E**. Combines Editorial Atelier visuals with the Family Dossier dual view, Predictive Net-Price transparency, and the 3-Stage Diagnostic Wizard.

---

## 3. End-to-End System Architecture

```mermaid
graph TD
    subgraph Client ["Client Browser (Desktop / Mobile)"]
        UI["Astro 5 SSR + React Islands"]
        Wizard["3-Stage Diagnostic Wizard"]
        ChatUI["Side-Chat Drawer (@assistant-ui/react)"]
    end

    subgraph Edge ["Vercel Edge Platform"]
        AstroServer["Astro SSR Middleware / API Routes"]
        ChatAPI["/api/chat-stream (Gemini 2.5 Flash)"]
    end

    subgraph Database ["Supabase PostgreSQL (us-west-2)"]
        PostgresDB[(PostgreSQL 15)]
        pg_trgm["Native Search Index (pg_trgm + tsvector)"]
        Outbox["crm_outbox Queue Table"]
    end

    subgraph External ["External Integrations"]
        GHL["GoHighLevel / CRM Webhooks"]
        GoogleAI["Google AI Studio (Gemini API)"]
    end

    UI --> AstroServer
    Wizard --> AstroServer
    ChatUI --> ChatAPI
    
    ChatAPI --> GoogleAI
    ChatAPI --> pg_trgm
    AstroServer --> PostgresDB
    
    PostgresDB --> Outbox
    Outbox -- "Vercel Cron / Queue Sync" --> GHL
```

---

## 4. Student Journey & Generative UI Handoff

```mermaid
sequenceDiagram
    autonumber
    actor Student as Brazilian Student / Parent
    participant Web as MiranteUSA Platform
    participant Bot as AI Concierge (Irmão Mais Velho)
    participant CRM as Outbox & Counselor

    Student->>Web: 1. Launches 3-Stage Diagnostic Wizard
    Web-->>Student: Renders Step 1 (Academic & Financial Profile)
    Student->>Web: 2. Input GPA, Budget, Desired Major
    Web->>Bot: 3. Passes MiranteStudentContext
    Bot-->>Web: 4. Triggers Generative UI: show_universities + show_parent_roi_card
    Web-->>Student: Displays Tailored Top 100 Universities & Net-Price Breakdown
    Student->>Bot: 5. Asks "How many Brazilians study at University X?"
    Bot-->>Student: Answers with Brazilian Telemetry & Cohort Data
    Student->>Web: 6. Clicks "Falar com Mentor Humano"
    Web->>CRM: 7. Writes Lead + Diagnostic Dossier to crm_outbox
```

---

## 5. AI Concierge Architecture ("Irmão Mais Velho")

- **Model**: Gemini 2.5 Flash (Primary for speed & tool calling) + Fallback to Groq.
- **Retrieval Strategy**: Top-K SQL Vector grounding instead of hardcoded database dumping.
- **Generative UI Tools**:
  1. `show_universities`: Renders interactive cards for matched U.S. colleges.
  2. `compare_universities`: Renders side-by-side comparison tables.
  3. `show_parent_roi_card`: Visualizes net price, financial aid, and ROI for parents.
  4. `show_us_map`: Displays U.S. geographical distribution of Brazilian cohorts.
  5. `request_human_handoff`: Captures contact details for direct counselor follow-up.

---

## 6. Financial & Infrastructure Cost Model

| Stage | Expected Monthly Active Users | Estimated Monthly Cost | Breakdown |
| :--- | :--- | :--- | :--- |
| **Phase 1 (MVP)** | < 5,000 MAU | **$0.00 / month** | Vercel Hobby + Supabase Free Tier + Gemini Free Quota |
| **Phase 2 (Growth)** | 5,000 - 50,000 MAU | **$153 - $173 / month** | Supabase Pro ($25) + Vercel Pro ($20) + Gemini API (~$108) |
| **Phase 3 (Scale)** | > 50,000 MAU | Scaling Usage-Based | Standard serverless pay-as-you-go scaling |

---

> [!IMPORTANT]
> **Strict Compliance Guidelines**:
> 1. **Zero Competitor Mentions**: No reference platform brand names allowed anywhere in code or UI.
> 2. **Complete Isolation**: Strict independence from Agência Local Web infrastructure.
> 3. **Reciprocity-First**: 100% free experience for Brazilian families.
