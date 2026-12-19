import { pegainicial } from "@/utils/pegariniciais";
import { corDoNome } from "@/utils/cores";

interface ChatTgAlunoProps {
  nome: string;
  neuro: string;
  peiAtivo?: boolean;
}

export default function ChatTgAluno({ nome, neuro, peiAtivo = true }: ChatTgAlunoProps) {
  const corAvatar = corDoNome(nome);

  return (
    <div
      className="
          flex
          items-center
          gap-2
          sm:gap-5
          w-[calc(100vw-144px)] max-md:self-center
          sm:w-80
          max-w-86
          h-12
          sm:h-20
          px-1
          sm:px-4
          bg-surface-base
          rounded-[70px]
      "
    >
      {/* avatar do aluno */}
      <div
        className={`
          flex
          items-center
          justify-center
          w-10
          h-10
          sm:w-17.5
          sm:h-17.5
          shrink-0
          rounded-full
          ${corAvatar}
        `}
      >
        <p className="font-bold text-xl sm:text-3xl text-ink">{pegainicial(nome)}</p>
      </div>

      {/* nome e neurodivergencia */}
      <div className="flex flex-col flex-1 min-w-0 gap-1">
        <p className="font-bold text-sm sm:text-base text-primary truncate">{nome}</p>

        <div className="flex items-center gap-1 sm:gap-5 min-w-0 max-sm:[&_p]:text-xs">
          <p className="font-bold text-sm text-secondary max-sm:truncate sm:shrink-0">{neuro}</p>

          {peiAtivo ? (
            <div className="min-w-0 max-sm:min-w-17 flex-1">
              <div
                className="
                  flex
                  items-center
                  justify-center
                  w-full
                  max-sm:min-w-17 max-w-27
                  h-6
                  rounded-full
                  bg-surface-warning
                "
              >
                <p className="font-bold text-sm text-ink whitespace-nowrap">PEI ativo</p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}