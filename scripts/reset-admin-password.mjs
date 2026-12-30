// Restablece la contraseña del administrador sin leer ni imprimir la anterior.
// Uso: node scripts/reset-admin-password.mjs [username]
// - Si hay un solo usuario con rol ADMIN, lo usa; si hay varios, aborta listando solo nombres.
// - Genera una contraseña temporal aleatoria, guarda solo el hash bcrypt (coste 12),
//   desbloquea la cuenta y cierra sus sesiones activas. La clave se imprime una sola vez:
//   entrégala al dueño por un canal seguro y cámbiala tras el primer ingreso.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    const match = readFileSync(file, "utf8").match(/^DATABASE_URL\s*=\s*(.+)$/m);
    if (match) {
      const value = match[1].trim().replace(/^["']|["']$/g, "");
      process.env.DATABASE_URL = value;
      return value;
    }
  }
  throw new Error("DATABASE_URL no está definido (entorno o archivo de entorno local)");
}

const databaseUrl = loadDatabaseUrl();
const prisma = new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl) });

function randomPassword() {
  const base = randomBytes(18).toString("base64url").replace(/[^A-Za-z0-9]/g, "");
  return `${base.slice(0, 20)}!A1a`;
}

async function main() {
  const wanted = process.argv[2] || process.env.RESET_ADMIN_USERNAME || null;
  const admins = await prisma.user.findMany({
    where: { userRoles: { some: { role: { code: "ADMIN" } } } },
    select: { id: true, username: true },
    orderBy: { id: "asc" },
  });
  if (admins.length === 0) throw new Error("No se encontró ningún usuario con rol ADMIN.");
  let target = null;
  if (wanted) {
    target = admins.find((u) => u.username === wanted) ?? null;
    if (!target) {
      throw new Error(
        `El usuario ${wanted} no tiene rol ADMIN. Administradores: ${admins.map((u) => u.username).join(", ")}`,
      );
    }
  } else if (admins.length === 1) {
    target = admins[0];
  } else {
    throw new Error(
      `Hay varios administradores (${admins.map((u) => u.username).join(", ")}). Indica cuál restablecer: node scripts/reset-admin-password.mjs <username>`,
    );
  }
  const password = randomPassword();
  const passwordHash = bcrypt.hashSync(password, 12);
  await prisma.user.update({
    where: { id: target.id },
    data: { passwordHash, credentialType: "PASSWORD", isActive: true, lockedUntil: null },
  });
  await prisma.authSession.updateMany({
    where: { userId: target.id, endedAt: null },
    data: { endedAt: new Date() },
  });
  console.log("Usuario administrador restablecido:", target.username);
  console.log("Contraseña temporal (usar una sola vez):", password);
  console.log("Guárdala en tu gestor de contraseñas y cámbiala tras el primer ingreso.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Error al restablecer la contraseña");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
