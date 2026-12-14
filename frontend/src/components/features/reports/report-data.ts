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

export function revenueTable({ revenue }: ReportData) {
  return {
    name: sheetLabels.revenue,
    headers: ["Kỳ báo cáo", "Doanh thu (VND)"],
    rows: revenue.map(({ date, revenue }) => [date, revenue]),
  };
}

export function registrationsTable({ registrations }: ReportData) {
  return {
    name: sheetLabels.registrations,
    headers: ["Kỳ báo cáo", "Số hồ sơ mới"],
    rows: registrations.map(({ date, count }) => [date, count]),
  };
}

export function servicesTable({ services }: ReportData) {
  return {
    name: sheetLabels.services,
    headers: ["Dịch vụ", "Số giao dịch", "Doanh thu (VND)"],
    rows: services.map(({ displayName, count, revenue }) => [displayName, count, revenue]),
  };
}
