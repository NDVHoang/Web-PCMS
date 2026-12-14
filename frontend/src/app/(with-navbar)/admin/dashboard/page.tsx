"use client";

import { useEffect, useState } from "react";
import { ExportReport } from "@/components/features/reports/ExportReport";
import type { ReportData, ReportPeriod } from "@/components/features/reports/report-data";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  reportService,
  KPISummary,
  RevenueDataPoint,
  PetRegistrationDataPoint,
  HealthTrendDataPoint
} from "@/services/report.service";
import { DollarSign, Activity, Users, HeartPulse, Filter, Calendar, AlertTriangle } from "lucide-react";

// Helper function để map service type sang tên tiếng Việt
const getServiceDisplayName = (serviceType: string): string => {
  const mapping: { [key: string]: string } = {
    MEDICAL: "Khám bệnh",
    GROOMING: "Làm đẹp",
    BOARDING: "Lưu trú",
  };
  return mapping[serviceType] || serviceType;
};

// Helper function để lấy màu cho mỗi dịch vụ
const getServiceColor = (serviceType: string): string => {
  const colorMap: { [key: string]: string } = {
    MEDICAL: "#10b981", // green
    GROOMING: "#f59e0b", // amber
    BOARDING: "#3b82f6", // blue
  };
  return colorMap[serviceType] || "#8b5cf6"; // purple as fallback
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuthStore();

  const [timeRange, setTimeRange] = useState<"7_DAYS" | "30_DAYS" | "THIS_MONTH" | "THIS_YEAR">("30_DAYS");

  const [kpi, setKpi] = useState<KPISummary | null>(null);
  const [revenueData, setRevenueData] = useState<RevenueDataPoint[]>([]);
  const [petData, setPetData] = useState<PetRegistrationDataPoint[]>([]);
  const [serviceData, setServiceData] = useState<ReportData["services"]>([]);
  const [period, setPeriod] = useState<ReportPeriod | null>(null);
  const [healthData, setHealthData] = useState<HealthTrendDataPoint[]>([]);


  // Mock states
  const [isRevenueMock, setIsRevenueMock] = useState(false);
  const [isPetMock, setIsPetMock] = useState(false);
  const [isServiceMock, setIsServiceMock] = useState(false);

  const [loadingData, setLoadingData] = useState(true);
  const [mounted, setMounted] = useState(false);
useEffect(() => {
    setMounted(true);
  }, []);
// Route Guard
  useEffect(() => {
    if (mounted && !isLoading) {
      if (!isAuthenticated || user?.role !== "ADMIN") {
        router.push("/auth/login");
      }
    }
  }, [mounted, isLoading, isAuthenticated, user, router]);

  // Fetch Reports
  const fetchReports = async () => {
    if (user?.role !== "ADMIN") return;

    try {
      setLoadingData(true);

      const today = new Date();
      let dateFromObj = new Date();

      switch (timeRange) {
        case "7_DAYS":
          dateFromObj.setDate(today.getDate() - 7);
          break;
        case "30_DAYS":
          dateFromObj.setDate(today.getDate() - 30);
          break;
        case "THIS_MONTH":
          dateFromObj.setDate(1); // 1st day of current month
          break;
        case "THIS_YEAR":
          dateFromObj.setMonth(0, 1); // 1st Jan of current year
          break;
      }

      const dateTo = today.toISOString().split("T")[0];
      const dateFrom = dateFromObj.toISOString().split("T")[0];

      const params = { dateFrom, dateTo };
      setPeriod(null);

      const [kpiSummary, revenueReport, petRegistrationsReport, serviceUsageReport, healthTrendsReport] = await Promise.all([
        reportService.getKPISummary(params).catch(() => null),
        reportService.getRevenueReport(params).catch(() => []),
        reportService.getPetRegistrationsReport(params).catch(() => []),
        reportService.getServiceUsageReport(params).catch(() => []),
        reportService.getHealthTrendsReport(params).catch(() => []),
      ]);

      if (kpiSummary) {
        const newPetsRegistered = (petRegistrationsReport || []).reduce((acc: number, curr: any) => acc + (curr.count || 0), 0);
        const topDiseases = (healthTrendsReport || []).map((h: any) => ({
          name: h.disease || h._id,
          count: h.caseCount || h.count || 0
        })).slice(0, 2);

        setKpi({
          ...kpiSummary,
          occupancyRate: Math.min(100, Math.round(((kpiSummary.boardingOccupancy || 0) / 20) * 100)),
          newPetsRegistered,
          topDiseases
        });

      }

      setRevenueData((revenueReport || []).map((item: any) => ({
        date: item.date || item._id,
        revenue: item.amount || item.revenue || 0
      })));
      setIsRevenueMock(false);

      setPetData((petRegistrationsReport || []).map((item: any) => ({
        date: item.date || item._id,
        count: item.count || 0
      })));
      setIsPetMock(false);

      const mergedServiceReport = (serviceUsageReport || []).reduce((acc: any[], item: any) => {
        let name = item.serviceName || item.serviceType || item._id || "Dịch vụ";
        if (name === "BOARDING_DEPOSIT") name = "BOARDING"; // Merge deposit into boarding

        const existing = acc.find(x => x.serviceName === name);
        if (existing) {
          existing.count += (item.count || item.usageCount || 0);
          existing.revenue += (item.revenue || 0);
        } else {
          acc.push({
            serviceName: name,
            count: item.count || item.usageCount || 0,
            revenue: item.revenue || 0
          });
        }
        return acc;
      }, []);

      setServiceData(mergedServiceReport.map((item: any) => ({
        serviceName: item.serviceName,
        displayName: getServiceDisplayName(item.serviceName),
        count: item.count,
        revenue: item.revenue
      })));
      setIsServiceMock(false);
      setPeriod(params);

      setHealthData((healthTrendsReport || []).map((item: any) => ({
        petId: item.disease || "unknown",
        petName: item.disease || "Không rõ",
        species: "Cộng đồng",
        issue: `Số ca mắc: ${item.caseCount || item.count || 0} ca`,
        date: new Date().toISOString(),
        severity: (item.caseCount || 0) > 5 ? "HIGH" : "MEDIUM"
      })));

    } catch (error) {
      console.error("Lỗi khi tải báo cáo:", error);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (mounted && user?.role === "ADMIN") {
      fetchReports();
    }
  }, [user, timeRange, mounted]);

  if (!mounted || isLoading || loadingData || user?.role !== "ADMIN") {
    return (
      <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-gray-200 dark:bg-gray-800 rounded-lg mb-8"></div>

        {/* KPI Skeleton */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white dark:bg-secondary-dark p-6 rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm h-36">
              <div className="flex items-center justify-between">
                <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-1/2"></div>
                <div className="h-10 w-10 bg-gray-100 dark:bg-gray-900 rounded-xl"></div>
              </div>
              <div className="mt-6 h-8 bg-gray-200 dark:bg-gray-800 rounded w-3/4"></div>
            </div>
          ))}
        </div>

        {/* Charts Skeleton */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 mt-8">
          <div className="bg-white dark:bg-secondary-dark p-6 rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm h-96 flex flex-col">
            <div className="h-6 bg-gray-200 dark:bg-gray-800 rounded w-1/3 mb-6"></div>
            <div className="flex-1 bg-gray-100 dark:bg-black/20 rounded-2xl"></div>
          </div>
          <div className="bg-white dark:bg-secondary-dark p-6 rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm h-96 flex flex-col">
            <div className="h-6 bg-gray-200 dark:bg-gray-800 rounded w-1/3 mb-6"></div>
            <div className="flex-1 bg-gray-100 dark:bg-black/20 rounded-2xl"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-display font-bold text-gray-900 dark:text-white">
            Tổng quan Hoạt động
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm">
            Báo cáo thống kê doanh thu, khách hàng và hoạt động phòng khám.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 max-w-full">
        <div className="flex items-center gap-2 bg-white dark:bg-secondary-dark p-1.5 rounded-2xl border border-gray-100 dark:border-neutral-dark shadow-sm overflow-x-auto">
          {[
            { value: "7_DAYS", label: "7 ngày qua" },
            { value: "30_DAYS", label: "30 ngày qua" },
            { value: "THIS_MONTH", label: "Tháng này" },
            { value: "THIS_YEAR", label: "Năm nay" },
          ].map((range) => (
            <button
              key={range.value}
              onClick={() => setTimeRange(range.value as any)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                timeRange === range.value
                  ? "bg-[#0d2b26] text-white dark:bg-emerald-600 shadow-md"
                  : "text-gray-500 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-neutral-dark"
              }`}
            >
              {range.label}
            </button>
          ))}
        </div>
          {period && kpi && (
            <ExportReport data={{ period, summary: kpi, revenue: revenueData, registrations: petData, services: serviceData }} />
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {/* Doanh thu */}
        <div className="bg-white dark:bg-secondary-dark p-5 md:p-6 rounded-2xl border border-gray-100 dark:border-neutral-dark shadow-sm hover:shadow-md transition-shadow group">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400">Tổng doanh thu</h3>
            <div className="p-2.5 bg-green-100 dark:bg-green-900/30 rounded-xl text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform">
              <DollarSign className="size-5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl font-black font-display text-gray-900 dark:text-white">
              {new Intl.NumberFormat("vi-VN", {
                style: "currency",
                currency: "VND",
              }).format(kpi?.totalRevenue || 0)}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 dark:text-emerald-400 px-2 py-0.5 rounded-full">
              +12% so với kỳ trước
            </span>
          </div>
        </div>
    {/* Đăng ký mới */}
        <div className="bg-white dark:bg-secondary-dark p-5 md:p-6 rounded-2xl border border-gray-100 dark:border-neutral-dark shadow-sm hover:shadow-md transition-shadow group">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400">Thú cưng mới đăng ký</h3>
            <div className="p-2.5 bg-amber-100 dark:bg-amber-900/30 rounded-xl text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform">
              <Users className="size-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-2xl font-black font-display text-gray-900 dark:text-white">
              {kpi?.newPetsRegistered || 0}
            </span>
            <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">hồ sơ</span>
          </div>
          <div className="mt-3">
             <span className="text-xs text-gray-400 dark:text-gray-500 font-medium">Theo khoảng thời gian lọc</span>
          </div>
        </div>

        {/* Bệnh phổ biến */}
        <div className="bg-white dark:bg-secondary-dark p-5 md:p-6 rounded-2xl border border-gray-100 dark:border-neutral-dark shadow-sm hover:shadow-md transition-shadow group">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400">Top bệnh phổ biến</h3>
            <div className="p-2.5 bg-red-100 dark:bg-red-900/30 rounded-xl text-red-600 dark:text-red-400 group-hover:scale-110 transition-transform">
              <HeartPulse className="size-5" />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {kpi?.topDiseases && kpi.topDiseases.length > 0 ? (
              kpi.topDiseases.slice(0, 2).map((disease: any, idx) => (
                <span key={idx} className="text-xs font-bold bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400 px-2.5 py-1 rounded-full border border-red-100 dark:border-red-900/50">
                  {typeof disease === 'string' ? disease : `${disease.name || 'Bệnh'} (${disease.count || 0})`}
                </span>
              ))
            ) : (
              <span className="text-sm font-medium text-gray-400 dark:text-gray-600 mt-1">Chưa đủ dữ liệu</span>
            )}
          </div>
        </div>
      </div>

      {/* Layer 2: Revenue & Service Usage */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Biểu đồ doanh thu (7/12) */}
        <div className="lg:col-span-7 bg-white dark:bg-secondary-dark p-6 rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold font-display text-gray-900 dark:text-white">Xu hướng Doanh thu</h3>
            {isRevenueMock && (
              <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400 text-xs font-bold border border-orange-200 dark:border-orange-800/50 flex items-center gap-1.5">
                <AlertTriangle className="size-3" />
                Dữ liệu mẫu
              </span>
            )}
          </div>
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" strokeOpacity={0.5} />
                <XAxis 
                  dataKey="date" 
                  tick={{ fontSize: 12, fill: '#6B7280' }} 
                  axisLine={false} 
                  tickLine={false}
                  tickFormatter={(val) => {
                    const d = new Date(val);
                    return `${d.getDate()}/${d.getMonth()+1}`;
                  }}
                  dy={10}
                />
                <YAxis 
                  tick={{ fontSize: 12, fill: '#6B7280' }} 
                  axisLine={false} 
                  tickLine={false}
                  tickFormatter={(value) => `${value / 1000000}M`}
                  dx={-10}
                />
                <Tooltip 
                  cursor={{ stroke: '#9CA3AF', strokeWidth: 1, strokeDasharray: '4 4' }}
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="bg-[#081a17] text-white p-4 rounded-2xl shadow-xl border border-gray-800">
                          <p className="text-gray-400 text-xs mb-1">{label ? new Date(label as string).toLocaleDateString('vi-VN') : ''}</p>
                          <p className="text-lg font-bold font-display text-emerald-400">
                            {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(payload[0].value as number)}
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
                <Line 
                  type="monotone" 
                  name="Doanh thu (VND)"
                  dataKey="revenue" 
                  stroke="#10b981" 
                  strokeWidth={4} 
                  dot={{ r: 4, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 8, strokeWidth: 0, fill: '#059669' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

        </div>

        {/* Cơ cấu Dịch vụ (5/12) */}
        <div className="lg:col-span-5 bg-white dark:bg-secondary-dark p-6 rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold font-display text-gray-900 dark:text-white">Cơ cấu Dịch vụ</h3>
            {isServiceMock && (
              <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400 text-xs font-bold border border-orange-200 dark:border-orange-800/50 flex items-center gap-1.5">
                <AlertTriangle className="size-3" />
                Dữ liệu mẫu
              </span>
            )}
          </div>
          <div className="flex-1 min-h-[320px] relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={serviceData}
                  cx="50%"
                  cy="50%"
                  innerRadius={80}
                  outerRadius={120}
                  paddingAngle={5}
                  dataKey="count"
                  nameKey="displayName"
                >
                  {serviceData.map((entry, index) => {
                    const color = getServiceColor((entry as any).serviceName);
                    return <Cell key={`cell-${index}`} fill={color} />;
                  })}
                </Pie>
                <Tooltip 
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload as any;
                      return (
                        <div className="bg-[#081a17] text-white p-4 rounded-2xl shadow-xl border border-gray-800">
                          <p className="font-bold text-sm mb-2">{data.displayName || data.serviceName}</p>
                          <p className="text-gray-300 text-xs">Số lượt: <span className="font-bold text-white">{data.count}</span></p>
                          <p className="text-gray-300 text-xs">Doanh thu: <span className="font-bold text-emerald-400">{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(data.revenue || 0)}</span></p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend 
                  layout="horizontal" 
                  verticalAlign="bottom" 
                  align="center"
                  iconType="circle"
                />
              </PieChart>
            </ResponsiveContainer>
            {/* Center Text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-8">
              <span className="text-3xl font-black text-gray-900 dark:text-white">
                {serviceData.reduce((acc, curr) => acc + curr.count, 0)}
              </span>
              <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Lượt</span>
            </div>
          </div>
        </div>
      </div>

      {/* Layer 3: Pet Registrations & Health Warnings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Biểu đồ thú cưng đăng ký mới */}
        <div className="bg-white dark:bg-secondary-dark p-6 rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold font-display text-gray-900 dark:text-white">Tăng trưởng Thú cưng</h3>
            {isPetMock && (
              <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400 text-xs font-bold border border-orange-200 dark:border-orange-800/50 flex items-center gap-1.5">
                <AlertTriangle className="size-3" />
                Dữ liệu mẫu
              </span>
            )}
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={petData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" strokeOpacity={0.5} />
                <XAxis 
                  dataKey="date" 
                  tick={{ fontSize: 12, fill: '#6B7280' }} 
                  axisLine={false} 
                  tickLine={false}
                  tickFormatter={(val) => {
                    const d = new Date(val);
                    return `${d.getDate()}/${d.getMonth()+1}`;
                  }}
                  dy={10}
                />
                <YAxis 
                  tick={{ fontSize: 12, fill: '#6B7280' }} 
                  axisLine={false} 
                  tickLine={false}
                  allowDecimals={false}
                  dx={-10}
                />
                <Tooltip 
                  cursor={{ fill: '#f3f4f6', opacity: 0.4 }}
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="bg-[#081a17] text-white p-3 rounded-2xl shadow-xl border border-gray-800">
                          <p className="text-gray-400 text-xs mb-1">{label ? new Date(label as string).toLocaleDateString('vi-VN') : ''}</p>
                          <p className="text-lg font-bold text-amber-400">
                            +{payload[0].value} <span className="text-sm font-normal text-gray-300">hồ sơ</span>
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
                <Bar 
                  dataKey="count" 
                  name="Số lượng đăng ký mới"
                  fill="#f59e0b" 
                  radius={[6, 6, 0, 0]} 
                  barSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cảnh báo sức khỏe */}
        <div className="bg-white dark:bg-secondary-dark p-6 rounded-3xl border border-gray-100 dark:border-neutral-dark shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold font-display text-gray-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="size-5 text-red-500" />
              Theo dõi sức khỏe
            </h3>
</div>
          <div className="flex-1 overflow-y-auto pr-2 space-y-4">
            {healthData.length > 0 ? (
              healthData.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-4 rounded-2xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-black/20 hover:bg-white dark:hover:bg-black/40 transition-colors shadow-sm">
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-2xl ${
                      item.severity === 'HIGH' ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' :
                      item.severity === 'MEDIUM' ? 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400' :
                      'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400'
                    }`}>
                      <HeartPulse className="size-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        {item.petName}
                        <span className="text-xs font-medium px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                          {item.species}
                        </span>
                      </h4>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{item.issue}</p>

                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400 dark:text-gray-500 font-medium">
                      {new Date(item.date).toLocaleDateString('vi-VN')}
                    </p>
                    <button className="text-xs font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 mt-1 uppercase tracking-wider">
                      Chi tiết &rarr;
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-gray-400 py-10">
                <HeartPulse className="size-12 opacity-20 mb-3" />
                <p className="font-medium">Không có cảnh báo sức khỏe nào</p>

              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
