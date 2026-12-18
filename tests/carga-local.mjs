// Após npm run build, execute node tests/carga-local.mjs [frio|pronto|aquecido]
import { spawn } from "node:child_process";
import { setTimeout as pausa } from "node:timers/promises";

const modo = process.argv[2] ?? "pronto";
if (!["frio", "pronto", "aquecido"].includes(modo)) throw Error("Modo inválido");
const server = spawn(process.execPath, [
  "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "0",
], { stdio: ["ignore", "pipe", "inherit"], windowsHide: true });

async function medir(origin, lote) {
  const inicio = performance.now();
  const status = {};
  const tempos = [];
  async function visitar(i) {
    const t = performance.now();
    let codigo;
    try {
      const r = await fetch(origin + (i % 2 ? "/" : "/auth/login"), {
        redirect: "error", signal: AbortSignal.timeout(45000),
      });
      codigo = (await r.text()).includes("MetamorphIA") ? r.status : "html_invalido";
    } catch (erro) {
      codigo = erro.cause?.code ?? erro.name;
    }
    status[codigo] = (status[codigo] ?? 0) + 1;
    if (codigo === 200) tempos.push(Math.round(performance.now() - t));
  }
  for (let n = 0; n < 1000; n += lote) {
    await Promise.all(Array.from({length:lote}, (_,i) => visitar(n+i)));
  }
  tempos.sort((a,b) => a-b);
  const ms = p => tempos[Math.ceil(tempos.length*p)-1] ?? null;
  console.log(JSON.stringify({modo, lote, status, p50:ms(.5), p95:ms(.95),
    p99:ms(.99), total_ms:Math.round(performance.now()-inicio)}));
  if (tempos.length !== 1000) process.exitCode = 1;
}

try {
  let origin;
  for await (const data of server.stdout.iterator({destroyOnReturn:false})) {
    origin ||= data.toString().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    if (origin && data.toString().includes("Ready")) break;
  }
  if (!origin) throw Error("Servidor local indisponível");
  server.stdout.resume();
  if (modo === "pronto") await pausa(1200);
  if (modo === "aquecido") await (await fetch(origin)).text();
  await medir(origin,1000);
  await medir(origin,50);
} finally {
  server.kill();
}
