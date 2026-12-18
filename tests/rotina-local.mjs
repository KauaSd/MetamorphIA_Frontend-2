import { spawnSync } from "node:child_process";

for (const args of [
  ["node_modules/next/dist/bin/next", "build"],
  ["--test", "tests/lancamento.mjs"],
]) {
  const resultado = spawnSync(process.execPath, args, {
    env: { ...process.env, NEXT_PUBLIC_PREVIA_ROTINA: "1" },
    stdio: "inherit", windowsHide: true,
  });
  if (resultado.status !== 0) process.exit(resultado.status ?? 1);
}
