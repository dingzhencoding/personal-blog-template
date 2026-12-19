// Imports content/*.md into the blog database. Existing rows with the same
// (type, slug) are updated, so the script is safe to re-run after edits.
import mysql from "mysql2/promise";
import { readContentEntries } from "./content.mjs";

const entries = readContentEntries();
if (entries.length === 0) {
  console.log("No published Markdown entries found under content/.");
  process.exit(0);
}

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  charset: "utf8mb4",
});

for (const entry of entries) {
  await pool.execute(
    `INSERT INTO entries (type,slug,title,summary,body_md,tags,status,cover_url,image_urls,published_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE title=VALUES(title),summary=VALUES(summary),body_md=VALUES(body_md),tags=VALUES(tags),
       status=VALUES(status),cover_url=VALUES(cover_url),image_urls=VALUES(image_urls),published_at=VALUES(published_at)`,
    [entry.type, entry.slug, entry.title, entry.summary, entry.bodyMd, JSON.stringify(entry.tags), entry.status,
      entry.coverImageUrl, JSON.stringify(entry.imageUrls), new Date(entry.publishedAt)],
  );
}
console.log(`Imported ${entries.length} entries from content/*.md.`);
await pool.end();
