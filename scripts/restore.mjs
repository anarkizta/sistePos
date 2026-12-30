// Restauración de un respaldo SQL con el cliente mysql (nunca imprime la URL de conexión).
// Uso: npm run restore -- <archivo.sql>
// Requiere confirmación expresa:  RESTORE_CONFIRM=sistepos npm run restore -- <archivo.sql>
// Opcional: RESTORE_DATABASE_URL para restaurar en otra base (p. ej. una temporal de prueba).
import { spawn } from "node:child_process";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import path from "node:path";

if (process.env.RESTORE_CONFIRM !== "sistepos") {
  console.error("Restauración cancelada: define RESTORE_CONFIRM=sistepos para confirmar.");
  process.exit(1);
}

const file = process.argv[2];
if (!file || !existsSync(file)) {
  console.error("Indica el archivo de respaldo: npm run restore -- <archivo.sql>");
  process.exit(1);
}

function loadDatabaseUrl() {
  if (process.env.RESTORE_DATABASE_URL) return process.env.RESTORE_DATABASE_URL;
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  for (const name of [".env.local", ".env"]) {
    const envFile = path.join(process.cwd(), name);
    if (!existsSync(envFile)) continue;
    for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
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
if (!db.database) throw new Error("La URL de conexión no indica una base de datos destino.");

const mysql =
  process.env.MYSQL_PATH ||
  (existsSync("C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysql.exe")
    ? "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysql.exe"
    : "mysql");

const args = [`--host=${db.host}`, `--port=${db.port}`, `--user=${db.user}`, db.database];
const child = spawn(mysql, args, {
  env: { ...process.env, MYSQL_PWD: db.password },
  stdio: ["pipe", "pipe", "pipe"],
});
let stderr = "";
child.stderr.on("data", (chunk) => {
  stderr += chunk.toString();
});
createReadStream(file).pipe(child.stdin);

child.on("error", (error) => {
  console.error(`No se pudo ejecutar mysql (${mysql}): ${error.message}`);
  process.exit(1);
});

child.on("close", (code) => {
  if (code !== 0) {
    console.error("La restauración terminó con error:");
    console.error(stderr.trim().split("\n").slice(-5).join("\n"));
    process.exit(1);
  }
  console.log(`Restauración aplicada desde ${file} sobre la base "${db.database}".`);
});
