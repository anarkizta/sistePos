import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { AuthError, assertHasAnyPermission, getSessionContextById } from "@/lib/auth";
import { openDrawer } from "@/lib/print-agent";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    await assertHasAnyPermission(session.userId, ["turno_cerrar", "turno_arqueo"]);

    const result = await openDrawer();
    return NextResponse.json(result, { status: result.ok ? 200 : 502 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al abrir el cajón" }, { status: 500 });
  }
}
