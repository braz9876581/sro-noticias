// Confere o noticias.json antes de ele chegar no launcher.
//   node scripts/conferir.mjs              confere e mostra o que aparece no launcher agora
//   node scripts/conferir.mjs --arquivar   também move eventos vencidos há mais de 7 dias para arquivo.json
//   node scripts/conferir.mjs --agora 2026-12-26T21:00   simula outra data
// Sem dependências: roda com o Node puro (local ou na GitHub Action).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const E = require("./eventos.js"); // mesma regra de datas que o launcher usa
const pasta = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const arquivar = args.includes("--arquivar");
const iAgora = args.indexOf("--agora");
const agora = iAgora >= 0 ? E.data(args[iAgora + 1]) : Date.now();

const ETIQUETAS = ["Evento", "Atualização", "Anúncio", "Missões", "Servidor"];
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"];
const erros = [], avisos = [];

let texto, dados;
const caminho = join(pasta, "noticias.json");
try {
  texto = readFileSync(caminho, "utf8");
  dados = JSON.parse(texto);
} catch (e) {
  console.error("ERRO: o noticias.json não é um JSON válido.\n" + e.message);
  console.error("Dica: confira vírgulas no fim das linhas e aspas fechadas.");
  process.exit(1);
}

if (!Array.isArray(dados.noticias)) erros.push('Falta a lista "noticias".');
const ids = new Set();
(dados.noticias || []).forEach((n, i) => {
  const nome = `#${i + 1} "${n.titulo || "sem título"}"`;
  const erro = (m) => erros.push(`${nome}: ${m}`);
  if (!n.titulo) erro('falta "titulo".');
  if (!ETIQUETAS.includes(n.etiqueta)) erro(`etiqueta "${n.etiqueta}" não existe. Use: ${ETIQUETAS.join(", ")}.`);
  if (n.id) { if (ids.has(n.id)) erro(`id "${n.id}" repetido.`); ids.add(n.id); }
  for (const campo of ["data", "publicar", "inicio", "fim"]) {
    if (n[campo] && E.data(n[campo]) === null) erro(`"${campo}" com data inválida: ${n[campo]} (use 2026-12-26 ou 2026-12-26T20:00).`);
  }
  if (n.inicio && n.fim && E.data(n.fim) <= E.data(n.inicio)) erro('"fim" vem antes do "inicio".');
  if (n.anunciar && E.duracao(n.anunciar) === null) erro(`"anunciar" inválido: ${n.anunciar} (use 2d, 12h, 30m).`);
  if (n.repetir) {
    const r = n.repetir;
    if (!Array.isArray(r.dias) || !r.dias.length || r.dias.some((d) => !DIAS.includes(String(d).slice(0, 3).toLowerCase())))
      erro(`"repetir.dias" precisa ser uma lista com: ${DIAS.join(", ")}.`);
    if (!/^\d{1,2}:\d{2}$/.test(r.hora || "")) erro('"repetir.hora" precisa ser como "20:00".');
    if (r.duracao && E.duracao(r.duracao) === null) erro(`"repetir.duracao" inválida: ${r.duracao}.`);
    if (r.ate && E.data(r.ate) === null) erro(`"repetir.ate" com data inválida: ${r.ate}.`);
    if (n.inicio || n.fim) avisos.push(`${nome}: tem "repetir", então "inicio" e "fim" são ignorados.`);
  }
  if (n.destaque && !n.imagem) erro('"destaque" precisa de "imagem" (é a foto do carrossel).');
  if (n.imagem && !/^https?:\/\//.test(n.imagem) && !existsSync(join(pasta, n.imagem))) erro(`imagem não encontrada: ${n.imagem}`);
  if (n.destaque && !n.resumo) avisos.push(`${nome}: destaque sem "resumo" fica com o carrossel vazio embaixo do título.`);
  if (!n.data && !n.inicio && !n.repetir && !n.publicar) avisos.push(`${nome}: sem "data", a lista não mostra o dia.`);
});

avisos.forEach((a) => console.log("aviso: " + a));
if (erros.length) {
  erros.forEach((e) => console.error("ERRO: " + e));
  console.error(`\n${erros.length} erro(s). O launcher pula os itens com problema, mas é melhor corrigir.`);
  process.exit(1);
}

const visiveis = E.filtrar(dados.noticias, agora);
console.log(`\nOK: ${dados.noticias.length} itens no arquivo, ${visiveis.length} aparecem no launcher em ${new Date(agora).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}:`);
visiveis.forEach((n) => console.log(`  - [${n.etiqueta}] ${n.titulo}${n._selo ? "  (" + n._selo + ")" : ""}`));

if (arquivar) {
  const limite = agora - 7 * 864e5;
  const vencidos = dados.noticias.filter((n) => {
    if (n.repetir) return n.repetir.ate && E.data(n.repetir.ate) < limite;
    return n.fim && E.data(n.fim) < limite;
  });
  if (vencidos.length) {
    const caminhoArquivo = join(pasta, "arquivo.json");
    const arquivo = existsSync(caminhoArquivo) ? JSON.parse(readFileSync(caminhoArquivo, "utf8")) : { noticias: [] };
    arquivo.noticias.unshift(...vencidos);
    dados.noticias = dados.noticias.filter((n) => !vencidos.includes(n));
    writeFileSync(caminho, JSON.stringify(dados, null, 2) + "\n");
    writeFileSync(caminhoArquivo, JSON.stringify(arquivo, null, 2) + "\n");
    console.log(`\nArquivados ${vencidos.length}: ${vencidos.map((n) => n.titulo).join("; ")}`);
  } else {
    console.log("\nNada para arquivar.");
  }
}
