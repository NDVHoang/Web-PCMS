import ExcelJS from "exceljs";
import type { ReportPeriod } from "./report-data";

interface Table {
  name: string;
  headers: string[];
  rows: (string | number)[][];
}

export async function writeWorkbook(period: ReportPeriod, tables: Table[]) {
  const book = new ExcelJS.Workbook();
  book.creator = "Web-PCMS";

  for (const table of tables) {
    const sheet = book.addWorksheet(table.name);
    sheet.addRow([`Web-PCMS · ${table.name}`]);
    sheet.addRow([`Từ ${period.dateFrom} đến ${period.dateTo}`]);
    sheet.addRow(table.headers);
    sheet.addRows(table.rows);
  }

  return book.xlsx.writeBuffer();
}
