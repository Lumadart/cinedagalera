import { h, icone } from './dom.js';
import { garantirBases, svgBase, qualidadeDoNivel } from './medalha-svg.js';

/**
 * Imagem de uma conquista, "montada" na hora: BASE (a moldura hexagonal, por nível) + ÍCONE (um por conquista).
 *  - A base é desenhada pelo site (js/medalha-svg.js). Trilhas: muda a cada nível, numa escala de 10 qualidades
 *    (Comum, Incomum, Raro, Épico, Lendário, Mítico, Exótico, Relíquia, Celestial, Supremo); com menos níveis usa só parte
 *    dela, sempre do Comum ao Supremo. Disputadas, únicas, secretas e de evento têm qualidade própria.
 *  - Ícone: img/medalhas/icones/<código da conquista>.png (um por conquista, vale para todos os níveis)
 *  - Se o Admin enviou uma imagem inteira para o nível (mapa `imagens`), ela vale no lugar da montagem.
 * Sem o ícone, aparece um troféu no lugar.
 */
export const chaveImagem = (chave, nivel = 1) => String(chave).replace(/[^a-zA-Z0-9_]/g, '_') + '_' + nivel;
// 'per:<disputada>:m:2026-11' (conquista permanente do mês/semana) usa o ícone da disputada de origem
const chaveArquivo = (chave) => String(chave).replace(/^per:([^:]+):.*/, '$1').replace(/[^a-zA-Z0-9_]/g, '_');
export const NUM_BASES = 10;

/** Qualidade (cor da base, 1 a 10) do nível de uma trilha: ver js/medalha-svg.js. */
export const baseDoNivel = qualidadeDoNivel;

const ausentes = new Set();   // endereços que já deram 404 nesta visita: não pergunta de novo

function imagem(url, classe, aoCarregar) {
  if (ausentes.has(url)) return null;
  const img = h('img', { class: classe, src: url, alt: '', loading: 'lazy', decoding: 'async' });
  img.addEventListener('load', () => { if (aoCarregar) aoCarregar(img); }, { once: true });
  img.addEventListener('error', () => { ausentes.add(url); img.remove(); }, { once: true });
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
  garantirBases();
  caixa.insertAdjacentHTML('afterbegin', svgBase(base));
  const glifo = h('span', { class: 'med-glifo' }, icone('trofeu', Math.round(tamanho * .38)));
  caixa.append(glifo);
  const imgIcone = imagem(`img/medalhas/icones/${chaveArquivo(chave)}.png`, 'med-icone', () => glifo.remove());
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
