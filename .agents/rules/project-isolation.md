# Project Isolation Rules (`niche-edu`)

This project is strictly isolated from Agência Local Web's infrastructure and accounts.

## Forbidden Resources

Agents and scripts in this workspace MUST NEVER connect to, query, mutate, or reference:

- `espocrm`
- `espocrm-db`
- `espocrm-whatsapp`
- `alw-paperclip`
- Any shared Agência Local Web Supabase project, database credentials, or MCP servers (`awfwellness-*`, `reju-*`, `rejustemcells-*`, etc.).

## Allowed Infrastructure

- **Database:** Only the dedicated `niche-edu` PostgreSQL / Supabase instance configured via local `.env` (`DATABASE_URL`).
- **Search:** Only the isolated Docker Compose stack defined in `./docker-compose.yml` (`name: niche-edu`, container `niche-edu-meilisearch`, network `niche_edu_net`, volume `niche_edu_meili_data`, host port `${MEILISEARCH_PORT:-7700}`).
- **Rules & Skills:** Any project-specific rules or skills must live strictly inside this workspace under `.agents/rules/` and `.agents/skills/`.
- **Packages & Secrets:** Dependencies stay in local `node_modules/`; secrets stay in gitignored `.env` (never committed).
