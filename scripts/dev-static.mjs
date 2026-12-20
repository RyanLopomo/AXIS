// Abre o site em desenvolvimento sem banco (e sem Docker), com o conteúdo do código.
// DATABASE_URL vazia tem prioridade sobre o .env.local e ativa o modo estático do site.
// Painel, compras e recuperação de acesso precisam do banco: use `npm.cmd run dev`.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: "" },
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
