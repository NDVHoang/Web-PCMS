"use client";

import { useState } from "react";
import { FileSpreadsheet, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { allSheets, sheetLabels, reportFilename, reportTables, type SheetKey, type ReportData } from "./report-data";

export function ExportReport({ data }: { data: ReportData }) {
  const [selected, setSelected] = useState<SheetKey[]>(allSheets);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const { writeWorkbook } = await import("./workbook");
      const buffer = await writeWorkbook(data.period, reportTables(data, selected));
      const blob = new Blob([new Uint8Array(buffer)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = reportFilename(data.period);
      link.click();
      setOpen(false);
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      toast.error("Không thể tạo tệp Excel. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  const primary = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#0d2b26] px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600";
  return (
    <Dialog open={open} onOpenChange={(value) => { if (!busy) setOpen(value); }}>
      <DialogTrigger asChild>
        <button type="button" className={primary}>
          <FileSpreadsheet className="size-4" />
          Xuất Excel
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl bg-white text-gray-900 dark:bg-secondary-dark dark:text-white">
        <DialogHeader>
          <DialogTitle>Xuất báo cáo Excel</DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-gray-300">
            Từ {data.period.dateFrom} đến {data.period.dateTo} theo bộ lọc trên Dashboard.
          </DialogDescription>
        </DialogHeader>
        <fieldset disabled={busy} className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">Chọn trang tính</legend>
          {allSheets.map((key) => (
            <label key={key} className="flex cursor-pointer items-center gap-3 rounded-xl border border-gray-200 p-3 text-sm dark:border-neutral-dark">
              <input
                type="checkbox"
                className="size-4 accent-emerald-700"
                checked={selected.includes(key)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setSelected((keys) => checked ? [...keys, key] : keys.filter((item) => item !== key));
                }}
              />
              {sheetLabels[key]}
            </label>
          ))}
        </fieldset>
        <DialogFooter>
          <button type="button" onClick={download} disabled={busy || !selected.length} className={primary}>
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : <FileSpreadsheet className="size-4" />}
            {busy ? "Đang tạo tệp…" : `Tải xuống (${selected.length})`}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
