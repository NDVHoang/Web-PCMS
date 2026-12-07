"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { PawPrint, AlertCircle } from "lucide-react";
import api from "@/lib/api";
import PetCard, { PetCardProps } from "@/components/ui/PetCard";

/* ── Skeleton Card ── */
function PetCardSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl overflow-hidden bg-white dark:bg-white/5 border border-black/5 dark:border-white/10 shadow-md">
      {/* Image skeleton */}
      <div className="aspect-square bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-800" />
      {/* Content skeleton */}
      <div className="p-4 space-y-3">
        <div className="h-5 w-3/4 rounded-full bg-gray-200 dark:bg-gray-700" />
        <div className="h-4 w-1/2 rounded-full bg-gray-200 dark:bg-gray-700" />
        <div className="flex gap-2">
          <div className="h-5 w-14 rounded-full bg-gray-200 dark:bg-gray-700" />
          <div className="h-5 w-12 rounded-full bg-gray-200 dark:bg-gray-700" />
        </div>
      </div>
    </div>
  );
}

export default function FeaturedPets() {
  const [pets, setPets] = useState<PetCardProps[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchPets() {
      try {
        const res = await api.get("/pets", { params: { limit: 4, page: 1 } });
        if (cancelled) return;

        const items = res.data?.data?.items ?? [];
        setPets(
          items.map((item: any) => ({
            id: item.id,
            name: item.name,
            species: item.species,
            breed: item.breed,
            gender: item.gender,
            weightKg: item.weightKg,
            photoUrl: item.photoUrl,
          }))
        );
      } catch (err: any) {
        if (cancelled) return;

        // 401 = chưa đăng nhập → không hiển thị lỗi, chỉ để trống
        if (err?.response?.status === 401) {
          setPets([]);
        } else {
          setError("Tạm thời không thể tải danh sách thú cưng.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchPets();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="max-w-6xl mx-auto px-4 py-12">
      <motion.h3
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ amount: 0.3 }}
        transition={{ duration: 0.5 }}
        className="text-2xl md:text-3xl font-bold mb-8 flex items-center gap-3"
      >
        <PawPrint className="size-7 text-primary-dark dark:text-primary-light" />
        Thú cưng nổi bật
      </motion.h3>

      {/* Loading */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <PetCardSkeleton key={i} />
          ))}
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="flex items-center gap-3 rounded-2xl border border-error/30 bg-error/5 dark:bg-error/10 p-6 text-error">
          <AlertCircle className="size-6 flex-shrink-0" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      {/* Empty */}
      {!loading && !error && pets.length === 0 && (
        <div className="text-center py-12 text-gray-500 dark:text-gray-400">
          <PawPrint className="size-12 mx-auto mb-4 opacity-30" />
          <p className="text-lg">Hiện tại chưa có bé thú cưng nào.</p>
        </div>
      )}

      {/* Data */}
      {!loading && !error && pets.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {pets.map((pet) => (
            <PetCard key={pet.id} {...pet} />
          ))}
        </div>
      )}
    </section>
  );
}
