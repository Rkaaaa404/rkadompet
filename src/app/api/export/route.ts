import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { isAuthenticatedRequest } from "@/lib/auth";
import { buildTransactionsCsv } from "@/lib/csv";
import { todayJakarta } from "@/lib/money";
import { listAllTransactionsForExport } from "@/lib/services/transactions";

export async function GET(request: NextRequest) {
  const authed = await isAuthenticatedRequest(request);
  if (!authed) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = listAllTransactionsForExport(db);
  const csv = buildTransactionsCsv(rows);
  const filename = `dompet-transaksi-${todayJakarta()}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
