import { NextResponse } from "next/server";
import { forwardPdf } from "@/lib/pdfRoute";

const OBJECT_ID = /^[a-f0-9]{24}$/i;

// GET /app/admin-employees/benefits/<periodId>/fixed-bonuses/<bonusId>: Excel de un bono fijo (.xlsx). Reenvía el
// archivo del API con la sesión de la cookie. 404 si el bono no está en el periodo
export async function GET(_request: Request, { params }: { params: Promise<{ periodId: string; bonusId: string }> }) {
  const { periodId, bonusId } = await params;
  if (!OBJECT_ID.test(bonusId)) {
    return new NextResponse("El enlace no es válido", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  return forwardPdf(periodId, (id) => `/tenant/admin-employees/benefits/${id}/fixed-bonuses/${bonusId}/excel`, "bono.xlsx");
}
