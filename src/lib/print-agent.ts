/**
 * Cliente HTTP hacia el agente local de caja (agent/caja-agent.mjs).
 *
 * Configuración por variables de entorno del servidor web:
 * - PRINT_AGENT_URL: base del agente, por defecto http://127.0.0.1:9100
 * - PRINT_AGENT_TOKEN: token compartido con el agente (opcional)
 *
 * Si el agente no responde, se devuelve simulated=true para no bloquear
 * la venta: el ticket queda registrado como simulado y el cajero puede
 * usar la impresión del navegador como respaldo.
 */

export type PrintJobResult = {
  ok: boolean;
  simulated: boolean;
  agentOnline: boolean;
  message: string;
};

function agentBaseUrl(): string {
  return (process.env.PRINT_AGENT_URL ?? "http://127.0.0.1:9100").replace(/\/+$/, "");
}

function agentHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = process.env.PRINT_AGENT_TOKEN;
  if (token) headers["x-agent-token"] = token;
  return headers;
}

async function postToAgent(path: string, body: unknown): Promise<PrintJobResult> {
  try {
    const res = await fetch(`${agentBaseUrl()}${path}`, {
      method: "POST",
      headers: agentHeaders(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      return {
        ok: false,
        simulated: false,
        agentOnline: true,
        message: typeof data.error === "string" ? data.error : `El agente respondió ${res.status}`,
      };
    }
    return {
      ok: true,
      simulated: data.simulated === true,
      agentOnline: true,
      message: typeof data.message === "string" ? data.message : "Trabajo enviado al agente de caja",
    };
  } catch {
    return {
      ok: true,
      simulated: true,
      agentOnline: false,
      message: "Agente de caja no disponible: impresión simulada (sin bloquear la venta)",
    };
  }
}

export async function printText(
  text: string,
  opts?: { drawer?: boolean; copies?: number },
): Promise<PrintJobResult> {
  return postToAgent("/print", {
    text,
    drawer: opts?.drawer ?? false,
    copies: opts?.copies ?? 1,
  });
}

export async function openDrawer(): Promise<PrintJobResult> {
  return postToAgent("/drawer", {});
}

export async function agentHealth(): Promise<{
  online: boolean;
  simulated: boolean | null;
  checkedAt: string;
}> {
  const checkedAt = new Date().toISOString();
  try {
    const res = await fetch(`${agentBaseUrl()}/health`, {
      headers: agentHeaders(),
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return { online: false, simulated: null, checkedAt };
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return {
      online: true,
      simulated: typeof data.simulated === "boolean" ? data.simulated : null,
      checkedAt,
    };
  } catch {
    return { online: false, simulated: null, checkedAt };
  }
}
