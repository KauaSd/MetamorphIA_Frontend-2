import test from "node:test";
import assert from "node:assert/strict";

import { mensagemErroHttp } from "./erros.ts";

test("usa o detail devolvido pelo backend quando existir", async () => {
  const resp = new Response(JSON.stringify({ detail: "IA temporariamente indisponível." }), {
    status: 503,
    headers: { "Content-Type": "application/json" },
  });

  assert.equal(
    await mensagemErroHttp(resp, "Não foi possível gerar o PEI"),
    "IA temporariamente indisponível.",
  );
});

test("cai no texto padrão com o status quando não há corpo JSON", async () => {
  const resp = new Response("", { status: 500 });

  assert.equal(
    await mensagemErroHttp(resp, "Não foi possível gerar o PEI"),
    "Não foi possível gerar o PEI (HTTP 500).",
  );
});

test("ignora detail vazio e usa o texto padrão", async () => {
  const resp = new Response(JSON.stringify({ detail: "   " }), { status: 502 });

  assert.equal(
    await mensagemErroHttp(resp, "Não foi possível gerar o PEI"),
    "Não foi possível gerar o PEI (HTTP 502).",
  );
});
