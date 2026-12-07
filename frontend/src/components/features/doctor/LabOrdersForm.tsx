"use client";

import React, { useState } from "react";
import { FaVial, FaTrash, FaSearch, FaFileAlt, FaEye, FaUpload, FaCheck, FaTimes, FaPlus } from "react-icons/fa";
import { useQuery } from "@tanstack/react-query";
import { fetchClinicalServices } from "@/services/doctorApi";

export type LabOrderStatus = "PENDING" | "PROCESSING" | "DONE";

export interface LabOrder {
  id: string; // unique order id for the list
  testId: string;
  testCode?: string;
  testName: string;
  price: number;
  note: string;
  status: LabOrderStatus;
  resultData?: Record<string, string>;
  resultFileUrl?: string;
  resultFile?: File;
}



interface LabOrdersSectionProps {
  selectedOrders: LabOrder[];
  onChange: (orders: LabOrder[]) => void;
}

const STATUS_CONFIG: Record<LabOrderStatus, { label: string; bg: string; text: string }> = {
  PENDING: { label: "Chờ thực hiện", bg: "bg-warning/20", text: "text-warning" },
  PROCESSING: { label: "Đang xử lý", bg: "bg-info/20", text: "text-info" },
  DONE: { label: "Đã có kết quả", bg: "bg-green-500/20", text: "text-green-500" },
};

export default function LabOrdersForm({ selectedOrders, onChange }: LabOrdersSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [editingResultId, setEditingResultId] = useState<string | null>(null);
  
  // Fetch real catalog from backend
  const { data: allTests = [], isLoading } = useQuery({
    queryKey: ["clinical-services"],
    queryFn: fetchClinicalServices,
  });

  // Modal State
  const [resultParams, setResultParams] = useState<{ key: string; value: string }[]>([]);
  const [resultNotes, setResultNotes] = useState("");
  const [resultFile, setResultFile] = useState<File | null>(null);

  const handleAddTest = (catalogItem: { testId: string; testCode?: string; testName: string; price: number }) => {
    // Prevent duplicates
    const alreadyExists = selectedOrders.some(o => o.testId === catalogItem.testId);
    if (alreadyExists) return;

    const newOrder: LabOrder = {
      id: `order-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      testId: catalogItem.testId,
      testCode: catalogItem.testCode,
      testName: catalogItem.testName,
      price: catalogItem.price,
      note: "",
      status: "PENDING",
    };
    onChange([...selectedOrders, newOrder]);
    setSearchQuery("");
  };

  const toggleTest = (catalogItem: { testId: string; testCode?: string; testName: string; price: number }) => {
    const existingOrder = selectedOrders.find(o => o.testId === catalogItem.testId);
    if (existingOrder) {
      removeOrder(existingOrder.id);
    } else {
      handleAddTest(catalogItem);
    }
  };

  const updateOrderNote = (id: string, note: string) => {
    onChange(selectedOrders.map((o) => (o.id === id ? { ...o, note } : o)));
  };

  const removeOrder = (id: string) => {
    onChange(selectedOrders.filter((o) => o.id !== id));
  };

  const handleOpenResultModal = (order: LabOrder) => {
    setEditingResultId(order.id);
    if (order.resultData) {
      const { notes, ...rest } = order.resultData;
      setResultNotes(notes || "");
      const params = Object.entries(rest).map(([key, value]) => ({ key, value }));
      setResultParams(params.length > 0 ? params : [{ key: "", value: "" }]);
    } else {
      setResultNotes("");
      setResultParams([{ key: "", value: "" }]); // Start with 1 empty param
    }
    setResultFile(order.resultFile || null);
  };

  const handleSaveResult = () => {
    if (!editingResultId) return;
    
    const newResultData: Record<string, string> = {};
    resultParams.forEach(p => {
      if (p.key.trim() && p.value.trim()) {
        newResultData[p.key.trim()] = p.value.trim();
      }
    });
    if (resultNotes.trim()) {
      newResultData.notes = resultNotes.trim();
    }

    onChange(
      selectedOrders.map((o) =>
        o.id === editingResultId
          ? {
              ...o,
              status: "DONE",
              resultData: newResultData,
              resultFileUrl: resultFile ? URL.createObjectURL(resultFile) : o.resultFileUrl,
              resultFile: resultFile || o.resultFile,
            }
          : o
      )
    );
    setEditingResultId(null);
  };

  const totalPrice = selectedOrders.reduce((sum, order) => sum + order.price, 0);

  const filteredSearch = searchQuery.trim()
    ? allTests.filter(
        (t) =>
          t.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
          !selectedOrders.some((o) => o.testId === t._id) // Hide already selected
      )
    : [];

  const editingOrder = selectedOrders.find(o => o.id === editingResultId);

  return (
    <section className="rounded-2xl bg-secondary-dark/60 border border-neutral-dark/50 p-5 shadow-lg relative">
      <h3 className="text-sm font-bold text-foreground/80 uppercase tracking-wider mb-5 flex items-center gap-2">
        <FaVial className="text-info text-lg" />
        Chỉ định Cận lâm sàng
      </h3>

      {/* KHU VỰC 1: Quick Selection & Search */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="flex flex-wrap gap-2 mb-4">
          {isLoading ? (
            <span className="text-xs text-foreground/50">Đang tải danh mục...</span>
          ) : (
            allTests.slice(0, 4).map((catalogItem) => {
              const isSelected = selectedOrders.some((o) => o.testId === catalogItem._id);
              return (
                <button
                  key={catalogItem._id}
                  onClick={() => toggleTest({ testId: catalogItem._id, testCode: catalogItem.testCode, testName: catalogItem.name, price: catalogItem.price })}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all border ${
                    isSelected
                      ? "bg-primary-dark/20 dark:bg-primary-dark/40 text-primary-dark dark:text-primary-light border-primary-dark/30 shadow-inner"
                      : "bg-transparent text-foreground/60 border-neutral-dark/50 hover:border-primary-dark/50 hover:text-primary-light"
                  }`}
                >
                  {isSelected ? <FaCheck /> : <FaPlus />} {catalogItem.name}
                </button>
              );
            })
          )}
        </div>

        {/* Search Input */}
        <div className="relative">
          <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-foreground/40" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm xét nghiệm khác..."
            className="w-full bg-transparent border border-neutral-dark/50 rounded-xl py-3 pl-10 pr-4 text-sm text-foreground focus:outline-none focus:border-primary-dark/50 focus:ring-1 focus:ring-primary-dark/50 transition-all placeholder:text-foreground/30"
          />
          
          {/* Search Dropdown */}
          {searchQuery.trim() && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-secondary-dark border border-neutral-dark rounded-xl shadow-xl z-10 overflow-hidden">
              {filteredSearch.length > 0 ? (
                filteredSearch.map((catalogItem) => (
                  <button
                    key={catalogItem._id}
                    onClick={() => handleAddTest({ testId: catalogItem._id, testCode: catalogItem.testCode, testName: catalogItem.name, price: catalogItem.price })}
                    className="w-full text-left px-4 py-3 text-sm text-foreground/80 hover:bg-neutral-dark/50 hover:text-primary-light transition-colors flex justify-between items-center"
                  >
                    <span>{catalogItem.name}</span>
                    <span className="text-xs text-foreground/50">{catalogItem.price.toLocaleString()} ₫</span>
                  </button>
                ))
              ) : (
                <div className="px-4 py-3 text-sm text-foreground/50 text-center">
                  Không tìm thấy xét nghiệm
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* KHU VỰC 2: Bảng Y lệnh (Lab Orders Table) */}
      {selectedOrders.length > 0 && (
        <div className="bg-background-dark/30 rounded-xl border border-neutral-dark/50 overflow-hidden mb-4">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-dark/30 text-foreground/60 text-xs uppercase font-bold tracking-wider">
              <tr>
                <th className="px-4 py-3">Xét nghiệm</th>
                <th className="px-4 py-3 w-1/3">Ghi chú y lệnh</th>
                <th className="px-4 py-3 text-center w-32">Trạng thái</th>
                <th className="px-4 py-3 text-center w-24">Kết quả</th>
                <th className="px-4 py-3 text-center w-12"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-dark/40">
              {selectedOrders.map((order) => {
                const statusConf = STATUS_CONFIG[order.status];
                return (
                  <tr key={order.id} className="hover:bg-neutral-dark/10 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-bold text-foreground/90">{order.testName}</p>
                      <p className="text-xs text-foreground/50 font-medium mt-0.5">
                        {order.price.toLocaleString("vi-VN")} đ
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        placeholder="VD: Chú ý sỏi thận..."
                        value={order.note}
                        onChange={(e) => updateOrderNote(order.id, e.target.value)}
                        disabled={order.status !== "PENDING"}
                        className="w-full bg-secondary-dark border border-neutral-dark/60 rounded-lg px-3 py-1.5 text-sm text-foreground focus:outline-none focus:border-primary-dark transition-colors disabled:opacity-50"
                      />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block px-2.5 py-1 rounded-md text-[10px] font-bold uppercase ${statusConf.bg} ${statusConf.text}`}>
                        {statusConf.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {order.status === "DONE" ? (
                        <button
                          type="button"
                          onClick={() => handleOpenResultModal(order)}
                          className="p-2 rounded-lg transition-all bg-primary-dark/20 text-primary-dark hover:bg-primary-dark/40 shadow-sm"
                          title="Xem kết quả"
                        >
                          <FaEye />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenResultModal(order)}
                          className="p-2 rounded-lg transition-all bg-neutral-dark/40 text-foreground/70 hover:bg-info hover:text-white shadow-sm"
                          title="Nhập kết quả"
                        >
                          <FaUpload />
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {order.status === "PENDING" && (
                        <button
                          type="button"
                          onClick={() => removeOrder(order.id)}
                          className="p-2 text-danger/60 hover:text-danger hover:bg-danger/10 rounded-lg transition-colors"
                          title="Xóa y lệnh"
                        >
                          <FaTrash />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* KHU VỰC 3: Tổng kết */}
      {selectedOrders.length > 0 && (
        <div className="flex justify-end items-center pt-2 border-t border-neutral-dark/40">
          <div className="flex items-center gap-3 bg-secondary-dark px-4 py-2 rounded-xl border border-neutral-dark/50 shadow-sm">
            <FaFileAlt className="text-foreground/40" />
            <span className="text-sm font-bold text-foreground/60">Tạm tính:</span>
            <span className="text-lg font-black text-warning">
              {totalPrice.toLocaleString("vi-VN")} <span className="text-sm font-bold">VNĐ</span>
            </span>
          </div>
        </div>
      )}

      {/* MODAL: Nhập Kết Quả */}
      {editingResultId && editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-secondary-dark border border-neutral-dark rounded-2xl p-6 w-full max-w-lg shadow-2xl relative max-h-[90vh] flex flex-col">
            <button
              onClick={() => setEditingResultId(null)}
              className="absolute top-4 right-4 text-foreground/40 hover:text-foreground transition-colors"
            >
              <FaTimes />
            </button>
            <h4 className="text-lg font-bold text-foreground mb-1 shrink-0">
              Kết quả Xét nghiệm
            </h4>
            <p className="text-sm text-foreground/50 mb-5 pb-3 border-b border-neutral-dark/50 shrink-0">
              {editingOrder.testName}
            </p>

            <div className="space-y-5 overflow-y-auto pr-2 custom-scrollbar flex-1">
              {/* Dynamic Key-Value Inputs */}
              <div>
                <label className="block text-sm font-bold text-foreground/70 mb-2">Các chỉ số chi tiết</label>
                <div className="space-y-2">
                  {resultParams.map((p, index) => (
                    <div key={index} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Tên (VD: whiteBloodCell)"
                        value={p.key}
                        onChange={(e) => {
                          const newP = [...resultParams];
                          newP[index].key = e.target.value;
                          setResultParams(newP);
                        }}
                        className="flex-1 bg-background-dark/50 border border-neutral-dark/60 rounded-xl px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary-dark transition-colors"
                      />
                      <input
                        type="text"
                        placeholder="Giá trị (VD: 14.2 Cao)"
                        value={p.value}
                        onChange={(e) => {
                          const newP = [...resultParams];
                          newP[index].value = e.target.value;
                          setResultParams(newP);
                        }}
                        className="flex-1 bg-background-dark/50 border border-neutral-dark/60 rounded-xl px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary-dark transition-colors"
                      />
                      <button
                        onClick={() => setResultParams(resultParams.filter((_, i) => i !== index))}
                        className="p-2 text-danger/60 hover:text-danger hover:bg-danger/10 rounded-lg transition-colors"
                      >
                        <FaTrash />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => setResultParams([...resultParams, { key: "", value: "" }])}
                  className="text-xs text-primary-dark hover:underline font-bold mt-2 flex items-center gap-1"
                >
                  <FaPlus /> Thêm thông số
                </button>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-bold text-foreground/70 mb-2">Ghi chú & Kết luận chung</label>
                <textarea
                  rows={3}
                  value={resultNotes}
                  onChange={(e) => setResultNotes(e.target.value)}
                  placeholder="Nhập ghi chú hoặc kết luận từ phòng Lab..."
                  className="w-full bg-background-dark/50 border border-neutral-dark/60 rounded-xl p-3 text-sm text-foreground focus:outline-none focus:border-primary-dark transition-colors resize-none"
                />
              </div>

              {/* File Upload */}
              <div>
                <label className="block text-sm font-bold text-foreground/70 mb-2">Đính kèm tệp (Ảnh/PDF)</label>
                <label className="w-full border-2 border-dashed border-neutral-dark/60 rounded-xl p-4 flex flex-col items-center justify-center text-foreground/40 hover:text-foreground/70 hover:border-foreground/30 transition-colors cursor-pointer bg-background-dark/30 relative">
                  <input
                    type="file"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setResultFile(e.target.files[0]);
                      }
                    }}
                  />
                  <FaUpload className="text-xl mb-2" />
                  <span className="text-xs font-medium">
                    {resultFile ? resultFile.name : (editingOrder.resultFileUrl ? "Đã có tệp đính kèm. Chọn tệp khác?" : "Click để chọn tệp đính kèm")}
                  </span>
                </label>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-neutral-dark/50 flex gap-3 shrink-0">
              <button
                onClick={() => setEditingResultId(null)}
                className="flex-1 py-2.5 rounded-xl border border-neutral-dark/60 text-foreground/70 font-bold text-sm hover:bg-neutral-dark/40 transition-colors"
              >
                Hủy
              </button>
              <button
                onClick={handleSaveResult}
                className="flex-1 py-2.5 rounded-xl bg-primary-dark text-white font-bold text-sm hover:brightness-110 shadow-md transition-all"
              >
                {editingOrder.status === "DONE" ? "Cập nhật kết quả" : "Lưu kết quả"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
