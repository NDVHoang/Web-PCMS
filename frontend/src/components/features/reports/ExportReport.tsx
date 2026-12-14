"use client";

import { useState } from "react";
import { FileSpreadsheet, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { reportFilename, reportTables, type ReportData } from "./report-data";

export function ExportReport({ data }: { data: ReportData }) {
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const { writeWorkbook } = await import("./workbook");
      const buffer = await writeWorkbook(data.period, reportTables(data));
      const blob = new Blob([new Uint8Array(buffer)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = reportFilename(data.period);
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      toast.error("Không thể tạo tệp Excel. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={download}
      disabled={busy}
      className="inline-flex items-center gap-2 rounded-xl bg-[#0d2b26] px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600"
    >
      {busy ? <LoaderCircle className="size-4 animate-spin" /> : <FileSpreadsheet className="size-4" />}
      Xuất Excel
    </button>
  );
}
