import test from "node:test";
import assert from "node:assert/strict";

import {
  criarConversaLocal,
  deveExibirCarregamentoConversa,
  resolverChat,
  type Aluno,
  type Conversa,
} from "./types.ts";

const aluno: Aluno = {
  id: "7",
  nome: "Ana",
  idade: 9,
  neuro: ["TEA"],
  turmaId: "3",
};

const conversa: Conversa = {
  id: "conv-1",
  alunoId: "7",
  titulo: "Atividade de frações",
  data: "03/12/2026",
  mensagens: [],
};

test("conversa ainda não listada resolve pelo alunoId da URL", () => {
  const resolucao = resolverChat([], [aluno], {
    conversaId: "uuid-recem-criado",
    alunoId: "7",
  });

  assert.equal(resolucao.status, "ok");
  if (resolucao.status !== "ok") return;
  assert.equal(resolucao.aluno.id, "7");
  assert.equal(resolucao.conversa, undefined);
  assert.equal(resolucao.precisaCriar, true);
});

test("conversa desconhecida sem alunoId válido continua sem aluno", () => {
  assert.deepEqual(
    resolverChat([], [aluno], { conversaId: "uuid-desconhecido", alunoId: null }),
    { status: "sem-aluno" },
  );

  assert.deepEqual(
    resolverChat([], [aluno], { conversaId: "uuid-desconhecido", alunoId: "999" }),
    { status: "sem-aluno" },
  );
});

test("conversa existente continua resolvendo pelo dono", () => {
  const resolucao = resolverChat([conversa], [aluno], {
    conversaId: "conv-1",
    alunoId: null,
  });

  assert.equal(resolucao.status, "ok");
  if (resolucao.status !== "ok") return;
  assert.equal(resolucao.aluno.id, "7");
  assert.equal(resolucao.conversa?.id, "conv-1");
  assert.equal(resolucao.precisaCriar, false);
});

test("sem parâmetros não resolve aluno", () => {
  assert.deepEqual(
    resolverChat([conversa], [aluno], { conversaId: null, alunoId: null }),
    { status: "sem-aluno" },
  );
});

test("cria conversa local para o UUID devolvido pela IA", () => {
  const criada = criarConversaLocal({
    id: "uuid-recem-criado",
    alunoId: "7",
    titulo: "  Atividade de frações com material concreto  ",
    data: "03/12/2026",
  });

  assert.deepEqual(criada, {
    id: "uuid-recem-criado",
    alunoId: "7",
    titulo: "Atividade de frações com material concreto",
    data: "03/12/2026",
    mensagens: [],
  });
});

test("conversa local sem título usa o rótulo padrão", () => {
  const criada = criarConversaLocal({
    id: "uuid-2",
    alunoId: "7",
    titulo: "   ",
    data: "03/12/2026",
  });

  assert.equal(criada.titulo, "Nova conversa");
});

test("primeira mensagem não troca o chat por tela de carregamento", () => {
  // Regressão: ao enviar a primeira mensagem, a conversa nasce no backend e a
  // URL passa a ter um conversaId que ainda não está na lista. O aluno já está
  // resolvido pelo alunoId, então o chat deve continuar visível.
  const resolucao = resolverChat([], [aluno], {
    conversaId: "uuid-recem-criado",
    alunoId: "7",
  });
  assert.equal(resolucao.status, "ok");

  const carregando = deveExibirCarregamentoConversa({
    conversaId: "uuid-recem-criado",
    conversaNaLista: false,
    statusResolucao: resolucao.status,
    carregandoConversas: true,
  });

  assert.equal(carregando, false);
});

test("deep link só com conversaId espera os dados antes de decidir", () => {
  const carregando = deveExibirCarregamentoConversa({
    conversaId: "conv-que-vai-chegar",
    conversaNaLista: false,
    statusResolucao: "sem-aluno",
    carregandoConversas: true,
  });

  assert.equal(carregando, true);
});

test("conversa já listada nunca mostra tela cheia de carregamento", () => {
  const carregando = deveExibirCarregamentoConversa({
    conversaId: "conv-1",
    conversaNaLista: true,
    statusResolucao: "ok",
    carregandoConversas: true,
  });

  assert.equal(carregando, false);
});

test("sem conversaId o chat não espera conversa", () => {
  for (const carregandoConversas of [true, false]) {
    assert.equal(
      deveExibirCarregamentoConversa({
        conversaId: null,
        conversaNaLista: false,
        statusResolucao: "ok",
        carregandoConversas,
      }),
      false,
    );
  }
});

test("sem aluno resolvido e sem carregamento, a tela sai da rota", () => {
  assert.equal(
    deveExibirCarregamentoConversa({
      conversaId: "conv-inexistente",
      conversaNaLista: false,
      statusResolucao: "sem-aluno",
      carregandoConversas: false,
    }),
    false,
  );
});
