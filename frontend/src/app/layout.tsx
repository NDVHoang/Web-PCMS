import type { Metadata } from 'next';
import { Providers } from '@/providers';
import '@/app/globals.css';
import { Toaster } from 'sonner';


export const metadata: Metadata = {
  title: 'PCMS - Pet Management Center System',
  description: 'Hệ thống quản lý Trung tâm Chăm sóc Thú cưng',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body className={` font-normal antialiased bg-background-dark `}>
        <Providers>
          <Toaster richColors position="top-left" />
          {children}
        </Providers>
      </body>
    </html>
  );
}

