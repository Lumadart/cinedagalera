import { h, montar } from '../../dom.js';
import { chamar } from '../../api.js';
import { esqueleto, avisar } from '../../ui.js';
import { slotMedalha } from '../../medalhas.js';
import { EVENTO_CORES, EVENTO_COR_NOMES, EVENTO_COR_PADRAO, FORMAS_NOMES } from '../../medalha-svg.js';
import { esquecerMedalhas } from '../../dados-medalhas.js';
import { dropdown } from '../../dropdown.js';

const TIPOS = [['trilha', 'Com níveis (sobe de nível)'], ['unica', 'Única (ganhou, é sua)'], ['disputada', 'Disputada (uma pessoa por vez)'], ['secreta', 'Secreta (só aparece depois que alguém ganha)']];
const ABAS = [['trilha', 'Com níveis'], ['disputada', 'Disputadas'], ['selo', 'De eventos'], ['unica', 'Únicas'], ['secreta', 'Secretas']];
let palavra = '';   // só na memória desta aba do navegador; nunca é guardada

/** Abre a imagem (createImageBitmap; se o navegador não conseguir, tenta por <img>). */
async function abrirImagem(arquivo) {
  try { return await createImageBitmap(arquivo); } catch (_) { /* tenta o outro jeito */ }
  const url = URL.createObjectURL(arquivo);
  try {
    return await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => falha(new Error('Não foi possível abrir essa imagem.')); i.src = url; });
  } finally { URL.revokeObjectURL(url); }
}

/** Reduz a imagem para no máximo 512 px mantendo a transparência (PNG). */
async function prepararImagem(arquivo) {
  if (!arquivo || !/^image\/(jpeg|png|webp)$/.test(arquivo.type)) throw new Error('Use uma imagem PNG, JPG ou WebP.');
  if (arquivo.size > 15 * 1024 * 1024) throw new Error('Essa imagem é grande demais. Escolha uma de até 15 MB.');
  let bmp;
  bmp = await abrirImagem(arquivo);
  const f = Math.min(1, 512 / Math.max((bmp.naturalWidth||bmp.width), (bmp.naturalHeight||bmp.height)));
  const c = document.createElement('canvas');
  c.width = Math.round((bmp.naturalWidth||bmp.width) * f); c.height = Math.round((bmp.naturalHeight||bmp.height) * f);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  return c.toDataURL('image/png');
}

/** Ícone: silhueta pequena (PNG com transparência) que cabe no limite do servidor. */
async function prepararIcone(arquivo) {
  if (!arquivo || arquivo.type !== 'image/png') throw new Error('O ícone precisa ser um PNG com fundo transparente.');
  let bmp;
  bmp = await abrirImagem(arquivo);
  for (const lado of [256, 192, 128, 96]) {
    const f = Math.min(1, lado / Math.max((bmp.naturalWidth||bmp.width), (bmp.naturalHeight||bmp.height)));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((bmp.naturalWidth||bmp.width) * f)); c.height = Math.max(1, Math.round((bmp.naturalHeight||bmp.height) * f));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/png');
    if (url.length <= 44000) { if (bmp.close) bmp.close(); return url; }
  }
  throw new Error('Esse ícone é complexo demais. Use uma silhueta mais simples.');
}

export async function abaConquistas({ painel, ativa }) {
  montar(painel, esqueleto('lista', 5));
  let d;
  try { d = await chamar('admin_medalhas_painel', { palavra }); } catch (e) { if (ativa()) montar(painel, h('p', { class: 'erro' }, e.message)); return; }
  if (!ativa()) return;
  const recarregar = () => { esquecerMedalhas(); abaConquistas({ painel, ativa }); };
  const filtro = { aba: 'trilha', grupo: 'todos', busca: '' };
  const abertos = new Map();   // chave -> 'editar' | 'conceder'
  let criando = false;          // formulário de nova conquista aberto

  /** Um espaço de imagem clicável: escolhe o arquivo, envia e atualiza. */
  function espacoImagem(b, nivel, rotulo) {
    const entrada = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', class: 'sr-only', tabindex: '-1' });
    const slot = slotMedalha({ chave: b.chave, tipo: b.tipo, nivel, total: b.niveis ? b.niveis.length : 1, imagens: d.imagens, icones: d.icones, forma: b.forma, tamanho: 52, tem: true, cor: b.cor });
    const url = d.imagens[b.chave.replace(/[^a-zA-Z0-9_]/g, '_') + '_' + nivel];
    const nomeImg = rotulo ? `${b.nome}, nível ${rotulo}` : b.nome;
    entrada.addEventListener('change', async () => {
      const f = entrada.files[0]; entrada.value = '';
      if (!f) return;
      try {
        const imagem = await prepararImagem(f);
        await chamar('admin_medalha_imagem', { chave: b.chave, nivel, imagem, palavra });
        avisar('Imagem salva.'); recarregar();
      } catch (e) { avisar(e.message, 'erro'); }
    });
    slot.addEventListener('click', () => entrada.click());
    slot.setAttribute('role', 'button'); slot.tabIndex = 0; slot.setAttribute('aria-label', 'Enviar imagem: ' + nomeImg);
    slot.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); entrada.click(); } });
    slot.removeAttribute('aria-hidden');
    return h('div', { class: 'adm-img', title: 'Clique para enviar a imagem' }, slot, rotulo ? h('small', null, rotulo) : null,
      url ? h('button', { type: 'button', class: 'adm-img-x', 'aria-label': 'Remover imagem: ' + nomeImg, title: 'Remover imagem', onclick: async () => {
        if (!confirm(`Remover a imagem de “${nomeImg}”?`)) return;
        try { await chamar('admin_medalha_imagem', { chave: b.chave, nivel, remover: true, palavra }); avisar('Imagem removida.'); recarregar(); } catch (e) { avisar(e.message, 'erro'); }
      } }, '×') : null, entrada);
  }

  // ---- conquistas de evento: criar, nomear e enviar a imagem quando o evento acontecer ----
  function cartaoEvento(e) {
    const conquista = d.medalhas.find((m) => m.chave === 'selo:' + e.id);
    const nome = h('input', { type: 'text', maxlength: 60, value: e.selo_nome, placeholder: 'Nome da conquista. Ex.: Sobrevivente da Noite do Terror', 'aria-label': 'Nome da conquista de ' + e.nome });
    const desc = h('input', { type: 'text', maxlength: 200, value: e.selo_descricao, placeholder: 'Descrição (opcional)', 'aria-label': 'Descrição da conquista de ' + e.nome });
    let cor = e.selo_cor || EVENTO_COR_PADRAO;
    const previa = slotMedalha({ chave: 'selo:' + e.id, tipo: 'selo', nivel: 1, imagens: {}, tamanho: 52, tem: true, cor });
    const bolinhas = h('div', { class: 'cor-base', role: 'radiogroup', 'aria-label': 'Cor da base da conquista' },
      Object.keys(EVENTO_CORES).map((k) => h('button', {
        type: 'button', class: 'cor-bola' + (k === cor ? ' ligada' : ''), role: 'radio', 'aria-checked': k === cor ? 'true' : 'false', title: EVENTO_COR_NOMES[k], 'aria-label': EVENTO_COR_NOMES[k],
        style: { '--c1': EVENTO_CORES[k][0], '--c2': EVENTO_CORES[k][1] },
        onclick: () => {
          cor = k;
          bolinhas.querySelectorAll('.cor-bola').forEach((x) => { const on = x.title === EVENTO_COR_NOMES[k]; x.classList.toggle('ligada', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
          const atual = bolinhas.closest('article').querySelector('.med-slot');       // mostra já a cor nova (a imagem inteira enviada, se houver, não muda)
          if (atual && !atual.classList.contains('inteira')) atual.replaceWith(slotMedalha({ chave: 'selo:' + e.id, tipo: 'selo', nivel: 1, imagens: {}, tamanho: 52, tem: true, cor }));
        }
      })));
    const salvar = async (remover) => {
      try {
        await chamar('admin_evento_selo', { evento_id: e.id, selo_nome: remover ? '' : nome.value, selo_descricao: remover ? '' : desc.value, selo_cor: cor });
        avisar(remover ? 'Conquista do evento removida.' : 'Conquista do evento salva.'); recarregar();
      } catch (er) { avisar(er.message, 'erro'); }
    };
    return h('article', { class: 'adm-evento-med' },
      conquista ? espacoImagem(conquista, 1, '') : previa,
      h('form', { onsubmit: (ev) => { ev.preventDefault(); salvar(false); } },
        h('strong', null, e.nome), h('small', { class: 'suave' }, new Date(e.inicio).toLocaleDateString('pt-BR') + (conquista ? ` · ${conquista.tem} ${conquista.tem === 1 ? 'pessoa ganhou' : 'pessoas ganharam'}` : '')),
        nome, desc,
        h('div', { class: 'cor-linha' }, h('small', { class: 'suave' }, 'Cor da base'), bolinhas),
        h('div', { class: 'acoes' },
          h('button', { type: 'submit', class: 'btn-sec' }, e.selo_nome ? 'Salvar' : 'Criar conquista'),
          e.selo_nome ? h('button', { type: 'button', class: 'btn-sec perigo', onclick: () => { if (confirm(`Remover a conquista “${e.selo_nome}”? Quem já a ganhou deixa de vê-la.`)) salvar(true); } }, 'Remover') : null)));
  }

  // ---- criar ou editar: tipo, nome, níveis, formato e ícone ----
  // b = conquista existente (de fábrica ou criada) ou null para criar uma nova.
  function formulario(b) {
    const novo = !b;
    const fabrica = !!b && !b.criada;                 // de fábrica: só texto, metas dos níveis e formato
    const chaveIc = (c) => c.replace(/[^a-zA-Z0-9_]/g, '_');
    let tipo = novo ? 'trilha' : b.tipo;
    let forma = (b && b.forma) || '';
    let icone = undefined;                            // undefined = não mexeu; '' = remover; 'data:' = novo
    const nome = h('input', { type: 'text', maxlength: 60, value: b ? b.nome : '', placeholder: b && b.padrao ? b.padrao.nome : 'Ex.: Maratonista', 'aria-label': 'Nome da conquista' });
    const desc = h('textarea', { rows: 2, maxlength: 200, 'aria-label': 'Descrição' }, b ? b.descricao : '');
    const dTipo = dropdown({ rotulo: 'Tipo', opcoes: TIPOS, valor: tipo });
    const gruposOp = d.grupos.filter((g) => g !== 'Secretas').map((g) => [g, g]);
    const dGrupo = dropdown({ rotulo: 'Tema', opcoes: gruposOp, valor: b && b.grupo !== 'Secretas' ? b.grupo : gruposOp[0][0] });
    const medOp = d.medidas.map((m) => [m[0], m[1]]);
    const dMedida = dropdown({ rotulo: 'O que conta', opcoes: medOp, valor: (b && b.medida) || medOp[0][0] });
    const unidadeDe = (k) => (d.medidas.find((m) => m[0] === k) || [0, 0, ''])[2];
    const meta = h('input', { type: 'number', min: 1, max: 1000000, value: b && b.meta ? b.meta : 10, 'aria-label': 'Meta' });
    const minimo = h('input', { type: 'number', min: 1, max: 1000000, value: b && b.minimo ? b.minimo : 1, 'aria-label': 'Mínimo para a conquista existir' });
    const unid = h('small', { class: 'suave' });

    // níveis
    let linhas = (b && b.metas ? b.metas : [5, 15, 30]).map((m, i) => ({ nome: b && b.niveis_nomes ? (b.niveis_nomes[i] || '') : '', meta: m }));
    const caixaNiveis = h('div', { class: 'cq-niveis' });
    function pintarNiveis() {
      montar(caixaNiveis,
        linhas.map((l, i) => {
          const n = h('input', { type: 'text', maxlength: 40, value: l.nome, placeholder: `Nome do nível ${i + 1}`, 'aria-label': `Nome do nível ${i + 1}` });
          const m = h('input', { type: 'number', min: 1, max: 1000000, value: l.meta, 'aria-label': `Meta do nível ${i + 1}` });
          n.addEventListener('input', () => { l.nome = n.value; });
          m.addEventListener('input', () => { l.meta = Number(m.value); pintarPrevia(); });
          return h('div', { class: 'cq-nivel' }, h('span', { class: 'cq-n' }, String(i + 1)), n, m, h('small', { class: 'suave' }, unid.textContent),
            h('button', { type: 'button', class: 'btn-sec', 'aria-label': 'Tirar nível ' + (i + 1), disabled: linhas.length <= 1, onclick: () => { linhas.splice(i, 1); pintarNiveis(); pintarPrevia(); } }, '×'));
        }),
        linhas.length < 10 ? h('button', { type: 'button', class: 'btn-sec', onclick: () => {
          const ult = linhas[linhas.length - 1];
          linhas.push({ nome: '', meta: ult ? Math.round((ult.meta || 1) * 2) : 5 }); pintarNiveis(); pintarPrevia();
        } }, 'Adicionar nível') : null);
    }

    // formato + prévia
    const previa = h('div', { class: 'cq-previa' });
    const chaveP = b ? b.chave : 'nova';
    function pintarPrevia() {
      const total = tipo === 'trilha' ? Math.max(1, linhas.length) : 1;
      const mostrar = tipo === 'trilha' ? [...new Set([1, Math.ceil(total / 2), total])] : [1];
      const ic = icone === undefined ? d.icones : { ...d.icones, ...(icone ? { [chaveIc(chaveP)]: icone } : { [chaveIc(chaveP)]: '' }) };
      montar(previa, mostrar.map((n) => slotMedalha({ chave: chaveP, tipo: tipo === 'secreta' ? 'secreta' : tipo, nivel: n, total, imagens: {}, icones: ic, forma, tamanho: 64, tem: true })));
    }
    const botoesForma = h('div', { class: 'cq-formas', role: 'radiogroup', 'aria-label': 'Formato' });
    function pintarFormas() {
      montar(botoesForma, [['', 'Padrão do tipo'], ...d.formas.map((k) => [k, FORMAS_NOMES[k] || k])].map(([k, r]) =>
        h('button', { type: 'button', role: 'radio', class: 'btn-sec' + (k === forma ? ' ligado' : ''), 'aria-checked': String(k === forma), onclick: () => { forma = k; pintarFormas(); pintarPrevia(); } }, r)));
    }

    // ícone
    const arq = h('input', { type: 'file', accept: 'image/png', class: 'sr-only', tabindex: '-1' });
    const infoIc = h('small', { class: 'suave' });
    const jaTem = () => (b ? !!d.icones[chaveIc(b.chave)] : false);
    function pintarIc() { infoIc.textContent = icone ? 'Ícone novo escolhido (salva junto).' : icone === '' ? 'O ícone será removido ao salvar.' : jaTem() ? 'Este ícone foi enviado por aqui.' : 'Sem ícone enviado: usa o arquivo da pasta de ícones, ou o troféu.'; }
    arq.addEventListener('change', async () => {
      const f = arq.files[0];
      if (!f) return;
      try { icone = await prepararIcone(f); pintarIc(); pintarPrevia(); } catch (e) { avisar(e.message, 'erro'); }
      arq.value = '';
    });

    function aplicarTipo() {
      tipo = dTipo.value;
      const t = (el, on) => { el.hidden = !on; };
      t(linhaNiveis, tipo === 'trilha'); t(linhaMeta, tipo === 'unica' || tipo === 'secreta'); t(linhaMin, tipo === 'disputada');
      t(linhaGrupo, tipo !== 'secreta' && !fabrica);
      unid.textContent = unidadeDe(dMedida.value);
      if (tipo === 'trilha') pintarNiveis();
      pintarPrevia();
    }

    const campo = (rot, ...x) => h('label', { class: 'cq-campo' }, rot, ...x);
    const linhaNiveis = h('div', { class: 'cq-bloco' }, h('strong', null, 'Níveis'), h('small', { class: 'suave' }, 'De 1 a 10 níveis. As metas precisam ir aumentando.'), caixaNiveis);
    const linhaMeta = campo('Meta (quanto é preciso)', h('span', { class: 'cq-meta' }, meta, unid));
    const linhaMin = campo('Mínimo para alguém poder disputar', minimo);
    const linhaGrupo = campo('Tema', dGrupo);

    const salvar = async () => {
      const corpo = { nome: nome.value, descricao: desc.value, forma };
      if (b) corpo.chave = b.chave; else corpo.tipo = tipo;
      if (!fabrica) { corpo.medida = dMedida.value; corpo.grupo = dGrupo.value; }
      if (tipo === 'trilha') corpo.niveis = linhas.map((l) => ({ nome: l.nome, meta: Number(l.meta) }));
      else if (tipo === 'disputada') corpo.minimo = Number(minimo.value);
      else if (tipo === 'unica' || tipo === 'secreta') corpo.meta = Number(meta.value);
      if (!fabrica && b) { corpo.medida = b.medida || dMedida.value; if (b.tipo !== 'trilha') delete corpo.niveis; }
      if (fabrica && b.tipo !== 'trilha') { delete corpo.niveis; delete corpo.meta; delete corpo.minimo; }
      if (tipo === 'secreta') corpo.palavra = palavra;
      try {
        const r = await chamar('admin_conquista_salvar', corpo);
        const chave = (r && r.chave) || (b && b.chave);
        if (icone !== undefined && chave) {
          await chamar('admin_medalha_icone', icone ? { chave, imagem: icone, palavra } : { chave, remover: true, palavra });
        }
        avisar(novo ? 'Conquista criada.' : 'Conquista salva.');
        criando = false; if (b) abertos.delete(b.chave); recarregar();
      } catch (e) { avisar(e.message, 'erro'); }
    };
    dTipo.addEventListener('change', aplicarTipo);
    dMedida.addEventListener('change', () => { unid.textContent = unidadeDe(dMedida.value); if (tipo === 'trilha') pintarNiveis(); });

    const form = h('form', { class: 'adm-edicao cq-form', onsubmit: (ev) => { ev.preventDefault(); salvar(); } },
      novo ? h('h3', null, 'Nova conquista') : null,
      novo ? campo('Tipo', dTipo) : null,
      h('div', { class: 'adm-edicao-topo' }, campo('Nome', nome), h('label', { class: 'adm-edicao-desc' }, 'Descrição (o que a pessoa precisa fazer)', desc)),
      fabrica ? null : campo('O que conta', dMedida),
      linhaGrupo, linhaNiveis, linhaMeta, linhaMin,
      h('div', { class: 'cq-bloco' }, h('strong', null, 'Formato'), botoesForma),
      h('div', { class: 'cq-bloco' }, h('strong', null, 'Ícone'),
        h('small', { class: 'suave' }, 'Silhueta de uma cor só, PNG com fundo transparente. O site pinta e grava na peça.'),
        h('div', { class: 'acoes' }, h('button', { type: 'button', class: 'btn-sec', onclick: () => arq.click() }, 'Escolher ícone'),
          (b && jaTem()) || icone ? h('button', { type: 'button', class: 'btn-sec perigo', onclick: () => { icone = ''; pintarIc(); pintarPrevia(); } }, 'Remover ícone') : null, arq),
        infoIc),
      h('div', { class: 'cq-bloco' }, h('strong', null, 'Como fica'), previa),
      h('div', { class: 'acoes' },
        h('button', { type: 'submit', class: 'btn-primario' }, novo ? 'Criar conquista' : 'Salvar'),
        h('button', { type: 'button', class: 'btn-sec', onclick: () => { if (b) abertos.delete(b.chave); else criando = false; desenharAba(); } }, 'Cancelar'),
        b && b.editado && fabrica ? h('button', { type: 'button', class: 'btn-sec perigo', onclick: async () => {
          if (!confirm('Voltar nome, descrição e níveis ao texto original?')) return;
          try { await chamar('admin_medalha_textos', { chave: b.chave, restaurar: true }); avisar('Voltou ao original.'); abertos.delete(b.chave); recarregar(); } catch (e) { avisar(e.message, 'erro'); }
        } }, 'Voltar ao original') : null,
        b && b.criada ? h('button', { type: 'button', class: 'btn-sec perigo', onclick: async () => {
          if (!confirm(`Apagar a conquista “${b.nome}”? Quem a ganhou deixa de vê-la.`)) return;
          try { await chamar('admin_conquista_apagar', { chave: b.chave }); avisar('Conquista apagada.'); abertos.delete(b.chave); recarregar(); } catch (e) { avisar(e.message, 'erro'); }
        } }, 'Apagar') : null));
    pintarFormas(); pintarIc(); aplicarTipo();
    return form;
  }

  // ---- conceder à mão ----
  function painelConceder(b) {
    const sel = dropdown({ rotulo: 'Pessoa para ' + b.nome, mini: true, opcoes: d.membros.map((m) => [m.id, m.nome]) });
    const niv = dropdown({ rotulo: 'Nível de ' + b.nome, mini: true });
    const aviso = h('small', { class: 'suave' });
    const pintarNiv = () => {
      const q = b.membros[sel.value] || { nivel: 0, concedida: false };
      niv.definirOpcoes([['0', q.concedida ? 'Retirar concessão' : 'Escolha o nível'],
        ...(b.niveis.length ? b.niveis.map((n, i) => [String(i + 1), n]) : [['1', 'Conceder']])]);
      niv.value = q.concedida ? String(q.nivel) : '0';
      aviso.textContent = q.nivel ? `Atual: ${b.niveis.length ? b.niveis[q.nivel - 1] : 'conquistada'}${q.concedida ? ' (concedida)' : ''}` : 'Ainda não tem';
    };
    sel.addEventListener('change', pintarNiv); pintarNiv();
    const aplicar = h('button', { type: 'button', class: 'btn-sec', onclick: async () => {
      aplicar.disabled = true;
      try { await chamar('admin_medalha_conceder', { membro_id: sel.value, chave: b.chave, nivel: Number(niv.value) }); avisar('Conquista atualizada.'); recarregar(); }
      catch (e) { avisar(e.message, 'erro'); aplicar.disabled = false; }
    } }, 'Aplicar');
    return h('div', { class: 'adm-conceder' }, h('div', { class: 'conceder-linha' }, sel, niv, aplicar), aviso,
      h('small', { class: 'suave' }, 'A concessão nunca rebaixa quem já ganhou pelo uso.'));
  }

  // ---- uma linha por conquista, sempre com a mesma altura; o que se edita abre embaixo ----
  function linha(b) {
    const aberto = abertos.get(b.chave);
    const alterna = (modo) => { if (abertos.get(b.chave) === modo) abertos.delete(b.chave); else abertos.set(b.chave, modo); pintar(); };
    const interruptor = h('input', { type: 'checkbox', checked: b.ativa, 'aria-label': 'Ativa: ' + b.nome });
    interruptor.addEventListener('change', async () => {
      try { await chamar('admin_medalha_ativar', { chave: b.chave, ativa: interruptor.checked }); avisar(interruptor.checked ? 'Conquista ativada.' : 'Conquista desativada: ninguém a vê.'); }
      catch (e) { avisar(e.message, 'erro'); interruptor.checked = !interruptor.checked; }
    });
    const resumo = b.tipo === 'disputada' ? (b.dono ? `Com ${b.dono}` : 'Sem dono ainda') : `${b.tem} ${b.tem === 1 ? 'pessoa tem' : 'pessoas têm'}`;
    const imgs = b.niveis.length ? b.niveis.map((n, i) => espacoImagem(b, i + 1, String(i + 1))) : [espacoImagem(b, 1, '')];
    const editavel = b.tipo !== 'selo';
    return h('li', { class: 'adm-linha' + (b.ativa ? '' : ' inativo') },
      h('div', { class: 'adm-l-info' },
        h('div', { class: 'adm-l-nome' }, h('strong', null, b.nome), h('span', { class: 'etiqueta cinza' }, b.grupo), b.editado ? h('span', { class: 'etiqueta' }, 'editada') : null, b.criada ? h('span', { class: 'etiqueta' }, 'criada') : null),
        h('p', { class: 'adm-l-desc', title: b.descricao }, b.descricao || 'Sem descrição.')),
      h('div', { class: 'adm-l-imgs' }, imgs),
      h('div', { class: 'adm-l-acoes' },
        h('span', { class: 'suave pequeno adm-l-resumo' }, resumo),
        editavel ? h('button', { type: 'button', class: 'btn-sec' + (aberto === 'editar' ? ' ligado' : ''), onclick: () => alterna('editar') }, 'Editar') : null,
        b.tipo !== 'disputada' ? h('button', { type: 'button', class: 'btn-sec' + (aberto === 'conceder' ? ' ligado' : ''), onclick: () => alterna('conceder') }, 'Conceder') : null,
        h('label', { class: 'interruptor' }, interruptor, h('span', null, 'Ativa'))),
      aberto === 'editar' ? formulario(b) : aberto === 'conceder' ? painelConceder(b) : null);
  }

  const lista = h('ul', { class: 'adm-lista' });
  function pintar() {
    const q = filtro.busca.trim().toLowerCase();
    const todas = d.medalhas.filter((b) => b.tipo === filtro.aba && (filtro.grupo === 'todos' || b.grupo === filtro.grupo)
      && (!q || b.nome.toLowerCase().includes(q) || (b.descricao || '').toLowerCase().includes(q) || b.niveis.some((n) => n.toLowerCase().includes(q))));
    montar(lista, todas.length ? todas.map(linha) : h('li', { class: 'suave adm-vazio' }, 'Nenhuma conquista aqui.'));
  }
  const grupo = dropdown({ rotulo: 'Tema', mini: true, valor: 'todos', opcoes: [['todos', 'Todos os temas'], ...d.grupos.filter((g) => g !== 'Secretas').map((g) => [g, g])] });
  const busca = h('input', { type: 'search', placeholder: 'Buscar conquista…', 'aria-label': 'Buscar conquista' });
  grupo.addEventListener('change', () => { filtro.grupo = grupo.value; pintar(); });
  busca.addEventListener('input', () => { filtro.busca = busca.value; pintar(); });

  const campoPalavra = h('input', { type: 'password', autocomplete: 'off', placeholder: 'Palavra-chave das secretas', 'aria-label': 'Palavra-chave das conquistas secretas', value: '' });
  const liberar = () => { palavra = campoPalavra.value.trim(); recarregar(); };
  campoPalavra.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); liberar(); } });

  const eventosSemConquista = d.eventos.filter((e) => !e.selo_nome);
  const novoEvento = dropdown({ rotulo: 'Evento', mini: true, opcoes: eventosSemConquista.length ? eventosSemConquista.map((e) => [e.id, e.nome]) : [['', 'Todos os eventos já têm conquista']] });

  const abasDisponiveis = ABAS;
  const contar = (k) => (k === 'selo' ? d.eventos.filter((e) => e.selo_nome).length : d.medalhas.filter((b) => b.tipo === k).length);
  const barra = h('div', { class: 'adm-abas abas-linha', role: 'tablist' }, abasDisponiveis.map(([k, r]) =>
    h('button', { type: 'button', role: 'tab', class: 'aba' + (k === filtro.aba ? ' ligada' : ''), 'aria-selected': String(k === filtro.aba),
      onclick: () => { filtro.aba = k; filtro.grupo = 'todos'; grupo.value = 'todos'; desenharAba(); } }, r, h('small', { class: 'med-contagem' }, String(contar(k))))));
  const corpo = h('div', { class: 'adm-corpo' });

  function desenharAba() {
    barra.querySelectorAll('.aba').forEach((el, i) => { const ligada = abasDisponiveis[i][0] === filtro.aba; el.classList.toggle('ligada', ligada); el.setAttribute('aria-selected', String(ligada)); });
    if (filtro.aba === 'selo') {
      montar(corpo,
        h('p', { class: 'suave pequeno' }, 'Dê nome a uma conquista só do evento e envie a imagem quando ele acontecer. Ganha quem confirmar presença e marcar como Visto, no dia, mais da metade dos títulos.'),
        eventosSemConquista.length ? h('div', { class: 'acoes' }, novoEvento, h('button', { type: 'button', class: 'btn-sec', onclick: () => {
          const ev = d.eventos.find((x) => x.id === novoEvento.value);
          if (!ev) return;
          const nome = prompt(`Nome da conquista do evento “${ev.nome}”:`);
          if (nome && nome.trim()) chamar('admin_evento_selo', { evento_id: ev.id, selo_nome: nome.trim(), selo_descricao: '' }).then(() => { avisar('Conquista criada.'); recarregar(); }).catch((e) => avisar(e.message, 'erro'));
        } }, 'Criar conquista de evento')) : null,
        d.eventos.some((e) => e.selo_nome) ? h('div', { class: 'adm-eventos' }, d.eventos.filter((e) => e.selo_nome).map(cartaoEvento)) : h('p', { class: 'suave pequeno' }, 'Nenhum evento tem conquista ainda.'));
      return;
    }
    const dicas = { trilha: 'Cada conquista tem níveis. Clique no espaço de um nível para enviar uma imagem inteira, ou em “Editar” para mudar nome, níveis, formato e ícone.',
      disputada: 'Uma pessoa por vez. Elas mudam de dono sozinhas.', unica: 'Ganhou, é sua.', secreta: 'Só aparecem para o grupo depois que alguém ganha.' };
    montar(corpo,
      h('div', { class: 'acoes' }, h('button', { type: 'button', class: 'btn-primario', onclick: () => { criando = !criando; desenharAba(); } }, criando ? 'Fechar' : 'Nova conquista')),
      criando ? formulario(null) : null,
      h('p', { class: 'suave pequeno' }, dicas[filtro.aba]),
      filtro.aba === 'secreta' && !d.secretas_liberadas ? h('div', { class: 'adm-secretas' }, campoPalavra, h('button', { type: 'button', class: 'btn-sec', onclick: liberar }, 'Liberar secretas'),
        d.palavra_errada ? h('small', { class: 'erro' }, 'Palavra-chave incorreta.') : h('small', { class: 'suave' }, 'As secretas só aparecem com a palavra-chave.')) : null,
      h('div', { class: 'adm-filtros' }, busca, grupo),
      lista);
    pintar();
  }
  desenharAba();

  montar(painel, barra, corpo);
}
