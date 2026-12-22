# Notícias do launcher do SRO

O launcher lê o arquivo `noticias.json` deste repositório toda vez que abre (e a cada 10 minutos enquanto está aberto).
Para publicar, é só editar o `noticias.json` aqui no GitHub e salvar. Em poucos minutos aparece no launcher.

> O conteúdo que já está aqui é de exemplo. Troque pelas notícias e eventos de verdade antes de abrir para os jogadores.

## Um item do noticias.json

```json
{
  "id": "kyuubi-dez-2026",
  "titulo": "A raposa de nove caudas despertou",
  "etiqueta": "Evento",
  "data": "2026-12-20",
  "inicio": "2026-12-20T18:00",
  "fim": "2026-12-28T23:59",
  "anunciar": "2d",
  "destaque": true,
  "imagem": "imagens/kyuubi.jpg",
  "resumo": "Texto curto que aparece no carrossel.",
  "link": ""
}
```

| Campo | Para que serve |
|---|---|
| `titulo` | Obrigatório. |
| `etiqueta` | Obrigatório: `Evento`, `Atualização`, `Anúncio`, `Missões` ou `Servidor` (cada uma tem sua cor). |
| `data` | Dia da notícia, aparece na lista. Nos 3 primeiros dias ganha o selo NOVO. |
| `publicar` | Só aparece a partir desse momento (para deixar notícia agendada). |
| `inicio` / `fim` | Período do evento. Antes do início mostra "Começa em…", durante mostra "Acontecendo", depois do fim some sozinho. |
| `anunciar` | Com `inicio` ou `repetir`: só aparece esse tempo antes de começar (`2d`, `12h`, `30m`). Sem isso, aparece desde já. |
| `repetir` | Evento semanal: `{ "dias": ["sab"], "hora": "20:00", "duracao": "2h", "ate": "2027-03-01" }`. Dias: dom, seg, ter, qua, qui, sex, sab. `ate` é opcional. |
| `destaque` | `true` coloca no carrossel grande (precisa de `imagem`). |
| `imagem` | Caminho de uma imagem da pasta `imagens/` (de preferência 1280x720, .jpg). |
| `resumo` | Texto do carrossel. |
| `fixo` | `true` deixa sempre no topo. |
| `link` | Página da notícia completa (para depois). |

Horários sem fuso valem como horário de Brasília. `2026-12-26` sozinho é meia-noite desse dia.

## O que roda sozinho

- **Rotação dos eventos**: o próprio launcher olha as datas, então eventos começam, terminam e se repetem sem ninguém mexer.
- **Conferência**: a cada mudança, a aba *Actions* roda `scripts/conferir.mjs` e marca em vermelho se tiver vírgula faltando, data errada, etiqueta que não existe ou imagem faltando. Se o arquivo ficar quebrado, o launcher continua mostrando a última cópia boa que tem guardada.
- **Arquivo**: todo dia às 6h, eventos que acabaram há mais de 7 dias saem do `noticias.json` e vão para o `arquivo.json`.

Para testar no PC antes de publicar (precisa do Node.js):

```
node scripts/conferir.mjs
node scripts/conferir.mjs --agora 2026-12-26T21:00
```

O `scripts/eventos.js` é a mesma regra de datas que o launcher usa. Se mudar um, copie para o outro.
