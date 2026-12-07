"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { format } from "date-fns";
import { FaVial, FaSpinner, FaFileSignature } from "react-icons/fa";
import { medicalRecordService } from "@/services/medical-record.service";

export default function StaffLabResultsPage() {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<any>(null);

  // Form State
  const [testCode, setTestCode] = useState("");
  const [resultDataRaw, setResultDataRaw] = useState("");
  const [fileUrl, setFileUrl] = useState("");

  useEffect(() => {
    fetchRecords();
  }, []);

  const fetchRecords = async () => {
    setLoading(true);
    try {
      // Chỉ lấy các bệnh án đang chờ xét nghiệm
      const data = await medicalRecordService.getMedicalRecords({ status: "LAB_PENDING", limit: 100 });
      setRecords(data);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi tải danh sách bệnh án");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenResultForm = (record: any) => {
    setSelectedRecord(record);
    setTestCode("");
    setResultDataRaw('{\n  "whiteBloodCells": "10.5",\n  "redBloodCells": "5.2",\n  "conclusion": "Bình thường"\n}');
    setFileUrl("");
    setIsModalOpen(true);
  };

  const submitLabResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;
    
    let parsedResultData;
    try {
      parsedResultData = JSON.parse(resultDataRaw);
    } catch (err) {
      toast.error("Kết quả phân tích (JSON) không hợp lệ!");
      return;
    }

    setActionLoading(true);
    try {
      await medicalRecordService.recordLabResult(selectedRecord.id || selectedRecord._id, {
        testCode,
        resultData: parsedResultData,
        fileUrl: fileUrl || undefined,
      });
      toast.success("Nhập kết quả xét nghiệm thành công!");
      setIsModalOpen(false);
      fetchRecords(); // Lấy lại danh sách mới
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Lỗi cập nhật kết quả");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="p-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-display font-bold text-neutral-dark dark:text-neutral-light">
          Nhập kết quả Xét nghiệm
        </h1>
      </div>

      <div className="bg-white dark:bg-secondary-dark rounded-3xl shadow-lg border border-gray-100 dark:border-neutral-dark overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-neutral-dark/50 text-gray-500 dark:text-gray-400 text-sm border-b border-gray-100 dark:border-neutral-dark">
                <th className="p-4 font-medium">Bệnh án</th>
                <th className="p-4 font-medium">Thú cưng</th>
                <th className="p-4 font-medium">Bác sĩ chỉ định</th>
                <th className="p-4 font-medium">Chỉ định xét nghiệm</th>
                <th className="p-4 font-medium text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500">
                    <FaSpinner className="animate-spin inline-block mr-2" /> Đang tải dữ liệu...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500 italic">
                    Không có bệnh án nào đang chờ kết quả xét nghiệm.
                  </td>
                </tr>
              ) : (
                records.map((record) => (
                  <tr
                    key={record.id || record._id}
                    className="border-b border-gray-50 dark:border-neutral-dark hover:bg-gray-50 dark:hover:bg-neutral-dark/30 transition-colors"
                  >
                    <td className="p-4">
                      <div className="font-bold text-primary-dark">BA-{record._id.toString().slice(-6).toUpperCase()}</div>
                      <div className="text-sm text-gray-500">
                        Khám ngày: {format(new Date(record.visitDate || record.createdAt), "dd/MM/yyyy")}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-neutral-dark dark:text-neutral-light">{record.petName || record.petId?.name || "N/A"}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-medium">{record.doctorName || record.doctorId?.fullName || "N/A"}</div>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-2">
                        {record.labOrders && record.labOrders.length > 0 ? (
                          record.labOrders.map((order: any, idx: number) => (
                            <span
                              key={idx}
                              className={`px-2 py-1 text-xs font-bold rounded-full ${
                                order.status === "COMPLETED" ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700"
                              }`}
                            >
                              {order.testCode} ({order.status})
                            </span>
                          ))
                        ) : (
                          <span className="text-gray-400 italic">Không có chỉ định</span>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleOpenResultForm(record)}
                        className="bg-primary-main hover:bg-primary-dark text-white px-4 py-2 rounded-full text-sm font-medium transition-colors inline-flex items-center gap-2"
                      >
                        <FaFileSignature /> Nhập KQ
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Nhập kết quả */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-secondary-dark rounded-3xl shadow-xl w-full max-w-lg p-6 animate-in zoom-in-95 duration-200">
            <h2 className="text-2xl font-bold font-display mb-4">Nhập Kết quả Xét nghiệm</h2>
            <form onSubmit={submitLabResult} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Mã Xét nghiệm (Test Code) <span className="text-red-500">*</span></label>
                <select
                  required
                  className="w-full border-2 border-gray-200 dark:border-neutral-dark rounded-xl px-4 py-2 bg-transparent focus:border-primary-main outline-none"
                  value={testCode}
                  onChange={(e) => setTestCode(e.target.value)}
                >
                  <option value="">-- Chọn mã --</option>
                  {selectedRecord?.labOrders
                    ?.filter((o: any) => o.status !== "COMPLETED")
                    .map((order: any, idx: number) => (
                      <option key={idx} value={order.testCode}>
                        {order.testCode}
                      </option>
                    ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">Chỉ hiển thị các mã chưa có kết quả.</p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Kết quả phân tích (Định dạng JSON) <span className="text-red-500">*</span></label>
                <textarea
                  required
                  rows={6}
                  className="w-full border-2 border-gray-200 dark:border-neutral-dark rounded-xl px-4 py-2 bg-transparent focus:border-primary-main outline-none font-mono text-sm"
                  value={resultDataRaw}
                  onChange={(e) => setResultDataRaw(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Đường dẫn file kết đính kèm (URL) (Tùy chọn)</label>
                <input
                  type="text"
                  placeholder="https://..."
                  className="w-full border-2 border-gray-200 dark:border-neutral-dark rounded-xl px-4 py-2 bg-transparent focus:border-primary-main outline-none"
                  value={fileUrl}
                  onChange={(e) => setFileUrl(e.target.value)}
                />
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || !testCode}
                  className="flex-1 py-3 bg-primary-main hover:bg-primary-dark text-white font-bold rounded-xl transition-colors disabled:opacity-50"
                >
                  {actionLoading ? "Đang xử lý..." : "Lưu Kết quả"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
