# Static Search Implementation Plan

## Goal
Replace Meilisearch with static search to eliminate Meilisearch dependency and reduce production complexity.

## Tasks
1. Create static search module (src/lib/static-search.ts)
2. Create static institution data (src/data/institutions-index.json)
3. Update searchInstitutions to use static search
4. Update /api/search endpoint
5. Update tests
6. Remove Meilisearch dependency

## Detailed Tasks

1. Create static search module (src/lib/static-search.ts)
   - Export staticInstitutions array from curated MVP institutions
   - Implement searchInstitutionsStatic(params, options) -> DirectorySearchResult
   - Implement filtering, sorting, faceting logic on static data
   - Return DirectorySearchResult with engine: "static"

2. Update searchInstitutions in src/lib/search.ts
   - Remove Meilisearch client code paths
   - Make searchInstitutions use static search by default
   - Keep Postgres fallback (but remove Meilisearch dependency entirely)

3. Update /api/search endpoint
   - Make it use static search instead of Meilisearch/Postgres fallback
   - Keep same contract (DirectorySearchResult with engine: "static")

4. Update tests
   - Modify search-contract.test.ts for static engine
   - Update api-search.test.ts
   - Update any mock data in test files

5. Remove Meilisearch dependency
   - Remove meilisearch from package.json
   - Remove scripts/sync-meilisearch.ts
   - Remove scripts/sync-search-meilisearch.ts

6. Test on localhost:4323
   - Start dev server
   - Verify /api/search returns results
   - Verify /universidades shows search results
   - Verify no Meilisearch references in logs
