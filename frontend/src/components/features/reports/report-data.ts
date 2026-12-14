import type {
  KPISummary,
  PetRegistrationDataPoint,
  RevenueDataPoint,
  ServiceUsageDataPoint,
} from "@/services/report.service";

export interface ReportPeriod {
  dateFrom: string;
  dateTo: string;
}

export interface ReportData {
  period: ReportPeriod;
  summary: KPISummary;
  revenue: RevenueDataPoint[];
  registrations: PetRegistrationDataPoint[];
  services: (ServiceUsageDataPoint & { displayName: string })[];
}

export const sheetLabels = {
  summary: "Tổng quan",
  revenue: "Doanh thu",
  registrations: "Thú cưng mới",
  services: "Dịch vụ",
} as const;

export type SheetKey = keyof typeof sheetLabels;

export function reportFilename(period: ReportPeriod) {
  return `PCMS_${period.dateFrom}_${period.dateTo}.xlsx`;
}

function revenueTable({ revenue }: ReportData) {
  return {
    name: sheetLabels.revenue,
    currencyColumn: 2,
    headers: ["Kỳ báo cáo", "Doanh thu (VND)"],
    rows: revenue.map(({ date, revenue }) => [date, revenue]),
  };
}

function registrationsTable({ registrations }: ReportData) {
  return {
    name: sheetLabels.registrations,
    headers: ["Kỳ báo cáo", "Số hồ sơ mới"],
    rows: registrations.map(({ date, count }) => [date, count]),
  };
}

function servicesTable({ services }: ReportData) {
  return {
    name: sheetLabels.services,
    currencyColumn: 3,
    headers: ["Dịch vụ", "Số giao dịch", "Doanh thu (VND)"],
    rows: services.map(({ displayName, count, revenue }) => [displayName, count, revenue]),
  };
}

function summaryTable({ summary }: ReportData) {
  return {
    name: sheetLabels.summary,
    currencyRow: 1,
    headers: ["Chỉ số", "Giá trị"],
    rows: [
      ["Tổng doanh thu (VND)", summary.totalRevenue],
      ["Thú cưng mới đăng ký", summary.newPetsRegistered],
      ...summary.topDiseases.map(({ name, count }) => [`Số ca · ${name}`, count]),
    ],
  };
}

const builders = {
  summary: summaryTable,
  revenue: revenueTable,
  registrations: registrationsTable,
  services: servicesTable,
};

export const allSheets = Object.keys(sheetLabels) as SheetKey[];

export function reportTables(data: ReportData, selected: SheetKey[] = allSheets) {
  return allSheets.filter((key) => selected.includes(key)).map((key) => builders[key](data));
}
