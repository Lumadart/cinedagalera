import { h, montar, icone } from '../../dom.js';
import { estado, carregarCatalogo } from '../../estado.js';
import { chamar } from '../../api.js';
import { avisar, capa } from '../../ui.js';
import { carregarEventos, limparEventos, colagem, TIPOS_EVENTO, FASES } from '../../eventos.js';
import { dataLonga, paraLocal, paraIso } from '../../datas.js';
import { seletorTitulos } from '../../seletor.js';
import { ajustarImagem } from '../../imagem.js';
import { dropdown } from '../../dropdown.js';
import { editorProgramacao } from './programacao.js';

/** Quantos dias há entre duas datas (arredondado, mínimo 1); `padrao` se não houver datas. */
function duracaoDias(de, ate, padrao) {
  if (!de || !ate) return padrao;
  return Math.max(1, Math.round((new Date(ate) - new Date(de)) / 86400000));
}

// Qual formulário está aberto na aba: 'evento' | 'discord'
let gaveta = null;
let editando = null;

/** Aba Eventos: abre sempre com os formulários fechados. */
export function abaEventos(ctx) {
  gaveta = null; editando = null;
  return desenharEventos(ctx);
}

async function desenharEventos({ painel, ativa }) {
  montar(painel, h('p', { class: 'suave' }, 'Carregando…'));
  let d;
  try { await carregarCatalogo(); d = await carregarEventos({ forcar: true }); } catch (e) { if (ativa()) montar(painel, h('p', { class: 'erro' }, e.message)); return; }
  if (!ativa()) return;
  const refazer = (fechar = true) => { if (fechar) { gaveta = null; editando = null; } limparEventos(); desenharEventos({ painel, ativa }); };
  const nomeDe = (id) => { const t = estado.catalogo.titulos.find((x) => x.id === id); return t ? t.nome : '(removido)'; };
  const abrir = (g, e = null) => { gaveta = g; editando = e; desenharEventos({ painel, ativa }); };

  // --- evento (criar / editar) ---
  function formEvento(e) {
    let modo = e ? (e.modo || 'programado') : 'votacao';
    const progIds = new Set(e && e.programacao ? e.programacao.dias.flatMap((x) => x.itens.map((i) => i.t)) : []);
    const sel = seletorTitulos(e ? e.titulos.filter((id) => !progIds.has(id)) : [], 40);
    const dataPadrao = () => (campo.inicio.value ? campo.inicio.value.slice(0, 10) : '');
    const prog = editorProgramacao(e ? e.programacao : null, { aoMudar: () => atualizarVisivel(), dataPadrao });
    let imagem; // undefined = não mexer · texto = nova imagem · null = remover
    const previa = h('div', { class: 'campo-imagem-previa' });
    const pintarPrevia = () => {
      const url = imagem === null ? '' : (imagem || (e ? e.imagem_url : ''));
      montar(previa, url ? h('img', { src: url, alt: 'Imagem do evento', referrerpolicy: 'no-referrer' }) : h('span', { class: 'suave pequeno' }, 'Sem imagem — o evento usa a capa do primeiro filme.'));
    };
    const arquivo = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', class: 'sr-only', id: 'ev-imagem', onchange: async (ev) => {
      const f = ev.target.files[0]; ev.target.value = '';
      if (!f) return;
      try {
        const r = await ajustarImagem(f, 1200, 675, { titulo: 'Ajustar imagem do evento' });
        if (r) { imagem = r; pintarPrevia(); }
      } catch (err) { avisar(err.message, 'erro'); }
    } });
    pintarPrevia();
    const local = (iso) => (iso ? paraLocal(iso) : '');
    const campo = {
      nome: h('input', { type: 'text', maxlength: 80, value: e ? e.nome : '', required: true }),
      tipo: dropdown({ rotulo: 'Tipo do evento', opcoes: Object.entries(TIPOS_EVENTO) }),
      tema: h('input', { type: 'text', maxlength: 60, value: e ? e.tema : '', placeholder: 'Ex.: Halloween, Natal…' }),
      selo: h('input', { type: 'text', maxlength: 60, value: e ? e.selo_nome || '' : '', placeholder: 'Ex.: Sobrevivente da Noite do Terror' }),
      inicio: h('input', { type: 'datetime-local', value: local(e && e.inicio) }),
      fim: h('input', { type: 'datetime-local', value: local(e && e.fim) }),
      local: h('input', { type: 'text', maxlength: 80, value: e ? e.local : '', placeholder: 'Ex.: Discord, casa da Ana…' }),
      descricao: h('textarea', { rows: 3, maxlength: 600 }, e ? e.descricao : ''),
      avisar: h('input', { type: 'checkbox', checked: !e }),
      vagas: h('input', { type: 'number', min: 1, max: 40, step: 1, value: e && e.vagas ? e.vagas : 10 }),
      sug_ini: h('input', { type: 'datetime-local', value: local(e && e.sug_ini) }),
      fimV: h('input', { type: 'datetime-local', value: local(e && e.fim) }),
      sug_dias: h('input', { type: 'number', min: 1, max: 60, step: 1, value: duracaoDias(e && e.sug_ini, e && e.sug_fim, 3) }),
      vot_dias: h('input', { type: 'number', min: 1, max: 60, step: 1, value: duracaoDias(e && e.sug_fim, e && e.vot_fim, 3) }),
      exibCustom: h('input', { type: 'checkbox', checked: !!(e && e.modo === 'votacao' && e.vot_fim && e.inicio && new Date(e.inicio) - new Date(e.vot_fim) > 60000) }),
      exib: h('input', { type: 'datetime-local', value: local(e && e.inicio) }),
      sugestoes_max: h('input', { type: 'number', min: 0, max: 10, step: 1, value: e ? e.sugestoes_cfg || 0 : 0 }),
      votos_max: h('input', { type: 'number', min: 0, max: 20, step: 1, value: e ? e.votos_max : 0 })
    };
    if (e) campo.tipo.value = e.tipo;
    const cotasInfo = h('p', { class: 'suave pequeno' });
    const resumoFases = h('div', { class: 'ev-resumo-fases', 'aria-live': 'polite' });
    /** Datas de cada fase, a partir de quando o evento abre e de quantos dias cada fase dura. */
    const calcularFases = () => {
      const abre = campo.sug_ini.value ? new Date(campo.sug_ini.value).getTime() : 0;
      const dia = 86400000;
      const sd = Math.max(1, Math.floor(Number(campo.sug_dias.value) || 0)), vd = Math.max(1, Math.floor(Number(campo.vot_dias.value) || 0));
      const sugFim = abre + sd * dia, votFim = sugFim + vd * dia;
      const exib = campo.exibCustom.checked ? (campo.exib.value ? new Date(campo.exib.value).getTime() : 0) : votFim;
      const fim = campo.fimV.value ? new Date(campo.fimV.value).getTime() : 0;
      return { abre, sugFim, votFim, exib, fim };
    };
    const curto = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    function pintarResumo() {
      campo.exib.parentElement.hidden = !campo.exibCustom.checked;
      const f = calcularFases();
      if (!f.abre) { montar(resumoFases, h('p', { class: 'suave pequeno' }, 'Escolha quando o evento abre e quando termina para ver as fases.')); return; }
      const problemas = [];
      if (f.fim && f.votFim > f.fim) problemas.push('As sugestões e a votação passam do fim do evento. Diminua os dias ou estenda o término.');
      if (f.exib && f.exib < f.votFim) problemas.push('A exibição só pode começar depois que a votação terminar.');
      if (f.fim && f.exib && f.exib > f.fim) problemas.push('A exibição não pode começar depois do fim do evento.');
      montar(resumoFases,
        h('ol', { class: 'ev-resumo-lista' },
          h('li', null, h('b', null, 'Sugestões'), ` ${curto(f.abre)} → ${curto(f.sugFim)}`),
          h('li', null, h('b', null, 'Votação'), ` ${curto(f.sugFim)} → ${curto(f.votFim)}`),
          h('li', null, h('b', null, 'Exibição'), f.exib ? ` a partir de ${curto(f.exib)}` : ' (escolha a data)', f.fim ? ` até ${curto(f.fim)}` : '')),
        problemas.map((p) => h('p', { class: 'erro pequeno' }, p)));
    }
    ['sug_ini', 'fimV', 'sug_dias', 'vot_dias', 'exib'].forEach((k) => campo[k].addEventListener('input', pintarResumo));
    campo.exibCustom.addEventListener('change', pintarResumo);
    const blocoVotacao = h('fieldset', { class: 'painel-discreto' },
      h('legend', null, 'Sugestões e votação'),
      h('div', { class: 'duas-colunas' },
        h('label', null, 'Quantos títulos vão passar no evento', campo.vagas),
        h('span')),
      h('div', { class: 'duas-colunas' }, h('label', null, 'O evento abre em (as sugestões começam)', campo.sug_ini), h('label', null, 'O evento termina em', campo.fimV)),
      h('div', { class: 'duas-colunas' }, h('label', null, 'Sugestões duram (dias)', campo.sug_dias), h('label', null, 'Votação dura (dias), logo depois das sugestões', campo.vot_dias)),
      h('label', { class: 'check' }, campo.exibCustom, ' Escolher quando a exibição começa (se não, ela fica pronta assim que a votação acabar)'),
      h('label', { class: 'exib-data', hidden: !campo.exibCustom.checked }, 'A exibição começa em', campo.exib),
      resumoFases,
      h('div', { class: 'duas-colunas' },
        h('label', null, 'Sugestões por pessoa (0 = automático)', campo.sugestoes_max),
        h('label', null, 'Votos por pessoa (0 = automático)', campo.votos_max)),
      cotasInfo);
    const blocoInicio = h('div', { class: 'duas-colunas' }, h('label', { class: 'rotulo-inicio' }, 'Início do evento', campo.inicio), h('label', null, 'Término (opcional)', campo.fim));
    const blocoProg = h('div', null,
      h('span', { class: 'rotulo' }, 'Programação por dia'),
      h('p', { class: 'suave pequeno' }, 'Escolha os dias, o horário de início e os títulos de cada um, com o intervalo entre eles. Em séries, informe quais episódios serão vistos.'),
      prog.el);
    const blocoExtras = h('div', null, h('span', { class: 'rotulo' }, 'Outros títulos já confirmados (sem dia/horário definido)'), sel.el);
    const botoesModo = h('div', { class: 'ev-modos', role: 'group', 'aria-label': 'Como será o evento' });
    const opcoesModo = [
      ['votacao', 'Com sugestões e votação', 'Primeiro todos confirmam presença, depois sugerem e votam nos títulos. Os prazos andam sozinhos e avisam no Discord.'],
      ['programado', 'Programação já definida', 'Você escolhe os títulos de cada dia e o intervalo entre eles. Sem sugestões nem votos.']
    ];
    function pintarModos() {
      montar(botoesModo, opcoesModo.map(([id, titulo, texto]) => h('button', { type: 'button', class: 'ev-modo' + (modo === id ? ' ligada' : ''), 'aria-pressed': String(modo === id),
        onclick: () => { modo = id; pintarModos(); atualizarVisivel(); } }, h('strong', null, titulo), h('small', null, texto))));
    }
    function atualizarVisivel() {
      const v = modo === 'votacao';
      blocoVotacao.hidden = !v;
      blocoProg.hidden = v;
      // início: no modo programado, quando já há dias montados, ele vem do primeiro horário
      const deProg = !v && prog.temItens();
      blocoInicio.hidden = v || deProg;
      if (v) pintarResumo();
      if (v) {
        const vagas = Number(campo.vagas.value) || 0, n = e && e.cotas ? e.cotas : null;
        cotasInfo.textContent = n
          ? `Hoje: ${n.participantes} ${n.usa_confirmados ? 'confirmados' : 'membros (ninguém confirmou ainda)'} → ${n.sugestoes_por_pessoa} ${n.sugestoes_por_pessoa === 1 ? 'sugestão' : 'sugestões'} e ${n.votos_por_pessoa} ${n.votos_por_pessoa === 1 ? 'voto' : 'votos'} por pessoa. O cálculo é refeito quando as sugestões abrem, com base em quem confirmou.`
          : `No automático, as sugestões e votos por pessoa são calculados quando as sugestões abrem, a partir de quantos confirmaram e de ${vagas || '…'} vagas.`;
      }
    }
    campo.vagas.addEventListener('input', atualizarVisivel);
    pintarModos(); atualizarVisivel();

    const msg = h('p', { class: 'erro', role: 'alert' });
    const form = h('form', { class: 'painel-discreto form-evento', onsubmit: async (ev) => {
      ev.preventDefault(); msg.textContent = '';
      const botao = form.querySelector('button[type=submit]'); botao.disabled = true;
      const corpo = {
        id: e ? e.id : undefined, nome: campo.nome.value, tipo: campo.tipo.value, tema: campo.tema.value, selo_nome: campo.selo.value, modo,
        local: campo.local.value, descricao: campo.descricao.value, titulos: sel.valor(), avisar: campo.avisar.checked
      };
      if (modo === 'votacao') {
        const f = calcularFases(), iso = (t) => (t ? new Date(t).toISOString() : '');
        Object.assign(corpo, { inicio: iso(f.exib), fim: iso(f.fim), vagas: Number(campo.vagas.value) || 0,
          sug_ini: iso(f.abre), sug_fim: iso(f.sugFim), vot_fim: iso(f.votFim),
          sugestoes_max: Number(campo.sugestoes_max.value) || 0, votos_max: Number(campo.votos_max.value) || 0, programacao: { dias: [] } });
      } else {
        const p = prog.valor();
        Object.assign(corpo, { programacao: p, fim: p.dias.length ? '' : paraIso(campo.fim.value) });
        if (!p.dias.length) corpo.inicio = paraIso(campo.inicio.value);
      }
      if (imagem) corpo.imagem = imagem; else if (imagem === null) corpo.remover_imagem = true;
      try {
        const r = await chamar('admin_evento_salvar', corpo);
        avisar((e ? 'Evento atualizado.' : 'Evento criado.') + (r.discord ? ' Aviso enviado ao Discord.' : '')); refazer();
      } catch (err) { msg.textContent = err.message; botao.disabled = false; }
    } },
      h('h2', null, e ? 'Editar evento' : 'Novo evento'),
      h('label', null, 'Nome', campo.nome),
      h('div', { class: 'duas-colunas' }, h('label', null, 'Tipo', campo.tipo), h('label', null, 'Tema (opcional)', campo.tema)),
      h('label', null, 'Conquista do evento (opcional)', campo.selo, h('small', { class: 'suave' }, 'Dá nome a uma conquista só deste evento. Ganha quem confirmar presença e marcar como Visto, no dia, mais da metade dos títulos.')),
      h('div', null, h('span', { class: 'rotulo' }, 'Como será o evento?'), botoesModo),
      blocoInicio,
      blocoVotacao,
      h('label', null, 'Local (opcional)', campo.local),
      h('label', null, 'Descrição (opcional)', campo.descricao),
      h('div', { class: 'campo-imagem' },
        h('span', { class: 'rotulo' }, 'Imagem do evento (opcional, 1200 × 675)'), previa,
        h('div', { class: 'acoes' },
          h('label', { class: 'btn-sec', for: 'ev-imagem' }, icone('editar', 16), 'Escolher imagem'),
          h('button', { type: 'button', class: 'btn-sec', onclick: () => { imagem = null; pintarPrevia(); } }, 'Remover'), arquivo)),
      e && e.sugestoes.length ? h('div', null, h('span', { class: 'rotulo' }, `Sugestões da comunidade (${e.sugestoes.length})`),
        h('div', { class: 'ev-titulos' }, e.sugestoes.map((x) => {
          const t = estado.catalogo.titulos.find((y) => y.id === x.titulo_id), m = estado.catalogo.membros.find((y) => y.id === x.membro_id);
          return h('span', { class: 'chip-titulo' }, (t ? t.nome : '?') + ' · ' + (m ? m.nome.split(' ')[0] : '?'),
            h('button', { type: 'button', 'aria-label': 'Remover sugestão', onclick: async (ev) => {
              try { await chamar('admin_sugestao_remover', { evento_id: e.id, membro_id: x.membro_id, titulo_id: x.titulo_id }); ev.target.closest('.chip-titulo').remove(); limparEventos(); }
              catch (err) { avisar(err.message, 'erro'); } } }, '×'));
        }))) : null,
      blocoProg,
      blocoExtras,
      h('label', { class: 'check' }, campo.avisar, ' Avisar no Discord'),
      msg,
      h('div', { class: 'acoes' }, h('button', { type: 'submit', class: 'btn-primario' }, e ? 'Salvar' : 'Criar evento'),
        h('button', { type: 'button', class: 'btn-sec', onclick: () => refazer() }, 'Cancelar')));
    return form;
  }

  // --- Discord + link do site ---
  function formDiscord() {
    const url = h('input', { type: 'url', placeholder: 'https://discord.com/api/webhooks/…', autocomplete: 'off', 'aria-label': 'Link do webhook do Discord' });
    const site = h('input', { type: 'url', placeholder: 'https://seu-usuario.github.io/seu-site/', autocomplete: 'off', value: d.site_url || location.href.replace(/#.*$/, ''), 'aria-label': 'Endereço do site' });
    const msgD = h('p', { class: 'erro', role: 'alert' });
    return h('section', { class: 'painel-discreto form-evento' },
      h('h2', null, 'Discord e link do site'),
      h('p', { class: 'suave' }, d.discord_configurado ? '✓ Discord conectado. Eventos e votações são avisados no canal.' : 'Discord ainda não conectado. No canal: Configurações → Integrações → Webhooks → Novo webhook → Copiar URL.'),
      h('label', null, d.discord_configurado ? 'Trocar o link do webhook' : 'Link do webhook', url),
      h('div', { class: 'acoes' },
        h('button', { type: 'button', class: 'btn-primario', onclick: async () => {
          msgD.textContent = '';
          try { await chamar('admin_discord_configurar', { url: url.value.trim() }); avisar('Discord conectado.'); refazer(false); } catch (err) { msgD.textContent = err.message; } } }, 'Salvar webhook'),
        d.discord_configurado ? h('button', { type: 'button', class: 'btn-sec', onclick: async () => {
          try { await chamar('admin_discord_testar'); avisar('Mensagem de teste enviada.'); } catch (err) { msgD.textContent = err.message; } } }, 'Enviar teste') : null,
        d.discord_configurado ? h('button', { type: 'button', class: 'btn-sec perigo', onclick: async () => {
          try { await chamar('admin_discord_configurar', { url: '' }); avisar('Discord desconectado.'); refazer(false); } catch (err) { avisar(err.message, 'erro'); } } }, 'Desconectar') : null),
      h('label', null, 'Endereço do site (vai como link nos avisos do Discord e no e-mail do PIN)', site),
      h('div', { class: 'acoes' }, h('button', { type: 'button', class: 'btn-primario', onclick: async () => {
        msgD.textContent = '';
        try { await chamar('admin_site_configurar', { url: site.value.trim() }); avisar('Endereço do site salvo.'); refazer(false); } catch (err) { msgD.textContent = err.message; } } }, 'Salvar endereço')),
      msgD);
  }

  // --- listas ---
  const lista = d.eventos.slice().sort((a, b) => b.inicio.localeCompare(a.inicio));
  const fase = async (e, acao, texto) => {
    if (!confirm(texto)) return;
    try { await chamar('admin_evento_fase', { id: e.id, acao }); avisar('Feito.'); refazer(false); } catch (err) { avisar(err.message, 'erro'); }
  };
  const botoesFase = (e) => {
    if (e.cancelado) return [];
    const b = (acao, rotulo, texto) => h('button', { type: 'button', class: 'btn-sec', onclick: () => fase(e, acao, texto) }, rotulo);
    if (e.encerrado_em) return [b('reabrir_evento', 'Reabrir evento', 'Reabrir este evento?')];
    const lista = [];
    if (e.modo === 'votacao') {
      if (e.fase === 'confirmacao') lista.push(b('abrir_sugestoes', 'Abrir sugestões agora', 'Abrir as sugestões agora, antes da data marcada?'));
      if (e.fase === 'sugestoes') lista.push(b('abrir_votacao', 'Ir para a votação', 'Encerrar as sugestões e abrir a votação agora?'));
      if (e.fase === 'votacao') lista.push(b('encerrar_votacao', 'Encerrar votação', 'Encerrar a votação agora e fechar o resultado?'));
      if (e.fase === 'aguardando' || e.fase === 'sem_sugestoes') lista.push(b('iniciar_exibicao', 'Iniciar exibição agora', 'Começar a exibição agora, antes da data marcada?'));
    }
    lista.push(b('encerrar_evento', 'Encerrar evento', 'Encerrar este evento agora, antes do prazo? A comunidade será avisada no Discord e os títulos já exibidos passam a constar como vistos em grupo.'));
    return lista;
  };
  const votosDoEvento = (e) => d.votacoes.filter((v) => v.evento_id === e.id).slice().reverse();
  const cartaoEvento = (e) => h('li', { class: 'adm-evento' + (e.cancelado ? ' cancelado' : '') },
    h('div', { class: 'adm-ev-capa' }, colagem(e)),
    h('div', { class: 'adm-ev-info' },
      h('strong', null, e.nome, e.cancelado ? h('small', { class: 'suave' }, ' (cancelado)') : null),
      h('span', { class: 'suave pequeno' }, `${TIPOS_EVENTO[e.tipo]} · ${dataLonga(e.inicio)}`),
      e.fase && FASES[e.fase] && FASES[e.fase][0] ? h('span', { class: 'ev-fase-pill f-' + e.fase }, FASES[e.fase][0]) : null,
      h('span', { class: 'suave pequeno' }, `${Object.values(e.presencas).filter((x) => x === 'vou').length} vão · ${e.titulos.length} ${e.titulos.length === 1 ? 'filme' : 'filmes'}` + (e.sugestoes.length ? ` · ${e.sugestoes.length} ${e.sugestoes.length === 1 ? 'sugestão' : 'sugestões'}` : ''))),
    h('div', { class: 'acoes' },
      ...botoesFase(e),
      h('button', { type: 'button', class: 'btn-sec', onclick: () => abrir('evento', e) }, 'Editar'),
      h('button', { type: 'button', class: 'btn-sec', onclick: async () => {
        try { await chamar('admin_evento_salvar', { id: e.id, cancelado: !e.cancelado, avisar: false }); refazer(false); }
        catch (err) { avisar(err.message, 'erro'); } } }, e.cancelado ? 'Reativar' : 'Cancelar'),
      h('button', { type: 'button', class: 'btn-sec perigo', onclick: async () => {
        if (!confirm(`Apagar “${e.nome}”? As confirmações de presença também serão apagadas.`)) return;
        try { await chamar('admin_evento_apagar', { id: e.id }); avisar('Evento apagado.'); refazer(false); } catch (err) { avisar(err.message, 'erro'); } } }, 'Apagar')),
    // a votação faz parte do evento: aparece aqui dentro
    votosDoEvento(e).length ? h('ul', { class: 'adm-lista adm-votos-evento' }, votosDoEvento(e).map(cartaoVotacao)) : null);

  const cartaoVotacao = (v) => {
    const painelDesempate = h('div', { class: 'desempate', hidden: true });
    const encerrar = async (ids) => {
      try {
        const r = await chamar('admin_votacao_encerrar', { votacao_id: v.id, vencedores_ids: ids, adicionar_ao_evento: !!v.evento_id });
        avisar('Votação encerrada.' + (r.no_evento ? ' Os vencedores entraram no evento.' : '')); refazer(false);
      } catch (err) {
        if (err.codigo !== 'empate') { avisar(err.message, 'erro'); return; }
        const caixas = v.opcoes.map((id) => ({ id, el: h('input', { type: 'checkbox', checked: v.empate.length > 0 && !v.empate.includes(id) && ((v.placar || {})[id] || 0) > ((v.placar || {})[v.empate[0]] || 0) }) }));
        painelDesempate.hidden = false;
        montar(painelDesempate,
          h('p', null, `Deu empate na última vaga. Marque até ${v.vagas} ${v.vagas === 1 ? 'filme' : 'filmes'} que entram:`),
          caixas.map((c) => h('label', { class: 'check' }, c.el, ` ${nomeDe(c.id)} · ${(v.placar || {})[c.id] || 0} ${((v.placar || {})[c.id] || 0) === 1 ? 'voto' : 'votos'}`)),
          h('div', { class: 'acoes' }, h('button', { type: 'button', class: 'btn-primario', onclick: () => {
            const marcados = caixas.filter((c) => c.el.checked).map((c) => c.id);
            if (!marcados.length) { avisar('Marque pelo menos um filme.', 'erro'); return; }
            encerrar(marcados);
          } }, 'Encerrar com estes')));
      }
    };
    return h('li', { class: 'adm-evento adm-voto' },
      h('div', { class: 'adm-ev-info' }, h('strong', null, v.pergunta),
        h('span', { class: 'suave pequeno' }, `${v.encerrada ? 'Encerrada' : 'Aberta'} · ${v.total} ${v.total === 1 ? 'voto' : 'votos'} · ${v.max_votos} por pessoa · ${v.vagas} ${v.vagas === 1 ? 'vaga' : 'vagas'}` +
          (v.vencedores.length ? ' · vencedores: ' + v.vencedores.map(nomeDe).join(', ') : '')),
        !v.encerrada && v.placar ? h('span', { class: 'suave pequeno' }, 'Placar: ' + v.opcoes.map((id) => `${nomeDe(id)} (${v.placar[id] || 0})`).join(' · ')) : null),
      h('div', { class: 'acoes' },
        !v.encerrada ? h('button', { type: 'button', class: 'btn-sec', onclick: () => encerrar(undefined) }, 'Encerrar') : null,
        h('button', { type: 'button', class: 'btn-sec perigo', onclick: async () => {
          if (!confirm(`Apagar a votação “${v.pergunta}” e todos os votos?`)) return;
          try { await chamar('admin_votacao_apagar', { votacao_id: v.id }); avisar('Votação apagada.'); refazer(false); } catch (err) { avisar(err.message, 'erro'); } } }, 'Apagar')),
      painelDesempate);
  };

  const soltas = d.votacoes.filter((v) => !v.evento_id || !d.eventos.some((e) => e.id === v.evento_id));
  const botaoGaveta = (g, rotulo, ico) => h('button', { type: 'button', class: (gaveta === g ? 'btn-primario' : 'btn-sec'), onclick: () => (gaveta === g ? refazer() : abrir(g)) }, icone(ico, 16), rotulo);
  montar(painel,
    h('div', { class: 'barra-adm' },
      botaoGaveta('evento', 'Novo evento', 'mais'), botaoGaveta('discord', 'Discord e link do site', 'raio')),
    gaveta === 'evento' ? formEvento(editando) : null,
    gaveta === 'discord' ? formDiscord() : null,
    h('section', { class: 'bloco-adm' }, h('h2', { class: 'mini' }, `Eventos (${lista.length})`),
      lista.length ? h('ul', { class: 'adm-lista' }, lista.map(cartaoEvento)) : h('p', { class: 'suave' }, 'Nenhum evento ainda. Use “Novo evento” acima.')),
    soltas.length ? h('section', { class: 'bloco-adm' }, h('h2', { class: 'mini' }, `Votações antigas, sem evento (${soltas.length})`),
      h('p', { class: 'suave pequeno' }, 'Daqui para a frente toda votação acontece dentro de um evento. Estas podem ser encerradas ou apagadas.'),
      h('ul', { class: 'adm-lista' }, soltas.slice().reverse().map(cartaoVotacao))) : null);
}
