"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { getImageUrl } from "@/lib/utils";

export interface PetCardProps {
  id: string;
  name: string;
  species: string;
  breed?: string;
  gender: string;
  weightKg?: number;
  photoUrl?: string;
}

/* ── Helpers ── */
const speciesLabel: Record<string, string> = {
  DOG: "Chó",
  CAT: "Mèo",
  BIRD: "Chim",
  RABBIT: "Thỏ",
  HAMSTER: "Hamster",
  FISH: "Cá",
  REPTILE: "Bò sát",
  OTHER: "Khác",
};

const speciesEmoji: Record<string, string> = {
  DOG: "🐶",
  CAT: "🐱",
  BIRD: "🐦",
  RABBIT: "🐰",
  HAMSTER: "🐹",
  FISH: "🐠",
  REPTILE: "🦎",
  OTHER: "🐾",
};

const genderLabel: Record<string, string> = {
  MALE: "♂ Đực",
  FEMALE: "♀ Cái",
  UNKNOWN: "Chưa rõ",
};

const FALLBACK_IMAGE = "/images/icons/ZOZO-cat.png";

export default function PetCard({
  name,
  species,
  breed,
  gender,
  weightKg,
  photoUrl,
}: PetCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ amount: 0.2 }}
      transition={{ duration: 0.5 }}
      whileHover={{ y: -6 }}
      className="group relative overflow-hidden rounded-2xl bg-white dark:bg-white/5 border border-black/5 dark:border-white/10 shadow-md hover:shadow-xl transition-shadow duration-300"
    >
      {/* ── Image ── */}
      <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-primary-light/10 to-secondary-light/10 dark:from-primary-dark/20 dark:to-secondary-dark/20">
        <Image
          src={getImageUrl(photoUrl) || FALLBACK_IMAGE}
          alt={name}
          unoptimized={true}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover group-hover:scale-110 transition-transform duration-500 ease-out"
          onError={(e) => {
            (e.target as HTMLImageElement).src = FALLBACK_IMAGE;
          }}
        />
        {/* Species badge */}
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/80 dark:bg-black/60 backdrop-blur-sm text-xs font-semibold text-primary-dark dark:text-primary-light shadow-sm">
          {speciesEmoji[species] || "🐾"} {speciesLabel[species] || species}
        </div>
      </div>

      {/* ── Info ── */}
      <div className="p-4 space-y-2">
        <h4 className="text-lg font-bold text-primary-dark dark:text-primary-light truncate">
          {name}
        </h4>

        {breed && (
          <p className="text-sm text-gray-600 dark:text-gray-400 truncate">
            {breed}
          </p>
        )}

        <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
          <span className="px-2 py-0.5 rounded-full bg-primary-light/10 dark:bg-primary-dark/20 text-primary-dark dark:text-primary-light font-medium">
            {genderLabel[gender] || gender}
          </span>
          {weightKg != null && (
            <span className="px-2 py-0.5 rounded-full bg-secondary-light/10 dark:bg-secondary-dark/20 text-secondary-dark dark:text-secondary-light font-medium">
              {weightKg} kg
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
}
