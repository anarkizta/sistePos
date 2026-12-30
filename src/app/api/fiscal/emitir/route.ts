import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { AuthError, assertHasAnyPermission, getSessionContextById } from "@/lib/auth";
import { HttpError, createTxAudit } from "@/lib/sale-service";
import { buildDtePayload, isFiscalSendConfigured, sendFiscalDocument } from "@/lib/fiscal-send";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    await assertHasAnyPermission(session.userId, ["reporte_ganancias_ver", "usuario_editar"]);
    const body = (await request.json().catch(() => ({}))) as { documentId?: unknown };
    const documentId = Number(body.documentId);
    if (!Number.isFinite(documentId)) {
      throw new HttpError("Indica el id del documento fiscal", 400);
    }
    const doc = await prisma.fiscalDocument.findUnique({
      where: { id: documentId },
      include: { sale: { include: { items: { orderBy: { id: "asc" } } } } },
    });
    if (!doc) {
      throw new HttpError("Documento fiscal no encontrado", 404);
    }
    if (doc.status !== "PENDING") {
      throw new HttpError("El documento no esta pendiente", 409);
    }
    const payload = buildDtePayload(doc, doc.sale);
    if (!isFiscalSendConfigured()) {
      return NextResponse.json(
        { error: "Proveedor fiscal no configurado (FISCAL_SEND_ENABLED/FISCAL_PROVIDER_URL)", payload },
        { status: 409 },
      );
    }
    const sent = await sendFiscalDocument(doc, doc.sale);
    if (!sent.sent) {
      return NextResponse.json({ error: "Proveedor fiscal no configurado", payload }, { status: 409 });
    }
    const issued = await prisma.$transaction(async (tx) => {
      const updated = await tx.fiscalDocument.update({
        where: { id: doc.id },
        data: { status: "ISSUED", folioSii: sent.folioSii, issuedAt: new Date() },
      });
      await createTxAudit(tx, {
        actorUserId: session.userId,
        action: "fiscal_emitir",
        entityType: "FiscalDocument",
        entityId: doc.id,
        message: `Emision fiscal ${updated.type}`,
        dataJson: { tipo: updated.type, folioSii: updated.folioSii },
      });
      return updated;
    });
    return NextResponse.json({ document: issued, payload });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission },
        { status: error.status },
      );
    }
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return NextResponse.json({ error: "Error al emitir el documento fiscal" }, { status: 500 });
  }
}
