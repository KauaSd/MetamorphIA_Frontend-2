import { AvisoGeracao } from "@/components/app/pei/GeracaoPei";
import { DataProvider } from "@/components/app/state/DataProvider";
import { QueryProvider } from "@/components/app/state/QueryProvider";

export default function Logged({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <QueryProvider>
            <DataProvider>
                {process.env.NEXT_PUBLIC_PREVIA_ROTINA === "1" && <AvisoGeracao />}
                <div className={`relative min-h-screen flex flex-row bg-surface-muted`}>
                    <main className="flex-1 min-w-0 font-(family-name:--font-poppins)">
                        {children}
                    </main>
                </div>
            </DataProvider>
        </QueryProvider>
    )
}
