"use client";
import LoadingScreen from "@/components/ui/LoadingScreen";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/stores/authStore";

export default function VerifyEmailPage() {
  const [token, setToken] = useState(false);
  const setUser = useAuthStore((state) => state.setUser);
  const [msg, setMsg] = useState(
    "Vui lòng kiểm tra email của bạn để xác nhận."
  );
  const router = useRouter();

  const verify = async (token: string) => {
    // TODO: Tích hợp API Verify Email khi Backend có endpoint này
    // const res = await api.post("/auth/verify", { token });
    // setUser(res.data.data.user);
    setTimeout(() => {
        setMsg("Xác nhận thành công (Mock)!");
    }, 1000);
  };

  useEffect(() => {
    const hash = window.location.hash.slice(1); // phần sau '#'
    if (!hash) {
      setToken(false);
      return;
    } else {
      setToken(true);
      router.prefetch("/");

      (async () => {
        const data = await verify(hash);
      })().then(() => {
        router.replace("/");
      });
    }

    // Xóa token khỏi URL cho sạch (không reload trang)
    history.replaceState({}, "", "verify-email");
  }, []);
  if (!token) {
    return (
      <div className="flex justify-center items-center flex-col text-center h-screen dark:text-primary-light text-secondary-dark">
        <h1 className="text-5xl">{msg}</h1>
        <div
          className={[
            "w-[400] p-5 mt-4 text-2xl",
            " dark:hover:bg-accent-dark border border-black dark:border-white/70 rounded-xl",
            " hover:bg-primary-light cursor-pointer",
            "transition-all duration-100",
          ].join(" ")}
          onClick={() => router.replace("/")}
        >
          Quay về trang chủ
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-[100vh] flex justify-center items-center">
      <LoadingScreen />{" "}
    </div>
  );
}
