import { h, icone } from './dom.js';

/**
 * Imagem de uma conquista, "montada" na hora: BASE (a moldura hexagonal, por nível) + ÍCONE (um por conquista).
 *  - Trilhas: a base muda a cada nível. Com 10 níveis usa as 10 bases; com menos, escolhe entre elas espalhando
 *    do início ao fim (a última é sempre a holográfica). Arquivos: img/medalhas/bases/1.png … 10.png
 *  - Disputadas, únicas, secretas e de evento têm base própria: img/medalhas/bases/disputada.png | unica.png | secreta.png | selo.png
 *  - Ícone: img/medalhas/icones/<código da conquista>.png (um por conquista, vale para todos os níveis)
 *  - Se o Admin enviou uma imagem inteira para o nível (mapa `imagens`), ela vale no lugar da montagem.
 * Enquanto os arquivos não existem, aparece um hexágono colorido (e um troféu) no lugar.
 */
export const chaveImagem = (chave, nivel = 1) => String(chave).replace(/[^a-zA-Z0-9_]/g, '_') + '_' + nivel;
// 'per:<disputada>:m:2026-11' (conquista permanente do mês/semana) usa o ícone da disputada de origem
const chaveArquivo = (chave) => String(chave).replace(/^per:([^:]+):.*/, '$1').replace(/[^a-zA-Z0-9_]/g, '_');
export const NUM_BASES = 10;

/** Qual das 10 bases usar no nível `nivel` de uma trilha com `total` níveis (1 a 10). */
export function baseDoNivel(nivel, total) {
  const n = Math.max(1, Math.min(nivel || 1, total || 1));
  if (!total || total <= 1) return 9;
  return Math.min(NUM_BASES, Math.round(((n - 1) * (NUM_BASES - 1)) / (total - 1)) + 1);
}

const ausentes = new Set();   // endereços que já deram 404 nesta visita: não pergunta de novo

function imagem(url, classe, aoCarregar, aoFalhar) {
  if (ausentes.has(url)) { if (aoFalhar) aoFalhar(); return null; }
  const img = h('img', { class: classe, src: url, alt: '', loading: 'lazy', decoding: 'async' });
  img.addEventListener('load', () => { if (aoCarregar) aoCarregar(img); }, { once: true });
  img.addEventListener('error', () => { ausentes.add(url); img.remove(); if (aoFalhar) aoFalhar(); }, { once: true });
  return img;
}

export function slotMedalha({ chave, tipo = 'trilha', nivel = 1, total = NUM_BASES, imagens = {}, tamanho = 88, tem = false }) {
  const base = tipo === 'trilha' ? String(baseDoNivel(nivel, total)) : tipo === 'periodo' ? 'disputada' : tipo;
  const caixa = h('div', { class: 'med-slot' + (tem ? ' tem' : ' bloqueada'), 'data-base': base, style: { '--tam': tamanho + 'px' }, 'aria-hidden': 'true' });
  const inteira = imagens[chaveImagem(chave, nivel)];
  if (inteira) {
    caixa.classList.add('com-arte', 'inteira');
    caixa.append(h('img', { class: 'med-inteira', src: inteira, alt: '', loading: 'lazy', decoding: 'async' }));
    return caixa;
  }
  const hex = h('span', { class: 'med-hex' });
  const glifo = h('span', { class: 'med-glifo' }, icone('trofeu', Math.round(tamanho * .42)));
  caixa.append(hex);
  const imgBase = imagem(`img/medalhas/bases/${base}.png`, 'med-base', () => caixa.classList.add('com-base'));
  if (imgBase) caixa.append(imgBase);
  const imgIcone = imagem(`img/medalhas/icones/${chaveArquivo(chave)}.png`, 'med-icone', () => { glifo.remove(); }, () => {});
  caixa.append(glifo);
  if (imgIcone) caixa.append(imgIcone);
  return caixa;
}

const SINGULAR = { 'títulos': 'título', 'horas': 'hora', 'gêneros': 'gênero', 'categorias': 'categoria', 'episódios': 'episódio', 'séries': 'série', 'semanas': 'semana', 'eventos': 'evento',
  'datas': 'data', 'indicações': 'indicação', 'vezes': 'vez', 'notas': 'nota', 'meses': 'mês', 'presenças': 'presença', 'avaliações': 'avaliação' };
export const fmtNum = (n) => String(Number.isInteger(n) ? n : Math.round(n * 100) / 100).replace('.', ',');
const UNIDADE_DISPUTA = { generoso: 'de média', exigente: 'de média', olho: 'de média', sala: 'presenças', semana: 'avaliações', mes: 'títulos', pole: '' };
/** "1 título", "5 títulos". */
export const qtd = (n, unidade) => `${fmtNum(n)} ${n === 1 ? (SINGULAR[unidade] || unidade) : unidade}`;
export const unidadeDisputa = (b) => (b.medida in UNIDADE_DISPUTA ? UNIDADE_DISPUTA[b.medida] : 'títulos');
export const valorDisputa = (b, v) => (b.medida === 'pole' ? '' : fmtNum(v) + ' ' + unidadeDisputa(b));

export const ROTULO_TIPO = { trilha: 'trilha', unica: 'única', disputada: 'disputada', secreta: 'secreta', selo: 'de evento' };
