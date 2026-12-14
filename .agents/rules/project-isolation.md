# Project Isolation Rules (`mirante-usa`)

This project is strictly isolated from Agência Local Web's infrastructure and accounts.

## Forbidden Resources

Agents and scripts in this workspace MUST NEVER connect to, query, mutate, or reference:

- `espocrm`
- `espocrm-db`
- `espocrm-whatsapp`
- `alw-paperclip`
- Any shared Agência Local Web Supabase project, database credentials, or MCP servers (`awfwellness-*`, `reju-*`, `rejustemcells-*`, etc.).

## Allowed Infrastructure

- **Database:** Only the dedicated `mirante-usa` PostgreSQL / Supabase instance (`vbnnyuvcdqxqapbicqhj`) configured via local `.env` (`DATABASE_URL`).
- **Search:** Native PostgreSQL search (`pg_trgm` + `tsvector`), or the isolated local Docker Compose stack defined in `./docker-compose.yml` (`name: mirante-usa`, container `mirante-usa-meilisearch`, network `mirante_usa_net`, volume `mirante_usa_meili_data`, host port `${MEILISEARCH_PORT:-7700}`).
- **Rules & Skills:** Any project-specific rules or skills must live strictly inside this workspace under `.agents/rules/` and `.agents/skills/`.
- **Packages & Secrets:** Dependencies stay in local `node_modules/`; secrets stay in gitignored `.env` (never committed).
