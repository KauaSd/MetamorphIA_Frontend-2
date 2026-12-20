"use client";

import Button from "@/components/common/Button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-surface-muted p-4">
      <section role="alert" className="rounded-[40px] bg-surface-base p-8 text-center text-primary">
        <h1 className="mb-5 text-xl">Não foi possível abrir esta página</h1>
        <Button onClick={retry}>Tentar novamente</Button>
      </section>
    </main>
  );
}
