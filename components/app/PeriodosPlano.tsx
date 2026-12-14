export const periodos = {
  assinatura: { titulo: "Assinatura", detalhe: "Renova todo mês", meses: 1, percentual: 100 },
  mensal: { titulo: "1 mês", detalhe: "Pagamento único", meses: 1, percentual: 100 },
  semestre: { titulo: "6 meses", detalhe: "10% de desconto", meses: 6, percentual: 90 },
  anual: { titulo: "1 ano", detalhe: "20% de desconto", meses: 12, percentual: 80 },
} as const;
export type Periodicidade = keyof typeof periodos;

export function precoPlano(periodo: Periodicidade, institucional: boolean, quantidade = 5) {
  const base = institucional ? 19990 + 2900 * Math.max(0, quantidade - 5) : 4490;
  const { percentual, meses } = periodos[periodo];
  return (base * percentual * meses / 10000).toLocaleString("pt-BR", {style:"currency",currency:"BRL"});
}

export default function PeriodosPlano({valor, alterar, institucional = false, quantidade = 5}: {
  valor: Periodicidade; alterar: (id:Periodicidade)=>void; institucional?: boolean; quantidade?: number;
}) {
  return <div className="grid grid-cols-2 gap-2.5">
    {(Object.keys(periodos) as Periodicidade[]).map(id=>{
      const ativo = id === valor;
      return <button type="button" key={id} aria-pressed={ativo} onClick={()=>alterar(id)}
        className={`flex flex-col items-start rounded-[20px] border-2 px-3 py-2.5 text-left text-primary cursor-pointer ${!ativo ? "border-sunken" : institucional ? "border-surface-warning" : "border-surface-accent"}`}>
        <span className="text-xl font-(family-name:--font-text-me-one)">{periodos[id].titulo}</span>
        <span className="text-xs">{precoPlano(id,institucional,quantidade)}{id==="assinatura"?"/mês":""}</span>
        <span className="text-[11px] text-secondary">{periodos[id].detalhe}</span>
      </button>;
    })}
  </div>;
}
