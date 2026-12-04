-- 003_postgres_search_indexes.sql
-- Native PostgreSQL full-text and trigram search indexes for Mirante USA (replaces local Meilisearch)

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_institutions_name_trgm
  ON institutions USING GIN (inst_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_institutions_city_trgm
  ON institutions USING GIN (city gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_institutions_search_tsv
  ON institutions USING GIN (
    to_tsvector(
      'simple',
      COALESCE(inst_name, '') || ' ' || COALESCE(city, '') || ' ' || COALESCE(state_abbr, '')
    )
  );
