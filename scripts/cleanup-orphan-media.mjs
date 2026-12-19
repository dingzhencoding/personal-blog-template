// Lists or deletes rows in `media` that are no longer referenced by any entry
// (draft or published) or the active resume setting. Dry-run by default; pass
// `--delete` to actually remove orphans older than `--min-age-hours` (default 24).
import mysql from "mysql2/promise";

const shouldDelete = process.argv.includes("--delete");
const ageArg = process.argv.find(arg => arg.startsWith("--min-age-hours="));
const minAgeHours = ageArg ? Math.max(0, Number(ageArg.slice("--min-age-hours=".length))) : 24;
if (!Number.isFinite(minAgeHours)) {
  console.error("Invalid --min-age-hours value.");
  process.exit(1);
}

const mediaUuidRe = /\/api\/media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi;

function collectFromText(text, into) {
  if (typeof text !== "string" || !text) return;
  for (const match of text.matchAll(mediaUuidRe)) into.add(match[1].toLowerCase());
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  charset: "utf8mb4",
});

try {
  const referenced = new Set();

  const [entries] = await pool.query("SELECT body_md, cover_url, image_urls FROM entries");
  for (const row of entries) {
    collectFromText(row.body_md, referenced);
    collectFromText(row.cover_url, referenced);
    const urls = Array.isArray(row.image_urls)
      ? row.image_urls
      : typeof row.image_urls === "string"
        ? (() => { try { return JSON.parse(row.image_urls); } catch { return []; } })()
        : [];
    for (const url of urls) collectFromText(url, referenced);
  }

  try {
    const [settings] = await pool.query("SELECT value_json FROM settings WHERE name = 'resume' LIMIT 1");
    const raw = settings[0]?.value_json;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (parsed && typeof parsed.mediaId === "string") referenced.add(parsed.mediaId.toLowerCase());
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === "ER_NO_SUCH_TABLE")) throw error;
  }

  const minAgeMinutes = Math.round(minAgeHours * 60);
  const [mediaRows] = minAgeMinutes > 0
    ? await pool.query(
      `SELECT id, name, mime, size_bytes, created_at
       FROM media
       WHERE created_at <= DATE_SUB(NOW(3), INTERVAL ? MINUTE)
       ORDER BY created_at ASC`,
      [minAgeMinutes],
    )
    : await pool.query(
      `SELECT id, name, mime, size_bytes, created_at
       FROM media
       ORDER BY created_at ASC`,
    );

  const orphans = mediaRows.filter(row => !referenced.has(String(row.id).toLowerCase()));
  const totalBytes = orphans.reduce((sum, row) => sum + Number(row.size_bytes || 0), 0);

  if (orphans.length === 0) {
    console.log(`No orphan media found (referenced: ${referenced.size}, min age: ${minAgeHours}h).`);
  } else {
    console.log(`Found ${orphans.length} orphan media rows (${formatBytes(totalBytes)}, min age: ${minAgeHours}h):`);
    for (const row of orphans) {
      console.log(`  - ${row.id}  ${row.mime}  ${formatBytes(Number(row.size_bytes || 0))}  ${row.name}`);
    }

    if (!shouldDelete) {
      console.log("Dry run only. Re-run with --delete to remove these rows.");
    } else {
      const batchSize = 100;
      let deleted = 0;
      for (let i = 0; i < orphans.length; i += batchSize) {
        const ids = orphans.slice(i, i + batchSize).map(row => row.id);
        const placeholders = ids.map(() => "?").join(",");
        const [result] = await pool.execute(`DELETE FROM media WHERE id IN (${placeholders})`, ids);
        deleted += result.affectedRows;
      }
      console.log(`Deleted ${deleted} orphan media rows (freed ~${formatBytes(totalBytes)}).`);
    }
  }
} finally {
  await pool.end();
}
