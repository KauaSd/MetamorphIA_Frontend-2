"use client"

import { useRetomarSessao } from "@/utils/useRetomarSessao";
import Image from "next/image";
import ButtonLink from "@/components/common/ButtonLink";
import ImgRabisco from "@/public/ImgRabisco.svg";
import ImgHome from "@/public/ImgHome.svg";
import desenho1 from "@/public/desenho.svg";
import desenho2 from "@/public/desenho2.svg";
import desenho3 from "@/public/desenho3.svg";
import fitacolorida from "@/public/FitaColoridahome.svg";
import { ChevronDown } from "lucide-react";
import * as React from "react";
import Planos from "@/components/public/Planos"

export default function Home() {
  useRetomarSessao();
  const [isOpenf1, setIsOpenf1] = React.useState(false);
  const [isOpenf2, setIsOpenf2] = React.useState(false);
  const [isOpenf3, setIsOpenf3] = React.useState(false);

  return (
    // pagina inicial da landing
    <main className="flex flex-1 mt-6 sm:mt-10 font-(family-name:--font-poppins)">
      <div className="flex flex-col w-full px-0 sm:px-8 md:px-12 lg:px-20 gap-30 lg:gap-50">
        <div className="max-sm:relative flex flex-col min-[1162px]:flex-row w-full max-w-7xl min-[1600px]:max-w-[1360px] mx-auto justify-center min-[1162px]:justify-between items-center mt-4 sm:mt-6 lg:mt-8 min-[1600px]:mt-12 gap-8 sm:gap-10 min-[1162px]:gap-8 xl:gap-10">
          <img src={fitacolorida.src} alt="" aria-hidden="true" className="absolute top-[calc(100%+24px)] h-19 w-[145%] max-w-none object-contain pointer-events-none sm:hidden" />
          {/* texto principal */}
          <div className="w-full min-[1162px]:w-[48%] max-w-lg min-[1600px]:max-w-2xl flex flex-col items-center gap-6 sm:gap-7 min-[1600px]:gap-9">
            <h1 className="text-[clamp(24px,7.4vw,30px)] sm:text-4xl min-[1600px]:text-5xl text-center leading-snug sm:leading-normal text-primary">
              Cada criança aprende
              <br />
              <span className="relative inline-block">
                <b className="relative z-10">do seu jeito.</b>
              </span>
              <br />
              <span className="relative inline-block">
                <span className=" relative z-10">A gente adapta!</span>
                <Image
                  src={ImgRabisco}
                  alt=""
                  aria-hidden="true"
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] max-w-none pointer-events-none select-none z-0"
                />
              </span>
            </h1>

            <p className="text-secondary text-sm min-[1600px]:text-base text-center max-w-md min-[1600px]:max-w-xl leading-relaxed">
              Nossa IA transforma qualquer atividade pedagógica em uma versão
              feita sob medida para crianças neurodivergentes — em segundos, sem
              precisar de formação especializada.
            </p>
            
            {/* botoes de adaptacao e como funciona */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-5 min-[1600px]:gap-6 w-full sm:w-auto">
              <ButtonLink
                href="../auth/cadastro"
                className="max-sm:min-h-11 py-1 px-5 min-[1600px]:py-1.5 min-[1600px]:px-6 font-(family-name:--font-text-me-one) text-base min-[1600px]:text-lg w-full sm:w-auto whitespace-nowrap"
              >
                Adaptar uma atividade
              </ButtonLink>

              <ButtonLink
                onClick={() =>
                  document
                    .getElementById("ComoFunciona")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
                className="max-sm:min-h-11 py-1 px-5 min-[1600px]:py-1.5 min-[1600px]:px-6 text-primary hover:text-ink bg-surface-base/10 border border-surface-accent hover:bg-surface-accent font-(family-name:--font-text-me-one) text-base min-[1600px]:text-lg w-full sm:w-auto whitespace-nowrap"
              >
                Como funciona?
              </ButtonLink>
            </div>
          </div>

          <div className="hidden min-[1162px]:flex w-full min-[1162px]:w-[52%] justify-center min-[1162px]:justify-end">
            <Image
              src={ImgHome}
              alt="Professora em sala de aula com alunos"
              priority
              className="w-full max-w-[480px] xl:max-w-[540px] min-[1600px]:max-w-[640px] h-auto object-contain select-none"
            />
          </div>
        </div>

        {/* secao como funciona */}
        <section id = "ComoFunciona">
        <div className="flex flex-col items-start">
          <div className="relative inline-block">
            <p className="relative text-2xl z-10">Como Funciona</p>

            <Image
              src={ImgRabisco}
              alt=""
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] max-w-none pointer-events-none select-none z-0"
            />
          </div>

          {/* passo 1 */}
          <div className="flex flex-col lg:flex-row w-full justify-between mt-2 items-center gap-8 lg:gap-0">
            <img
              src={desenho1.src}
              className="w-[220px] sm:w-[280px] md:w-[340px] lg:w-[400px] h-auto"
              alt=""
            />

            <div className="flex flex-col self-center gap-8 lg:gap-10 w-full lg:w-auto">
              <div className="flex gap-4 sm:gap-8 items-center">
                <div className="flex items-center justify-center w-10 h-10 shrink-0 bg-surface-danger/50 rounded-full font-(family-name:--font-text-me-one) text-3xl select-none">
                  1
                </div>

                <h1 className="text-2xl sm:text-3xl font-(family-name:--font-text-me-one)">
                  Crie sua conta
                </h1>
              </div>

              <p className="text-sm max-w-160 ml-2 text-secondary text-justify">
                O cadastro é rápido e gratuito. Com ele, você terá um espaço só
                seu para organizar suas turmas e acompanhar o progresso de cada
                aluno com autonomia.
              </p>
            </div>
          </div>

          {/* passo 2 */}
          <div className="flex flex-col lg:flex-row w-full justify-between items-center gap-8 lg:gap-0">
            <div className="flex flex-col self-center gap-8 lg:gap-10 w-full lg:w-auto order-2 lg:order-1">
              <div className="flex gap-4 sm:gap-8 items-center">
                <div className="flex items-center justify-center w-10 h-10 shrink-0 bg-surface-warning/50 rounded-full font-(family-name:--font-text-me-one) text-3xl select-none">
                  2
                </div>

                <h1 className="text-2xl sm:text-3xl font-(family-name:--font-text-me-one)">
                  Crie suas turmas e adicione seus alunos
                </h1>
              </div>

              <p className="text-sm max-w-160 ml-2 text-secondary text-justify">
                Organize suas turmas da forma que preferir e cadastre cada aluno
                individualmente. No perfil de cada um, você pode registrar
                informações importantes como a neurodiivergência presente,
                características e necessidades específicas — tudo em um único
                lugar, acessível sempre que precisar.
              </p>
            </div>

            <img
              src={desenho2.src}
              className="w-[220px] sm:w-[280px] md:w-[340px] lg:w-[400px] h-auto order-1 lg:order-2"
              alt=""
            />
          </div>

          {/* passo 3 */}
          <div className="flex flex-col lg:flex-row w-full justify-between items-center gap-8 lg:gap-0">
            <img
              src={desenho3.src}
              className="w-[220px] sm:w-[280px] md:w-[340px] lg:w-[400px] h-auto"
              alt=""
            />

            <div className="flex flex-col self-center gap-8 lg:gap-10 w-full lg:w-auto">
              <div className="flex gap-4 sm:gap-8 items-center">
                <div className="flex items-center justify-center w-10 h-10 shrink-0 bg-surface-success/50 rounded-full font-(family-name:--font-text-me-one) text-3xl">
                  3
                </div>

                <h1 className="text-2xl sm:text-3xl font-(family-name:--font-text-me-one)">
                  Crie e adapte atividades
                </h1>
              </div>

              <p className="text-sm max-w-160 ml-2 text-secondary text-justify">
                Com o perfil do aluno em mãos, nosso Agente de Inteligência
                Artificial sugere e adapta atividades pedagógicas de acordo com
                as especificidades de cada neurodivergência. Chega de
                retrabalho: você recebe orientações práticas, prontas para
                aplicar em sala de aula.
              </p>
            </div>
          </div>
          <ButtonLink
            href="../auth/cadastro"
            className="self-center mt-5 w-auto py-1 text-xl font-(family-name:--font-text-me-one)"
          >
            Adaptar uma Atividade
          </ButtonLink>
        </div>
        </section>

        {/* secao de planos e faq */}
        <section id = "FAQ">
        <div className="relative flex flex-col mt-10 text-2xl gap-6">
          <img
            src={fitacolorida.src}
            alt=""
            aria-hidden="true"
            className="absolute left-0 md:-top-30 sm:-top-10 -z-10 w-[20000px] scale-143 pointer-events-none select-none rotate-180"
          />
          <div className="flex flex-col mt-15 mb-30">
                   <div className="flex flex-col items-start">
          <div className="relative inline-block min-w-[191px]">
            <p className="relative text-2xl z-10">Planos</p>

            <Image
              src={ImgRabisco}
              alt=""
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] max-w-none pointer-events-none select-none z-0"
            />
          </div>
          </div>
          <div className="mt-15 flex w-full max-w-[1200px] flex-col items-center gap-6 self-center lg:grid lg:grid-cols-3 lg:items-stretch lg:gap-8">
            <Planos tipo="basico" className="min-h-0 md:w-full" />
            <Planos tipo="pro" hrefCompra="/auth/login?plano=pro" className="min-h-0 md:w-full" />
            <Planos tipo="institucional" className="min-h-0 md:w-full" />
          </div>
          </div>
          {/* titulo do faq */}
          <h1>FAQ</h1>

          {/* perguntas que abrem e fecham */}
          <div className="flex flex-col gap-2">
            <div
              className="flex w-full py-2 sm:py-0.5 bg-surface-secondary rounded-[70px] px-5 sm:px-10 cursor-pointer select-none justify-between items-center gap-4"
              onClick={() => setIsOpenf1((prev) => !prev)}
            >
              <p className="font-(family-name:--font-text-me-one) text-inverse text-base sm:text-xl">
                Quem pode usar a plataforma?
              </p>

              <ChevronDown
                className={`w-7 h-7 sm:w-9 sm:h-9 shrink-0 transition-transform duration-200 text-inverse ${
                  isOpenf1 ? "rotate-180" : "rotate-0"
                }`}
              />
            </div>

            <div
              className={`grid transition-all overflow-hidden duration-200 ease-in-out bg-sunken rounded-[25px] ${
                isOpenf1
                  ? "grid-rows-[1fr] opacity-100 px-5 py-4 sm:px-8"
                  : "grid-rows-[0fr] opacity-0 px-5 py-0 sm:px-8"
              }`}
            >
              <p className="text-sm text-secondary overflow-hidden text-justify">
                Desenvolvida para <span className="font-bold">professores do Ensino Fundamental I</span>
                , a plataforma oferece o suporte necessário para acolher e lecionar 
                para alunos neurodivergentes, garantindo um ensino adaptado às suas 
                especificidades. 
              </p>
            </div>

            <div
              className="flex w-full py-2 sm:py-0.5 bg-surface-secondary rounded-[70px] px-5 sm:px-10 cursor-pointer select-none justify-between items-center gap-4"
              onClick={() => setIsOpenf2((prev) => !prev)}
            >
              <p className="font-(family-name:--font-text-me-one) text-inverse text-base sm:text-xl">
                Funciona para qualquer diagnóstico?
              </p>

              <ChevronDown
                className={`w-7 h-7 sm:w-9 sm:h-9 shrink-0 transition-transform duration-200 text-inverse ${
                  isOpenf2 ? "rotate-180" : "rotate-0"
                }`}
              />
            </div>

            <div
              className={`grid transition-all overflow-hidden duration-200 ease-in-out bg-sunken rounded-[25px] ${
                isOpenf2
                  ? "grid-rows-[1fr] opacity-100 px-5 py-4 sm:px-8"
                  : "grid-rows-[0fr] opacity-0 px-5 py-0 sm:px-8"
              }`}
            >
              <p className="text-sm text-secondary overflow-hidden text-justify">
                Nossa plataforma fundamenta-se em estudos de educação inclusiva, 
                como os <span className="font-bold">referenciais do VB-MAPP e do Desenho Universal de Aprendizagem (DUA)</span> para 
                oferecer um melhor suporte para <span className="font-bold">estudantes com condições do neurodesenvolvimento</span>
                , com foco em <span className="font-bold">Transtorno do Espectro Autista (TEA), 
                TDAH, Dislexia e Altas Habilidades/Superdotação</span>.
              </p>
            </div>

            <div
              className="flex w-full py-2 sm:py-0.5 bg-surface-secondary rounded-[70px] px-5 sm:px-10 cursor-pointer select-none justify-between items-center gap-4"
              onClick={() => setIsOpenf3((prev) => !prev)}
            >
              <p className="font-(family-name:--font-text-me-one) text-inverse text-base sm:text-xl">
                O uso é gratuito?
              </p>

              <ChevronDown
                className={`w-7 h-7 sm:w-9 sm:h-9 shrink-0 transition-transform duration-200 text-inverse ${
                  isOpenf3 ? "rotate-180" : "rotate-0"
                }`}
              />
            </div>

            <div
              className={`grid transition-all overflow-hidden duration-200 ease-in-out bg-sunken rounded-[25px] ${
                isOpenf3
                  ? "grid-rows-[1fr] opacity-100 px-5 py-4 sm:px-8"
                  : "grid-rows-[0fr] opacity-0 px-5 py-0 sm:px-8"
              }`}
            >
              <p className="text-sm text-secondary overflow-hidden text-justify">
                <span className="font-bold">Sim! O acesso inicial é gratuito!</span> É
                só criar sua conta para adaptar  e personalizar atividades escolares, 
                configurar o perfil individual do aluno e explorar todos os formatos.
                A MetamorphIA também oferece planos avançados com <span className="font-bold">
                adaptações ilimitadas e relatórios de engajamento e evolução</span>. 
                Para escolas, redes de ensino e coordenação pedagógica, temos 
                um plano institucional totalmente personalizado.
              </p>
            </div>
          </div>
        </div>
        </section>
      </div>
    </main>
  );
}
