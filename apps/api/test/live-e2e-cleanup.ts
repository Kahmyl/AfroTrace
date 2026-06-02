import type { DataSource, EntityManager } from "typeorm";

type CleanupCounts = {
  users: number;
  artistProfiles: number;
  artworks: number;
  orders: number;
};

const liveEmailPatterns = ["live-%@afrotrace.test", "chain-%@afrotrace.test", "blocked-admin-%@afrotrace.test"];
const liveArtworkTitlePatterns = ["Live E2E Textile %", "Blocked Live E2E Textile %", "Chain E2E Textile %"];
const liveArtistDisplayNamePatterns = ["Live Studio %", "Chain Studio %"];

export async function cleanupLiveE2eData(dataSource: DataSource): Promise<CleanupCounts> {
  return dataSource.transaction((manager) => cleanupLiveE2eDataWithManager(manager));
}

async function cleanupLiveE2eDataWithManager(manager: EntityManager): Promise<CleanupCounts> {
  const userIds = await selectIds(
    manager,
    `SELECT id FROM users WHERE ${liveEmailPatterns.map((_, index) => `email LIKE $${index + 1}`).join(" OR ")}`,
    liveEmailPatterns,
  );

  const artistProfileIds = await selectIds(
    manager,
    `SELECT id FROM artist_profiles WHERE user_id = ANY($1::uuid[]) OR ${liveArtistDisplayNamePatterns.map((_, index) => `display_name LIKE $${index + 2}`).join(" OR ")}`,
    [userIds, ...liveArtistDisplayNamePatterns],
  );

  const artworkIds = await selectIds(
    manager,
    `SELECT id FROM artworks WHERE artist_id = ANY($1::uuid[]) OR ${liveArtworkTitlePatterns.map((_, index) => `title LIKE $${index + 2}`).join(" OR ")}`,
    [artistProfileIds, ...liveArtworkTitlePatterns],
  );

  const orderIds = await selectIds(
    manager,
    `SELECT DISTINCT orders.id
       FROM orders
       LEFT JOIN order_items ON order_items.order_id = orders.id
      WHERE orders.buyer_id = ANY($1::uuid[])
         OR order_items.artwork_id = ANY($2::uuid[])`,
    [userIds, artworkIds],
  );

  await deleteFrom(manager, "royalty_events", "order_id = ANY($1::uuid[]) OR artwork_id = ANY($2::uuid[])", [orderIds, artworkIds]);
  await deleteFrom(manager, "payouts", "order_id = ANY($1::uuid[]) OR recipient_user_id = ANY($2::uuid[])", [orderIds, userIds]);
  await deleteFrom(manager, "ledger_entries", "order_id = ANY($1::uuid[])", [orderIds]);
  await deleteFrom(manager, "payments", "order_id = ANY($1::uuid[]) OR buyer_id = ANY($2::uuid[])", [orderIds, userIds]);
  await deleteFrom(manager, "blockchain_events", "tx_hash IN (SELECT tx_hash FROM blockchain_transactions WHERE artwork_id = ANY($1::uuid[]) OR user_id = ANY($2::uuid[]) OR order_id = ANY($3::uuid[]))", [artworkIds, userIds, orderIds]);
  await deleteFrom(manager, "blockchain_transactions", "artwork_id = ANY($1::uuid[]) OR user_id = ANY($2::uuid[]) OR order_id = ANY($3::uuid[])", [artworkIds, userIds, orderIds]);
  await deleteFrom(manager, "mint_intents", "artwork_id = ANY($1::uuid[]) OR requested_by_user_id = ANY($2::uuid[])", [artworkIds, userIds]);
  await deleteFrom(manager, "artwork_nfts", "artwork_id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "artwork_recommendations", "source_artwork_id = ANY($1::uuid[]) OR recommended_artwork_id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "pricing_suggestions", "artwork_id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "artist_performance_snapshots", "artist_id = ANY($1::uuid[])", [artistProfileIds]);
  await deleteFrom(manager, "marketplace_anomaly_signals", "subject_id = ANY($1::uuid[]) OR subject_id = ANY($2::uuid[])", [artworkIds, userIds]);
  await deleteFrom(manager, "artwork_text_embeddings", "artwork_id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "artwork_image_embeddings", "artwork_id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "artwork_ai_metadata", "artwork_id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "artwork_verifications", "artwork_id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "artwork_metadata_validations", "artwork_id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "artwork_image_hashes", "artwork_id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "artwork_duplicate_checks", "artwork_id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "verification_review_actions", "entity_id = ANY($1::uuid[]) OR performed_by = ANY($2::uuid[])", [[...artistProfileIds, ...artworkIds], userIds]);
  await deleteFrom(manager, "provenance_records", "artwork_id = ANY($1::uuid[]) OR artist_profile_id = ANY($2::uuid[]) OR actor_user_id = ANY($3::uuid[])", [artworkIds, artistProfileIds, userIds]);
  await deleteFrom(manager, "order_items", "order_id = ANY($1::uuid[]) OR artwork_id = ANY($2::uuid[]) OR artist_id = ANY($3::uuid[])", [orderIds, artworkIds, artistProfileIds]);
  await deleteFrom(manager, "orders", "id = ANY($1::uuid[]) OR buyer_id = ANY($2::uuid[])", [orderIds, userIds]);
  await deleteFrom(manager, "sale_listings", "artwork_id = ANY($1::uuid[]) OR seller_user_id = ANY($2::uuid[])", [artworkIds, userIds]);
  await deleteFrom(manager, "admin_reviews", "reviewable_id = ANY($1::uuid[]) OR reviewed_by = ANY($2::uuid[])", [[...artworkIds, ...artistProfileIds], userIds]);
  await deleteFrom(manager, "artwork_category_map", "artwork_id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "artwork_media", "artwork_id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "artworks", "id = ANY($1::uuid[])", [artworkIds]);
  await deleteFrom(manager, "artist_verifications", "artist_profile_id = ANY($1::uuid[]) OR reviewed_by = ANY($2::uuid[])", [artistProfileIds, userIds]);
  await deleteFrom(manager, "artist_profiles", "id = ANY($1::uuid[]) OR user_id = ANY($2::uuid[])", [artistProfileIds, userIds]);
  await deleteFrom(manager, "wallet_nonces", "user_id = ANY($1::uuid[])", [userIds]);
  await deleteFrom(
    manager,
    "outbox_events",
    "actor_id = ANY($1::uuid[]) OR payload::text LIKE $2 OR payload::text LIKE $3 OR payload::text LIKE $4 OR payload::text LIKE $5 OR payload::text LIKE $6",
    [userIds, "%live-%@afrotrace.test%", "%chain-%@afrotrace.test%", "%blocked-admin-%@afrotrace.test%", "%Live E2E Textile%", "%Chain E2E Textile%"],
  );
  await deleteFrom(manager, "idempotency_records", "actor_id = ANY($1::uuid[])", [userIds]);
  await deleteFrom(manager, "audit_logs", "actor_id = ANY($1::uuid[]) OR entity_id = ANY($2::uuid[])", [userIds, [...userIds, ...artistProfileIds, ...artworkIds, ...orderIds]]);
  await deleteFrom(manager, "users", "id = ANY($1::uuid[])", [userIds]);

  return {
    users: userIds.length,
    artistProfiles: artistProfileIds.length,
    artworks: artworkIds.length,
    orders: orderIds.length,
  };
}

async function selectIds(manager: EntityManager, sql: string, params: unknown[]): Promise<string[]> {
  const rows = (await manager.query(sql, params)) as Array<{ id: string }>;
  return rows.map((row) => row.id);
}

async function deleteFrom(manager: EntityManager, tableName: string, whereClause: string, params: unknown[]) {
  const exists = await tableExists(manager, tableName);
  if (!exists) return;
  await manager.query(`DELETE FROM ${tableName} WHERE ${whereClause}`, params);
}

async function tableExists(manager: EntityManager, tableName: string) {
  const rows = (await manager.query("SELECT to_regclass($1) AS table_name", [tableName])) as Array<{ table_name: string | null }>;
  return Boolean(rows[0]?.table_name);
}
