/**
 * A "base" das conquistas desenhada em SVG (leve, nítida em qualquer tamanho): hexágono de cantos arredondados com
 * espessura embaixo, aro de cor, friso escuro (a "moldura") e placa brilhante com reflexo diagonal.
 * Os desenhos ficam num único bloco escondido na página e cada conquista só aponta para o seu (<use>), então custa quase nada.
 * As qualidades mais altas ganham brilho (aura e reflexo que passa; a última também cintila).
 */
const NS = 'http://www.w3.org/2000/svg';
const L = 100, A = 108, CX = 50, CY = 52, RX = 53, RY = 50;      // área do desenho e raios do hexágono
const ESPESSURA = 4;                                              // "grossura" da peça, visível embaixo

/** As 10 qualidades: [luz, meio, sombra] de cada uma. */
const CORES = {
  1: ['#ececec', '#aaaaaa', '#4b4b50'],   // Comum — cinza
  2: ['#bdf26a', '#5fba22', '#2a6b0e'],   // Incomum — verde
  3: ['#98e3ff', '#3fb4e8', '#176f99'],   // Raro — ciano
  4: ['#7ca5ff', '#2f64da', '#15308f'],   // Épico — azul
  5: ['#bd94ff', '#7b40e2', '#3e1c94'],   // Lendário — roxo
  6: ['#ffc762', '#f28c1a', '#a04c08'],   // Mítico — laranja
  7: ['#ff97b6', '#e8365e', '#98102f'],   // Exótico — rosa
  8: ['#72f3e1', '#1fb6a9', '#0a6a66'],   // Relíquia — turquesa
  9: ['#ffffff', '#cdd5f0', '#6c73a8'],   // Celestial — iridescente
  10: ['#ffe680', '#f1b72b', '#99690b']   // Supremo — dourado
};
// conquistas especiais usam uma das qualidades
const ESPECIAIS = { disputada: 10, unica: 3, secreta: 5, selo: 7 };
export const BASES = [...Object.keys(CORES), ...Object.keys(ESPECIAIS)];
const qualidade = (k) => (ESPECIAIS[k] || Number(k));

/** Quais qualidades cada trilha usa, conforme o número de níveis (sempre do Comum ao Supremo). */
const ESCALA = {
  1: [1], 2: [1, 10], 3: [1, 4, 10], 4: [1, 3, 5, 10], 5: [1, 2, 3, 4, 10], 6: [1, 2, 3, 4, 5, 10],
  7: [1, 2, 3, 4, 5, 6, 10], 8: [1, 2, 3, 4, 5, 6, 7, 10], 9: [1, 2, 3, 4, 5, 6, 7, 8, 10], 10: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
};
/** Qualidade (1 a 10) do nível `nivel` de uma trilha com `total` níveis. */
export function qualidadeDoNivel(nivel, total) {
  const n = Math.max(1, Math.min(nivel || 1, total || 1));
  const lista = ESCALA[total];
  if (lista) return lista[n - 1];
  return Math.min(10, Math.max(1, Math.round(((n - 1) * 9) / Math.max(1, total - 1)) + 1));   // mais de 10 níveis (não existe hoje)
}

const hex = (n) => Math.round(n).toString(16).padStart(2, '0');
const misturar = (a, b, t) => '#' + [1, 3, 5].map((i) => hex(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)).join('');
const num = (n) => Math.round(n * 100) / 100;

const vertices = (s, dy = 0) => [0, 1, 2, 3, 4, 5].map((i) => {
  const a = ((-90 + 60 * i) * Math.PI) / 180;
  return [CX + RX * s * Math.cos(a), CY + dy + RY * s * Math.sin(a)];
});

/** Caminho do polígono com os cantos arredondados (raio r). */
function arredondado(pts, r) {
  const n = pts.length, parte = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const un = (q) => { const dx = q[0] - p[0], dy = q[1] - p[1], m = Math.hypot(dx, dy); return [dx / m, dy / m]; };
    const u = un(a), v = un(b);
    parte.push(`${i ? 'L' : 'M'}${num(p[0] + u[0] * r)} ${num(p[1] + u[1] * r)}Q${num(p[0])} ${num(p[1])} ${num(p[0] + v[0] * r)} ${num(p[1] + v[1] * r)}`);
  }
  return parte.join('') + 'Z';
}

const FORMAS = {
  corpo: arredondado(vertices(.97), 8), espessura: arredondado(vertices(.97, ESPESSURA), 8),
  friso: arredondado(vertices(.795), 6.5), placa: arredondado(vertices(.705), 5)
};

function simbolo(k) {
  const q = Number(k), [luz, meio, sombra] = CORES[q];
  const celestial = q === 9;
  const aro = celestial
    ? `<linearGradient id="mr${q}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#e2d9ff"/><stop offset=".65" stop-color="#c3e9fa"/><stop offset="1" stop-color="#b8c0ec"/></linearGradient>`
    : `<linearGradient id="mr${q}" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="${misturar(luz, meio, .25)}"/><stop offset=".55" stop-color="${meio}"/><stop offset="1" stop-color="${misturar(meio, sombra, .5)}"/></linearGradient>`;
  const placa = celestial
    ? `<linearGradient id="mp${q}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd6ee"/><stop offset=".22" stop-color="#d6c9ff"/><stop offset=".45" stop-color="#bfeaff"/><stop offset=".68" stop-color="#d4ffe3"/><stop offset=".85" stop-color="#fff3bb"/><stop offset="1" stop-color="#ffd0e8"/></linearGradient>`
    : `<linearGradient id="mp${q}" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="${misturar(luz, meio, .2)}"/><stop offset=".55" stop-color="${misturar(luz, meio, .7)}"/><stop offset="1" stop-color="${meio}"/></linearGradient>`;
  const frisoCor = celestial ? '#4a55a8' : misturar(sombra, '#000000', .35);
  return `<symbol id="med-${q}" viewBox="0 0 ${L} ${A}">${aro}${placa}
    <path d="${FORMAS.espessura}" fill="${misturar(sombra, '#000000', .25)}"/>
    <path d="${FORMAS.corpo}" fill="url(#mr${q})"/>
    <path d="${FORMAS.corpo}" fill="none" stroke="url(#med-aro)" stroke-width="1.2"/>
    <path d="${FORMAS.friso}" fill="${frisoCor}"/>
    <path d="${FORMAS.friso}" fill="none" stroke="url(#med-aro-fundo)" stroke-width="1"/>
    <path d="${FORMAS.placa}" fill="url(#mp${q})"/>
    <g clip-path="url(#med-c-placa)"><path d="${FORMAS.placa}" fill="url(#med-brilho)"/></g>
    <path d="${FORMAS.placa}" fill="none" stroke="#fff" stroke-opacity="${celestial ? .9 : .7}" stroke-width="1.1"/>
  </symbol>`;
}

let pronto = false;
/** Coloca os desenhos na página (uma vez só). */
export function garantirBases() {
  if (pronto || typeof document === 'undefined') return;
  pronto = true;
  const caixa = document.createElementNS(NS, 'svg');
  caixa.setAttribute('width', '0'); caixa.setAttribute('height', '0'); caixa.setAttribute('aria-hidden', 'true');
  caixa.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  caixa.innerHTML = `<defs>
    <clipPath id="med-c-corpo"><path d="${FORMAS.corpo}"/></clipPath>
    <clipPath id="med-c-placa"><path d="${FORMAS.placa}"/></clipPath>
    <linearGradient id="med-aro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
    <linearGradient id="med-aro-fundo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity=".25"/></linearGradient>
    <linearGradient id="med-brilho" gradientUnits="userSpaceOnUse" x1="22" y1="94" x2="78" y2="12"><stop offset=".32" stop-color="#fff" stop-opacity="0"/><stop offset=".46" stop-color="#fff" stop-opacity=".42"/><stop offset=".52" stop-color="#fff" stop-opacity=".1"/><stop offset=".62" stop-color="#fff" stop-opacity=".3"/><stop offset=".8" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="med-varre" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  </defs>${Object.keys(CORES).map(simbolo).join('')}`;
  document.body.prepend(caixa);
}

const FAISCA = 'M0-5L1.3-1.3L5 0L1.3 1.3L0 5L-1.3 1.3L-5 0L-1.3-1.3Z';
/** Peça completa: o desenho + (nas qualidades altas) o reflexo que passa e as faíscas. */
export function svgBase(k) {
  const q = qualidade(k);
  let fx = '';
  if (q >= 8) {
    fx = `<svg class="med-fx" viewBox="0 0 ${L} ${A}" aria-hidden="true" focusable="false"><g clip-path="url(#med-c-corpo)"><rect class="med-varre" x="-34" y="-6" width="24" height="120" fill="url(#med-varre)"/></g>`
      + (q >= 10 ? [[24, 22, 0], [80, 34, 1], [70, 84, 2]].map(([x, y, i]) => `<g transform="translate(${x} ${y})"><path class="med-faisca f${i}" d="${FAISCA}" fill="#fff"/></g>`).join('') : '')
      + '</svg>';
  }
  return `<svg class="med-svg" viewBox="0 0 ${L} ${A}" aria-hidden="true" focusable="false"><use href="#med-${q}"/></svg>${fx}`;
}
