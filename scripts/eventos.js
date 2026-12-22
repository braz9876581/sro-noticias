// Regras de datas das notícias e eventos do launcher do SRO.
// Funciona no launcher (window.SROEventos) e no Node (require), para os testes.
//
// Campos de data de cada item do noticias.json (todos opcionais):
//   publicar  "2026-12-24T18:00-03:00"  aparece no launcher só a partir daqui
//   inicio    "2026-12-26T20:00-03:00"  começo do evento
//   fim       "2026-12-28T23:59-03:00"  fim do evento (depois disso some do launcher)
//   repetir   { "dias": ["sab"], "hora": "20:00", "duracao": "2h", "ate": "2027-03-01" }
//             evento que volta toda semana; o launcher calcula a próxima vez sozinho
//   anunciar  "3d"   com inicio ou repetir: aparece só X antes de começar (padrão: sempre)
(function (raiz) {
  "use strict";

  var FUSO_MIN = -180; // horário de Brasília (UTC-3, sem horário de verão)
  var DIAS = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6 };
  var NOVA_MS = 3 * 864e5; // "NOVO" nos 3 primeiros dias

  // "2026-12-26" ou "2026-12-26T20:00" (sem fuso) vale como horário de Brasília
  function data(txt) {
    if (!txt) return null;
    var s = String(txt).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += "T00:00";
    if (!/(Z|[+-]\d{2}:?\d{2})$/.test(s)) s += "-03:00";
    var t = Date.parse(s);
    return isNaN(t) ? null : t;
  }

  // "2h", "90m", "3d", "1d12h" -> milissegundos
  function duracao(txt) {
    if (typeof txt === "number") return txt * 6e4;
    var total = 0, achou = false;
    String(txt || "").replace(/(\d+(?:\.\d+)?)\s*([dhm])/g, function (_, n, u) {
      achou = true;
      total += parseFloat(n) * (u === "d" ? 864e5 : u === "h" ? 36e5 : 6e4);
    });
    return achou ? total : null;
  }

  // Próxima vez (ou a vez atual, se estiver acontecendo) de um evento semanal
  function proximaRepeticao(rep, agora) {
    var dur = duracao(rep.duracao) || 36e5;
    var hm = String(rep.hora || "00:00").split(":");
    var minutosDia = parseInt(hm[0], 10) * 60 + parseInt(hm[1] || "0", 10);
    var dias = (rep.dias || []).map(function (d) { return DIAS[String(d).slice(0, 3).toLowerCase()]; })
      .filter(function (d) { return d !== undefined; });
    if (!dias.length) return null;
    var ate = data(rep.ate);
    var comeco = rep.desde ? data(rep.desde) : null;

    // meia-noite de hoje no horário de Brasília
    var local = agora + FUSO_MIN * 6e4;
    var meiaNoite = Math.floor(local / 864e5) * 864e5 - FUSO_MIN * 6e4;
    var diaSemana = new Date(local).getUTCDay();
    for (var k = -1; k <= 7; k++) {
      var dia = (diaSemana + k + 7) % 7;
      if (dias.indexOf(dia) < 0) continue;
      var ini = meiaNoite + k * 864e5 + minutosDia * 6e4;
      var fim = ini + dur;
      if (fim <= agora) continue;
      if (ate !== null && ini > ate) return null;
      if (comeco !== null && ini < comeco) continue;
      return { inicio: ini, fim: fim };
    }
    return null;
  }

  // Devolve o estado do item agora: null = não mostrar
  function estado(item, agora) {
    if (!item || !item.titulo) return null;
    // data escrita errada: esconde o item em vez de mostrar na hora errada
    var campos = ["publicar", "inicio", "fim", "data"];
    for (var i = 0; i < campos.length; i++) if (item[campos[i]] && data(item[campos[i]]) === null) return null;
    var pub = data(item.publicar);
    if (pub !== null && agora < pub) return null;

    var ini = data(item.inicio), fim = data(item.fim);
    if (item.repetir) {
      var r = proximaRepeticao(item.repetir, agora);
      if (!r) return null;
      ini = r.inicio; fim = r.fim;
    }
    if (fim !== null && agora >= fim) return null;

    var anunciar = duracao(item.anunciar);
    if (anunciar !== null && ini !== null && agora < ini - anunciar) return null;

    var publicadoEm = data(item.data) || pub || ini || 0;
    var e = {
      inicio: ini, fim: fim,
      publicadoEm: publicadoEm,
      nova: item.nova === true || (publicadoEm > 0 && agora - publicadoEm >= 0 && agora - publicadoEm < NOVA_MS),
      fase: "noticia"          // noticia | breve | agora
    };
    if (ini !== null && agora < ini) e.fase = "breve";
    else if (ini !== null || fim !== null) e.fase = "agora";
    return e;
  }

  function tempoTexto(ms) {
    var min = Math.max(1, Math.round(ms / 6e4));
    if (min < 60) return min + " min";
    var h = Math.round(min / 60);
    if (h < 48) return h + (h === 1 ? " hora" : " horas");
    var d = Math.round(h / 24);
    return d + " dias";
  }

  // Frase curta para o selo do evento
  function selo(e, agora) {
    if (e.fase === "breve") return "Começa em " + tempoTexto(e.inicio - agora);
    if (e.fase === "agora") return e.fim !== null ? "Acontecendo · termina em " + tempoTexto(e.fim - agora) : "Acontecendo agora";
    return "";
  }

  // Lista pronta para a tela: só o que vale agora, eventos acontecendo primeiro
  function filtrar(itens, agora) {
    var peso = { agora: 0, breve: 1, noticia: 2 };
    return (itens || []).map(function (item) {
      var e = estado(item, agora);
      if (!e) return null;
      var copia = {};
      for (var c in item) if (Object.prototype.hasOwnProperty.call(item, c)) copia[c] = item[c];
      copia._estado = e;
      copia._selo = selo(e, agora);
      return copia;
    }).filter(Boolean).sort(function (a, b) {
      if (!!b.fixo !== !!a.fixo) return b.fixo ? 1 : -1;
      var pa = peso[a._estado.fase], pb = peso[b._estado.fase];
      if (pa !== pb) return pa - pb;
      return b._estado.publicadoEm - a._estado.publicadoEm;
    });
  }

  var api = { data: data, duracao: duracao, proximaRepeticao: proximaRepeticao, estado: estado, filtrar: filtrar, selo: selo };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.SROEventos = api;
})(this);
