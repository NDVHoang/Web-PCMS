import Image from "next/image";
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-primary-light z-30 dark:bg-primary-dark">
      <div className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex items-center gap-2">
          <Image src="/images/icons/ZOZO-cat.png" alt="PCMS logo" width={50} height={50} className="rounded-full" />
          <Link href="/" className="text-xl font-display">PCMS</Link>
        </div>
        <p className="mt-4 text-sm">Nền tảng đặt lịch dịch vụ chăm sóc thú cưng.</p>
      </div>
    </footer>
  );
}
