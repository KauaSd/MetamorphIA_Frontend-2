"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export default function Janela({ titulo, fechar, children }: {
  titulo: string; fechar: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-label={titulo} onCancel={fechar}
    className="m-auto w-[min(94vw,34rem)] rounded-[38px] bg-surface-base p-6 text-primary shadow-xl backdrop:bg-black/40 sm:p-8">
    <header className="mb-5 flex items-center justify-between">
      <h2 className="text-xl font-bold">{titulo}</h2>
      <button aria-label="Fechar" className="rounded-full p-2 hover:bg-sunken" onClick={fechar}><X size={18}/></button>
    </header>
    {children}
  </dialog>;
}
