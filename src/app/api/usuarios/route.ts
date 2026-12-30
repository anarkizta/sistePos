import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { AuthError, getSessionContextById } from "@/lib/auth";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    await getSessionContextById(sessionId);
    const users = await prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, username: true, displayName: true },
      orderBy: { username: "asc" },
    });
    return NextResponse.json(users);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Error al listar usuarios" }, { status: 500 });
  }
}
