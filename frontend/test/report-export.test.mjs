import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import {
  reportPeriod, reportFilename, reportTables,
} from "../src/components/features/reports/report-data.ts";
import { writeWorkbook } from "../src/components/features/reports/workbook.ts";

const data = {
  period: { dateFrom: "2026-01-01", dateTo: "2026-12-14" },
  summary: {
    totalRevenue: 180000,
    newPetsRegistered: 2,
    topDiseases: [{ name: "Viêm da", count: 3 }],
  },
  revenue: [{ date: "2026-01", revenue: 180000 }, { date: "2026-02", revenue: 0 }],
  registrations: [{ date: "2026-01", count: 2 }],
  services: [{ displayName: "Lưu trú", count: 1, revenue: 180000 }],
};

async function roundTrip(input, keys) {
  const buffer = await writeWorkbook(input.period, reportTables(input, keys));
  return new ExcelJS.Workbook().xlsx.load(buffer);
}

test("uses inclusive local dates across the new year", () => {
  const now = new Date(2026, 0, 2, 1);
  assert.deepEqual(reportPeriod("7_DAYS", now), { dateFrom: "2025-12-27", dateTo: "2026-01-02" });
  assert.equal(reportPeriod("30_DAYS", now).dateFrom, "2025-12-04");
  assert.equal(reportPeriod("THIS_MONTH", new Date(2024, 1, 29)).dateFrom, "2024-02-01");
  assert.equal(reportPeriod("THIS_YEAR", new Date(2026, 11, 14)).dateFrom, "2026-01-01");
  assert.equal(reportFilename(data.period), "PCMS_2026-01-01_2026-12-14.xlsx");
});

test("preserves numeric data and currency formats in all four worksheets", async () => {
  const book = await roundTrip(data);
  assert.deepEqual(book.worksheets.map((s) => s.name), ["Tổng quan", "Doanh thu", "Thú cưng mới", "Dịch vụ"]);
  const [summary, revenue, pets, services] = book.worksheets;
  assert.equal(summary.getCell("B4").value, 180000);
  assert.equal(summary.getCell("B5").value, 2);
  assert.equal(summary.getCell("A6").value, "Số ca · Viêm da");
  assert.equal(summary.getCell("B6").value, 3);
  assert.equal(revenue.getCell("A4").value, "2026-01");
  assert.equal(revenue.getCell("B5").value, 0);
  assert.equal(pets.getCell("B4").value, 2);
  assert.equal(services.getCell("A4").value, "Lưu trú");
  assert.equal(services.getCell("B4").value, 1);
  assert.equal(services.getCell("C4").value, revenue.getCell("B4").value);
  for (const cell of [summary.getCell("B4"), revenue.getCell("B4"), services.getCell("C4")]) {
    assert.equal(cell.value, 180000);
    assert.match(cell.numFmt, /₫/);
  }
  assert.doesNotMatch(summary.getCell("B5").numFmt, /₫/);
  for (const sheet of book.worksheets) {
    assert.equal(sheet.views[0].ySplit, 3);
    assert.equal(sheet.getCell("A2").value, "Từ 2026-01-01 đến 2026-12-14");
  }
});

test("honors the selected subset once in dashboard order", async () => {
  const book = await roundTrip(data, ["services", "summary", "services"]);
  assert.deepEqual(book.worksheets.map((s) => s.name), ["Tổng quan", "Dịch vụ"]);
});

test("keeps formula-like service labels as plain text", async () => {
  const services = [{ ...data.services[0], displayName: "=1+2" }];
  const book = await roundTrip({ ...data, services }, ["services"]);
  assert.equal(book.worksheets[0].getCell("A4").value, "=1+2");
});

test("marks an empty result without adding fake numbers", async () => {
  const book = await roundTrip({ ...data, revenue: [] }, ["revenue"]);
  assert.equal(book.worksheets[0].getCell("A4").value, "Không có dữ liệu trong kỳ");
  assert.equal(book.worksheets[0].getCell("B4").value, null);
});

test("refuses to serialize a workbook with no sheets", async () => {
  await assert.rejects(roundTrip(data, []), /at least one worksheet/);
});
