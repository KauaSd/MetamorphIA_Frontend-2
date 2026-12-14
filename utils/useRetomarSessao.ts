import { destinoAposLogin } from "@/utils/apiClient";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  apiDbFetch, getAuthToken, getRefreshToken, renovarTokenJwt,
  resolverRotaInicialPosLogin, setSavedUserProfile, type UserProfile,
} from "./apiClient";

export function useRetomarSessao() {
  const router = useRouter();
  useEffect(() => {
    const controller = new AbortController();
    async function retomar() {
      if (!getAuthToken() && getRefreshToken()) await renovarTokenJwt();
      if (!getAuthToken() || controller.signal.aborted) return;
      const res = await apiDbFetch("/autenticar/me", {
        signal: controller.signal, cache: "no-store",
      });
      if (!res.ok) return;
      const perfil: UserProfile = await res.json();
      if (controller.signal.aborted || !getAuthToken() || !perfil.id_usuario) return;
      setSavedUserProfile(perfil);
      router.replace(destinoAposLogin(resolverRotaInicialPosLogin(perfil)));
    }
    // Uma indisponibilidade temporária mantém a página pública e a sessão salva.
    void retomar().catch(() => {});
    return () => controller.abort();
  }, [router]);
}
