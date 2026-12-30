// Respaldo de la base de datos con mysqldump (nunca imprime la URL de conexión).
// Uso: npm run backup
// Variables opcionales:
//   DATABASE_URL       conexión (por defecto se lee de .env / .env.local si existe)
//   MYSQLDUMP_PATH     ruta a mysqldump.exe (default: MySQL Server 8.0, luego `mysqldump` en PATH)
//   BACKUP_DIR         carpeta destino (default: backups)
//   BACKUP_SECOND_DIR  segunda copia (p. ej. disco externo), si se define
//   BACKUP_KEEP        cuántos respaldos conservar en BACKUP_DIR (default: 14, 0 = todos)
import { spawn } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, copyFileSync } from "node:fs";
import path from "node:path";

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  for (const name of [".env.local", ".env"]) {
    const file = path.join(process.cwd(), name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*DATABASE_URL\s*=\s*(.+)\s*$/);
      if (match) return match[1].trim().replace(/^["']|["']$/g, "");
    }
  }
  throw new Error("Falta DATABASE_URL (defínela en el entorno o en .env / .env.local).");
}

function parseDbUrl(raw) {
  const url = new URL(raw);
  return {
    host: url.hostname || "127.0.0.1",
    port: url.port || "3306",
    user: decodeURIComponent(url.username || "root"),
    password: decodeURIComponent(url.password || ""),
    database: (url.pathname || "").replace(/^\//, ""),
  };
}

const db = parseDbUrl(loadDatabaseUrl());
if (!db.database) throw new Error("DATABASE_URL no indica una base de datos.");

const mysqldump =
  process.env.MYSQLDUMP_PATH ||
  (existsSync("C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqldump.exe")
    ? "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqldump.exe"
    : "mysqldump");

const backupDir = process.env.BACKUP_DIR || "backups";
mkdirSync(backupDir, { recursive: true });

const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
const fileName = `sistepos-${stamp}.sql`;
const outFile = path.join(backupDir, fileName);

const args = [
  `--host=${db.host}`,
  `--port=${db.port}`,
  `--user=${db.user}`,
  "--single-transaction",
  "--routines",
  "--triggers",
  "--events",
  db.database,
];

const child = spawn(mysqldump, args, {
  env: { ...process.env, MYSQL_PWD: db.password },
  stdio: ["ignore", "pipe", "pipe"],
});
let stderr = "";
child.stderr.on("data", (chunk) => {
  stderr += chunk.toString();
});
const out = createWriteStream(outFile);
child.stdout.pipe(out);

child.on("error", (error) => {
  console.error(`No se pudo ejecutar mysqldump (${mysqldump}): ${error.message}`);
  process.exit(1);
});

child.on("close", (code) => {
  out.end();
  if (code !== 0) {
    console.error("mysqldump terminó con error:");
    console.error(stderr.trim().split("\n").slice(-5).join("\n"));
    process.exit(1);
  }

  const size = statSync(outFile).size;
  console.log(`Respaldo creado: ${outFile} (${size} bytes)`);

  const secondDir = process.env.BACKUP_SECOND_DIR;
  if (secondDir) {
    mkdirSync(secondDir, { recursive: true });
    const secondFile = path.join(secondDir, fileName);
    copyFileSync(outFile, secondFile);
    console.log(`Segunda copia: ${secondFile}`);
  }

  const keep = Number.parseInt(process.env.BACKUP_KEEP || "14", 10);
  if (Number.isFinite(keep) && keep > 0) {
    const backups = readdirSync(backupDir)
      .filter((name) => /^sistepos-\d{8}-\d{6}\.sql$/.test(name))
      .sort()
      .reverse();
    for (const old of backups.slice(keep)) {
      unlinkSync(path.join(backupDir, old));
      console.log(`Rotación: eliminado ${old}`);
    }
  }
});
