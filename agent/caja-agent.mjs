// Agente local de caja (Bloque 5, modo simulador)
// Escucha solo en 127.0.0.1 y recibe texto ya formateado desde la web.
// - PRINT_MODE=simulate (default): guarda cada impresión en SIM_OUT sin tocar hardware.
// - PRINT_MODE=device: escribe los bytes ESC/POS en DEVICE_PATH (probar con la impresora real al final).
// Token opcional: si AGENT_TOKEN está definido, exige header x-agent-token igual.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.AGENT_PORT || 9100);
const HOST = "127.0.0.1";
const TOKEN = process.env.AGENT_TOKEN || "";
const MODE = (process.env.PRINT_MODE || "simulate").toLowerCase();
const DEVICE_PATH = process.env.DEVICE_PATH || "";
const SIM_OUT = process.env.SIM_OUT || path.join(here, "simulated-prints.txt");
const LOG_OUT = process.env.LOG_OUT || path.join(here, "print-log.txt");

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) });
  res.end(data);
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        resolve({});
      }
    });
    req.on("error", () => resolve({}));
  });
}

function authorized(req) {
  if (!TOKEN) return true;
  return req.headers["x-agent-token"] === TOKEN;
}

function escposBytes(text, drawer) {
  const parts = [Buffer.from(String(text), "utf8")];
  if (drawer) parts.push(Buffer.from([0x1b, 0x70, 0x00, 0x19, 0xfa])); // ESC p: pulso cajón (pin 2)
  parts.push(Buffer.from([0x1d, 0x56, 0x00])); // GS V: corte total
  return Buffer.concat(parts);
}

async function output(text, drawer, copies) {
  const n = Math.max(1, Math.min(10, copies || 1));
  const bytes = Buffer.concat(Array.from({ length: n }, () => escposBytes(text, drawer)));
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      if (MODE === "device") {
        if (!DEVICE_PATH) throw new Error("DEVICE_PATH no configurado para el modo device");
        await fs.promises.appendFile(DEVICE_PATH, bytes);
        await logAttempt({ ok: true, attempt, simulated: false, copies: n });
        return { ok: true, simulated: false, mode: MODE };
      }
      const stamp = new Date().toISOString();
      await fs.promises.appendFile(SIM_OUT, `\n--- ${stamp} (copias: ${n}) ---\n${text}`, "utf8");
      await logAttempt({ ok: true, attempt, simulated: true, copies: n });
      return { ok: true, simulated: true, mode: MODE, out: SIM_OUT };
    } catch (err) {
      lastError = err;
      await logAttempt({ ok: false, attempt, simulated: MODE !== "device", copies: n, error: err instanceof Error ? err.message : String(err) }).catch(() => undefined);
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("No se pudo imprimir");
}

async function logAttempt(entry) {
  const line = JSON.stringify({ ts: new Date().toISOString(), mode: MODE, ...entry }) + "\n";
  await fs.promises.appendFile(LOG_OUT, line, "utf8");
}
const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/health") {
      return sendJson(res, 200, { ok: true, mode: MODE, simulated: MODE !== "device", port: PORT });
    }
    if (!authorized(req)) return sendJson(res, 401, { ok: false, error: "Token inválido" });

    if (req.method === "POST" && req.url === "/print") {
      const body = await readBody(req);
      const result = await output(String(body.text ?? ""), Boolean(body.drawer), body.copies);
      return sendJson(res, 200, result);
    }
    if (req.method === "POST" && req.url === "/drawer") {
      const result = MODE === "device"
        ? await output("", true, 1)
        : await output("(apertura de cajón)", true, 1);
      return sendJson(res, 200, result);
    }
    return sendJson(res, 404, { ok: false, error: "Ruta no encontrada" });
  } catch (err) {
    return sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : "Error del agente" });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[caja-agent] http://${HOST}:${PORT} modo=${MODE}${MODE === "device" ? ` dispositivo=${DEVICE_PATH}` : ` salida=${SIM_OUT}`}`);
});
