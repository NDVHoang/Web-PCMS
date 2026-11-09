import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getImageUrl(url: string | undefined | null): string {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('data:')) return url;
  if (url.startsWith('/uploads')) {
    const baseUrl = process.env.NEXT_PUBLIC_IMAGE_HOST 
      ? process.env.NEXT_PUBLIC_IMAGE_HOST.replace(/\/api$/, '') 
      : 'http://localhost:3001';
    return `${baseUrl}${url}`;
  }
  return url;
}
