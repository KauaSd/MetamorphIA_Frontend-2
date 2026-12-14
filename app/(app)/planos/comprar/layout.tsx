"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { apiDbFetch, getAuthToken, getRefreshToken, renovarTokenJwt } from "@/utils/apiClient";

export default function CompraPro({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [liberado, setLiberado] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function verificar() {
      if (!getAuthToken() && getRefreshToken()) await renovarTokenJwt();
      if (controller.signal.aborted) return;
      if (getAuthToken()) {
        const res = await apiDbFetch("/autenticar/me", {signal: controller.signal, cache:"no-store"});
        if (res.ok && (await res.json()).id_usuario && !controller.signal.aborted) {
          setLiberado(true);
          return;
        }
      }
      if (!controller.signal.aborted) router.replace("/auth/login?plano=pro");
    }
    void verificar().catch(() => {
      if (!controller.signal.aborted) router.replace("/auth/login?plano=pro");
    });
    return () => controller.abort();
  }, [router]);
  return liberado ? children : null;
}
