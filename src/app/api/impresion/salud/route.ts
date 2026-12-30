import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { AuthError, getSessionContextById } from "@/lib/auth";
import { agentHealth } from "@/lib/print-agent";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    await getSessionContextById(sessionId);

    const health = await agentHealth();
    return NextResponse.json({
      ok: health.online,
      agentOnline: health.online,
      simulated: health.simulated,
      checkedAt: health.checkedAt,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al consultar el agente de caja" }, { status: 500 });
  }
}
