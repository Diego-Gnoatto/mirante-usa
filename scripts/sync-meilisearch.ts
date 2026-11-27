import type { MeiliSearch } from "meilisearch";
import type postgres from "postgres";
import { getDb, type InstitutionFull } from "../src/lib/db";
import {
  createMeiliClient,
  ensureMeiliIndexConfigured,
  INSTITUTIONS_INDEX,
  toMeiliDocument,
  type InstitutionSearchDocument,
} from "../src/lib/search";

export interface BulkSyncOptions {
  sql?: postgres.Sql;
  meiliClient?: MeiliSearch;
  meiliHost?: string;
  meiliApiKey?: string;
  batchSize?: number;
}

export interface BulkSyncResult {
  indexed: number;
  batches: number;
}

/**
 * Configures `institutions_index` settings per Spec 04 and pushes all rows
 * from `v_institutions_current` to Meilisearch.
 */
export async function syncAllInstitutionsToSearch(
  options?: BulkSyncOptions
): Promise<BulkSyncResult> {
  const sql = options?.sql ?? getDb();
  const client = createMeiliClient(options);
  const batchSize = options?.batchSize ?? 500;

  await ensureMeiliIndexConfigured(client);

  const rows = await sql<InstitutionFull[]>`
    SELECT *
    FROM v_institutions_current
    ORDER BY unitid ASC
  `;

  if (rows.length === 0) {
    console.log(
      `[sync-meilisearch] Configured '${INSTITUTIONS_INDEX}'; no rows found in v_institutions_current.`
    );
    return { indexed: 0, batches: 0 };
  }

  const documents = rows.map(toMeiliDocument);
  const index = client.index<InstitutionSearchDocument>(INSTITUTIONS_INDEX);
  const enqueuedTasks = await index.addDocumentsInBatches(
    documents,
    batchSize,
    { primaryKey: "unitid" }
  );

  for (const enqueued of enqueuedTasks) {
    const completed = await index.waitForTask(enqueued.taskUid);
    if (completed.status === "failed") {
      throw new Error(
        `[sync-meilisearch] Batch task ${enqueued.taskUid} failed: ${
          completed.error?.message ?? "unknown error"
        }`
      );
    }
  }

  console.log(
    `[sync-meilisearch] Configured '${INSTITUTIONS_INDEX}' and indexed ${documents.length} institutions across ${enqueuedTasks.length} batch(es).`
  );
  return { indexed: documents.length, batches: enqueuedTasks.length };
}

if (import.meta.main) {
  const sql = getDb();
  syncAllInstitutionsToSearch({ sql })
    .catch((err) => {
      console.error("[sync-meilisearch] Failed:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await sql.end({ timeout: 5 });
    });
}
