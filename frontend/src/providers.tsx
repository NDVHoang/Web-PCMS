'use client';

import { ReactNode, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * ✓ Providers Component
 * Bao quanh toàn bộ app với global providers:
 *   - QueryClientProvider: TanStack React Query (caching, data fetching)
 *   - Toaster: react-hot-toast
 */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Không tự refetch khi focus lại cửa sổ (tránh UX bị giật)
            refetchOnWindowFocus: false,
            // Retry 1 lần nếu request thất bại
            retry: 1,
            // Cache 2 phút
            staleTime: 2 * 60 * 1000,
          },
          mutations: {
            // Không retry mutation tự động
            retry: 0,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#363636',
            color: '#fff',
          },
          success: {
            style: {
              background: '#10b981',
            },
          },
          error: {
            style: {
              background: '#ef4444',
            },
          },
        }}
      />
    </QueryClientProvider>
  );
}
