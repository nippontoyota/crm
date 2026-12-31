import ExcelJS from "exceljs";
import { getCurrentUser } from "@/lib/auth";

/** Sample Excel file showing the columns the lead upload understands. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "SUB_ADMIN")) return new Response("Not authorised", { status: 403 });

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Leads");
  ws.columns = [
    { header: "Name", key: "name", width: 24 },
    { header: "Phone", key: "phone", width: 16 },
    { header: "Email", key: "email", width: 26 },
    { header: "City", key: "city", width: 16 },
    { header: "Source", key: "source", width: 20 },
    { header: "Sub-source", key: "leadSubSource", width: 22 },
    { header: "Model", key: "model", width: 16 },
    { header: "Campaign", key: "campaign", width: 18 },
    { header: "Remarks", key: "remarks", width: 30 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.getColumn("phone").numFmt = "@";
  ws.addRow({ name: "Sample Customer", phone: "9876543210", email: "", city: "Kochi", source: "Tele-in", leadSubSource: "GOOGLE", model: "", campaign: "", remarks: "Delete this row" });

  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="nippon-crm-leads-template.xlsx"',
    },
  });
}
