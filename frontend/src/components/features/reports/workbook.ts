import ExcelJS from "exceljs";
import type { ReportPeriod } from "./report-data";

interface Table {
  name: string;
  headers: string[];
  currencyColumn?: number;
  currencyRow?: number;
  rows: (string | number)[][];
}

export async function writeWorkbook(period: ReportPeriod, tables: Table[]) {
  if (!tables.length) throw new Error("Select at least one worksheet");
  const book = new ExcelJS.Workbook();
  book.creator = "Web-PCMS";

  for (const table of tables) {
    const sheet = book.addWorksheet(table.name);
    sheet.addRow([`Web-PCMS · ${table.name}`]);
    sheet.addRow([`Từ ${period.dateFrom} đến ${period.dateTo}`]);
    sheet.addRow(table.headers);
    if (table.rows.length) sheet.addRows(table.rows);
    else sheet.addRow(["Không có dữ liệu trong kỳ"]);
    sheet.views = [{ state: "frozen", ySplit: 3, showGridLines: false }];
    sheet.properties.defaultRowHeight = 20;
    sheet.columns.forEach((column, index) => {
      column.width = index === 0 ? 42 : 24;
    });

    const last = table.headers.length;
    sheet.mergeCells(1, 1, 1, last);
    sheet.mergeCells(2, 1, 2, last);
    sheet.getRow(1).height = 32;
    sheet.getRow(2).height = 23;
    sheet.getRow(3).height = 25;

    sheet.eachRow((row, rowIndex) => {
      row.eachCell((cell, column) => {
        const heading = rowIndex === 1 || rowIndex === 3;
        const color = rowIndex === 1 ? "FF0D2B26" : rowIndex === 3 ? "FF117660"
          : rowIndex % 2 === 0 ? "FFEDF7F3" : "FFFFFFFF";
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: color } };
        cell.font = {
          name: "Calibri",
          size: rowIndex === 1 ? 15 : 11,
          bold: heading,
          color: { argb: heading ? "FFFFFFFF" : "FF193F37" },
        };
        const numeric = typeof cell.value === "number";
        cell.alignment = { vertical: "middle", horizontal: numeric ? "right" : "left", indent: 1 };
        if (numeric) {
          const money = column === table.currencyColumn || rowIndex - 3 === table.currencyRow;
          cell.numFmt = money ? '#,##0 "₫"' : "#,##0";
        }
      });
    });
  }

  return book.xlsx.writeBuffer();
}
