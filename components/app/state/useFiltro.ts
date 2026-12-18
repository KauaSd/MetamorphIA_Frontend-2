"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

// O QueryProvider limpa estes dados na troca de sessão.
export function useFiltro(lista: string, campo: string, inicial: string) {
  const cache = useQueryClient();
  const queryKey = ["filtros", lista, campo];
  const { data } = useQuery<string>({
    queryKey, enabled: false, initialData: inicial, gcTime: Infinity,
  });
  return [data, (novo: string) => cache.setQueryData(queryKey, novo)] as const;
}
