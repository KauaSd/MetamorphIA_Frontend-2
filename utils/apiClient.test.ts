import test from "node:test";
import assert from "node:assert/strict";

import { deveUsarIaDireta } from "./apiClient.ts";

function comAmbienteIa(
  valores: { NEXT_PUBLIC_IA_API_URL?: string; NEXT_PUBLIC_AI_API_URL?: string },
  executar: () => void,
): void {
  const anteriorIa = process.env.NEXT_PUBLIC_IA_API_URL;
  const anteriorAi = process.env.NEXT_PUBLIC_AI_API_URL;

  delete process.env.NEXT_PUBLIC_IA_API_URL;
  delete process.env.NEXT_PUBLIC_AI_API_URL;
  if (valores.NEXT_PUBLIC_IA_API_URL !== undefined) {
    process.env.NEXT_PUBLIC_IA_API_URL = valores.NEXT_PUBLIC_IA_API_URL;
  }
  if (valores.NEXT_PUBLIC_AI_API_URL !== undefined) {
    process.env.NEXT_PUBLIC_AI_API_URL = valores.NEXT_PUBLIC_AI_API_URL;
  }

  try {
    executar();
  } finally {
    if (anteriorIa === undefined) delete process.env.NEXT_PUBLIC_IA_API_URL;
    else process.env.NEXT_PUBLIC_IA_API_URL = anteriorIa;
    if (anteriorAi === undefined) delete process.env.NEXT_PUBLIC_AI_API_URL;
    else process.env.NEXT_PUBLIC_AI_API_URL = anteriorAi;
  }
}

test("sem URL explícita da IA usa o gateway da API principal", () => {
  comAmbienteIa({}, () => {
    assert.equal(deveUsarIaDireta(), false);
  });
});

test("URL explícita da IA habilita a rota direta", () => {
  comAmbienteIa({ NEXT_PUBLIC_IA_API_URL: "https://ia.exemplo" }, () => {
    assert.equal(deveUsarIaDireta(), true);
  });
});

test("alias NEXT_PUBLIC_AI_API_URL também habilita a rota direta", () => {
  comAmbienteIa({ NEXT_PUBLIC_AI_API_URL: "https://ia.exemplo" }, () => {
    assert.equal(deveUsarIaDireta(), true);
  });
});
