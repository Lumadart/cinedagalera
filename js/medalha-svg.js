/**
 * A "base" das conquistas desenhada em SVG (leve, nítida em qualquer tamanho).
 * Cada tipo tem forma própria: trilha = hexágono, disputada = hexágono dourado com coroa, única = círculo,
 * secreta = losango escuro, de evento = octógono (a cor da base é escolhida no Admin).
 * Peça = aba grossa embaixo + aro de cor + friso (a "moldura") + placa, tudo com sombras na cor da própria peça,
 * e um acabamento "cartoon" (contorno de luz, sombra colorida no canto, brilhinho e listras inclinadas para a direita).
 * Os desenhos ficam num bloco escondido na página e cada conquista só aponta para o seu (<use>), então custa quase nada.
 * Os efeitos de brilho são progressivos: do 1 ao 3 nada; depois reflexo que passa, luz na borda, faíscas, irisado, brilho interno.
 */
const NS = 'http://www.w3.org/2000/svg';
const L = 100, A = 108, CX = 50;
const E = 4;                                                       // "grossura" da peça, visível embaixo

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
/** Cores que o Admin pode escolher para a base das conquistas de evento: [luz, meio, sombra]. */
export const EVENTO_CORES = {
  cobre: ['#ffc7a0', '#d17a3c', '#733615'],
  esmeralda: ['#9af0b8', '#1fa05a', '#0b5a2c'],
  rubi: ['#ff8a9c', '#d3153d', '#6b0a1f'],
  safira: ['#8fb4ff', '#2a58d6', '#122a80'],
  ametista: ['#cfa6ff', '#8a45e6', '#47199a'],
  turquesa: ['#72f3e1', '#1fb6a9', '#0a6a66'],
  rosa: ['#ffa8c8', '#e0457f', '#8a1448'],
  grafite: ['#c9ccd6', '#6b7080', '#2b2e38']
};
export const EVENTO_COR_NOMES = { cobre: 'Cobre', esmeralda: 'Esmeralda', rubi: 'Rubi', safira: 'Safira', ametista: 'Ametista', turquesa: 'Turquesa', rosa: 'Rosa', grafite: 'Grafite' };
export const EVENTO_COR_PADRAO = 'cobre';

/** Efeitos por qualidade (progressivos): sw = reflexo que passa (opacidade), t = período, ring = luz na borda, sp = faíscas, iris, aura, halo (px). */
const FX = {
  1: {}, 2: {}, 3: {},
  4: { sw: .12, t: 9 }, 5: { sw: .16, t: 8 }, 6: { sw: .2, t: 7, ring: .12 }, 7: { sw: .24, t: 6.5, ring: .16 },
  8: { sw: .28, t: 6, ring: .2, sp: 1, halo: 1 }, 9: { sw: .32, t: 5.5, ring: .24, sp: 2, iris: 1, halo: 1.5 }, 10: { sw: .36, t: 5, ring: .28, sp: 3, aura: 1, halo: 2 }
};
const LISTRA_OP = [0, 0, 0, .09, .11, .13, .15, .17, .19, .21];
/** Tipos especiais: forma, qualidade (para listras), cores, efeitos e onde fica o ícone (tamanho e deslocamento). */
const ESPECIAIS = {
  disputada: { forma: 'hexc', nivel: 10, c: ['#fff3b0', '#f0b429', '#8a5200'], ouro: true, fx: { sw: .3, t: 5, ring: .24, sp: 2, halo: 1.5 }, ic: 32, dy: 6, coroa: true },
  unica: { forma: 'circ', nivel: 8, c: ['#ffa3f3', '#d23fc0', '#76136a'], fx: { sw: .26, t: 6, ring: .22, sp: 1, halo: 1 }, ic: 34 },
  secreta: { forma: 'losango', nivel: 8, c: ['#a5a5c4', '#454560', '#16161f'], p: ['#5a5a7a', '#2c2c40'], tom: 'claro', haloCor: '#8a5cff', fx: { sw: .26, t: 5.5, ring: .26, sp: 2, halo: 1 }, ic: 28 },
  selo: { forma: 'octo', nivel: 7, c: EVENTO_CORES.cobre, fx: { sw: .22, t: 6.5, ring: .16 }, ic: 34 }
};
/** Onde fica o ícone em cada formato (tamanho em %, deslocamento para baixo em %, e se leva coroa). */
const FORMA_UI = { hex: { ic: 34, dy: 0 }, hexc: { ic: 32, dy: 6, coroa: true }, circ: { ic: 34, dy: 0 }, losango: { ic: 28, dy: 0 }, octo: { ic: 34, dy: 0 } };
export const FORMAS_NOMES = { hex: 'Hexágono', hexc: 'Hexágono com coroa', circ: 'Círculo', losango: 'Losango', octo: 'Octógono' };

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
  return Math.min(10, Math.max(1, Math.round(((n - 1) * 9) / Math.max(1, total - 1)) + 1));
}

const hex = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
const misturar = (a, b, t) => '#' + [1, 3, 5].map((i) => hex(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)).join('');
const num = (n) => Math.round(n * 100) / 100;

/* ---------- formas ---------- */
const poly = (n, ang0, rx, ry, s, cx, cy) => Array.from({ length: n }, (_, i) => { const a = ((ang0 + (360 / n) * i) * Math.PI) / 180; return [cx + rx * s * Math.cos(a), cy + ry * s * Math.sin(a)]; });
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
const circulo = (r, cx, cy) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
// cy = centro; gl = onde fica o brilhinho; pos = onde ficam as faíscas (do lado de fora da peça)
const FORMAS = {
  hex: { cy: 52, gl: [-17, -15], pos: [[-1, 20], [104, 44], [97, 92]], c: (s, dy = 0) => arredondado(poly(6, -90, 53, 50, s, CX, 52 + dy), s > .9 ? 8 : s > .75 ? 6.5 : 5) },
  hexc: { cy: 58, gl: [-16, -14], pos: [[-1, 24], [104, 46], [97, 94]], c: (s, dy = 0) => arredondado(poly(6, -90, 53 * .9, 50 * .9, s, CX, 58 + dy), s > .9 ? 7 : s > .75 ? 6 : 4.5) },
  circ: { cy: 52, gl: [-17, -17], pos: [[9, 11], [104, 36], [92, 94]], c: (s, dy = 0) => circulo(48 * s, CX, 52 + dy) },
  losango: { cy: 52, gl: [-10, -11], pos: [[12, 16], [90, 14], [90, 92]], c: (s, dy = 0) => arredondado(poly(4, -90, 54, 51, s, CX, 52 + dy), s > .9 ? 9 : s > .75 ? 7 : 5) },
  octo: { cy: 52, gl: [-16, -16], pos: [[3, 9], [99, 11], [98, 96]], c: (s, dy = 0) => arredondado(poly(8, -67.5, 50, 49, s, CX, 52 + dy), s > .9 ? 6 : s > .75 ? 5 : 4) }
};
const ESC = { padrao: { corpo: .97, friso: .795, placa: .705 }, circ: { corpo: 1, friso: .8, placa: .7 }, losango: { corpo: .98, friso: .75, placa: .64 }, octo: { corpo: .98, friso: .79, placa: .7 } };
const esc = (f, k) => (ESC[f] || ESC.padrao)[k];
const TG = Math.tan((20 * Math.PI) / 180);       // inclinação única (para a direita) de listras e reflexos
const faixa = (xb, w) => { const H1 = A + 4, H0 = -4, dx = (H1 - H0) * TG; return `M${xb} ${H1}L${xb + w} ${H1}L${xb + w + dx} ${H0}L${xb + dx} ${H0}Z`; };

/** Descrição de cada peça: tudo o que muda de uma para outra. */
function descricao(k, cor, forma) {
  const q = Number(k);
  let d;
  if (q >= 1 && q <= 10) d = { id: 'q' + q, forma: 'hex', nivel: q, c: CORES[q], celestial: q === 9, fx: FX[q] || {}, ic: 34 };
  else if (k === 'selo') {
    const nome = EVENTO_CORES[cor] ? cor : EVENTO_COR_PADRAO;
    d = { ...ESPECIAIS.selo, id: 'selo-' + nome, c: EVENTO_CORES[nome] };
  } else {
    const e = ESPECIAIS[k] || ESPECIAIS.disputada;
    d = { ...e, id: ESPECIAIS[k] ? k : 'disputada' };
  }
  // formato escolhido no Admin no lugar do formato padrão do tipo
  if (forma && FORMAS[forma] && forma !== d.forma) {
    const u = FORMA_UI[forma];
    d = { ...d, forma, id: d.id + '-' + forma, ic: u.ic, dy: u.dy, coroa: !!u.coroa };
  }
  return d;
}

function simbolo(d) {
  const { id, forma } = d, [luz, meio, sombra] = d.c, F = FORMAS[forma];
  const corpo = F.c(esc(forma, 'corpo')), esp = F.c(esc(forma, 'corpo'), E), friso = F.c(esc(forma, 'friso')), placa = F.c(esc(forma, 'placa'));
  const cel = !!d.celestial, ouro = !!d.ouro, nivel = d.nivel, op = LISTRA_OP[nivel - 1] || 0;
  const aro = ouro
    ? `<linearGradient id="mr-${id}" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#fff3a6"/><stop offset=".22" stop-color="#ffd94a"/><stop offset=".45" stop-color="#e9a416"/><stop offset=".62" stop-color="#ffe066"/><stop offset=".82" stop-color="#e59a12"/><stop offset="1" stop-color="#b9740a"/></linearGradient>`
    : cel
      ? `<linearGradient id="mr-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#e2d9ff"/><stop offset=".65" stop-color="#c3e9fa"/><stop offset="1" stop-color="#b8c0ec"/></linearGradient>`
      : `<linearGradient id="mr-${id}" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="${misturar(luz, meio, .25)}"/><stop offset=".55" stop-color="${meio}"/><stop offset="1" stop-color="${misturar(meio, sombra, .5)}"/></linearGradient>`;
  const p0 = d.p ? d.p[0] : misturar(luz, meio, .2), p1 = d.p ? d.p[1] : meio, p2 = d.p ? misturar(d.p[0], d.p[1], .45) : misturar(luz, meio, .7);
  const pl = ouro
    ? `<linearGradient id="mp-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6b8"/><stop offset=".25" stop-color="#ffe066"/><stop offset=".5" stop-color="#ffc931"/><stop offset=".72" stop-color="#f6ad1c"/><stop offset=".9" stop-color="#ffd84f"/><stop offset="1" stop-color="#f3b52a"/></linearGradient>`
    : cel
      ? `<linearGradient id="mp-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd6ee"/><stop offset=".22" stop-color="#d6c9ff"/><stop offset=".45" stop-color="#bfeaff"/><stop offset=".68" stop-color="#d4ffe3"/><stop offset=".85" stop-color="#fff3bb"/><stop offset="1" stop-color="#ffd0e8"/></linearGradient>`
      : `<linearGradient id="mp-${id}" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="${p0}"/><stop offset=".55" stop-color="${p2}"/><stop offset="1" stop-color="${p1}"/></linearGradient>`;
  const friso1 = cel ? '#4a55a8' : misturar(meio, sombra, .62), espCor = misturar(meio, sombra, .8);
  const sombraPlaca = d.p ? misturar(d.p[1], '#000000', .35) : misturar(meio, sombra, .65);
  const aros = `<linearGradient id="ma-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="${sombra}" stop-opacity="0"/><stop offset="1" stop-color="${sombra}" stop-opacity=".55"/></linearGradient>
    <linearGradient id="mf-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${sombra}" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity=".25"/></linearGradient>`;
  const [gx, gy] = F.gl, cy = F.cy;
  return `<clipPath id="mcc-${id}"><path d="${corpo}"/></clipPath><clipPath id="mcp-${id}"><path d="${placa}"/></clipPath>
  <symbol id="med-${id}" viewBox="0 0 ${L} ${A}">${aro}${pl}${aros}
    <mask id="mms-${id}"><rect width="${L}" height="${A}" fill="#fff"/><path d="${placa}" transform="translate(-3.6 -4.6)" fill="#000"/></mask>
    <mask id="mmh-${id}"><rect width="${L}" height="${A}" fill="#000"/><path d="${placa}" fill="#fff"/><path d="${placa}" transform="translate(2.4 3.2)" fill="#000"/></mask>
    <mask id="mmc-${id}"><rect width="${L}" height="${A}" fill="#000"/><path d="${corpo}" fill="#fff"/><path d="${corpo}" transform="translate(2.6 3.4)" fill="#000"/></mask>
    <path d="${esp}" fill="${espCor}"/>
    <path d="${corpo}" fill="url(#mr-${id})"/><rect width="${L}" height="${A}" fill="#fff" fill-opacity=".5" mask="url(#mmc-${id})"/>
    <path d="${corpo}" fill="none" stroke="url(#ma-${id})" stroke-width="1.2"/>
    <path d="${friso}" fill="${friso1}"/><path d="${friso}" fill="none" stroke="url(#mf-${id})" stroke-width="1"/>
    <path d="${placa}" fill="url(#mp-${id})"/>
    <path d="${placa}" fill="${sombraPlaca}" fill-opacity=".5" mask="url(#mms-${id})"/>
    <rect width="${L}" height="${A}" fill="#fff" fill-opacity=".4" mask="url(#mmh-${id})"/>
    <circle cx="${CX + gx}" cy="${cy + gy}" r="2.6" fill="#fff" fill-opacity=".85"/><path d="M${CX + gx} ${cy + gy + 6.2}v3.6" stroke="#fff" stroke-opacity=".8" stroke-width="2.2" stroke-linecap="round"/>
    <path d="${placa}" fill="none" stroke="#fff" stroke-opacity="${cel ? .9 : .55}" stroke-width="1.1"/>
    ${op ? `<g clip-path="url(#mcc-${id})"><path d="${faixa(2, 9)}" fill="#fff" fill-opacity="${op}"/><path d="${faixa(17, 3.4)}" fill="#fff" fill-opacity="${op}"/></g>` : ''}
  </symbol>`;
}

let caixa = null;
const feitos = new Set();
/** Coloca os desenhos comuns na página (uma vez só). Cada peça é desenhada na primeira vez que aparece. */
export function garantirBases() {
  if (caixa || typeof document === 'undefined') return;
  caixa = document.createElementNS(NS, 'svg');
  caixa.setAttribute('width', '0'); caixa.setAttribute('height', '0'); caixa.setAttribute('aria-hidden', 'true');
  caixa.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  caixa.innerHTML = `<defs id="med-defs">
    <linearGradient id="med-varre" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="med-iris" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff9ad5"/><stop offset=".2" stop-color="#ffe27a"/><stop offset=".4" stop-color="#8dffb8"/><stop offset=".6" stop-color="#8fd8ff"/><stop offset=".8" stop-color="#c3a4ff"/><stop offset="1" stop-color="#ff9ad5"/></linearGradient>
    <radialGradient id="med-aura"><stop offset="0" stop-color="#fff6c8" stop-opacity=".45"/><stop offset=".6" stop-color="#ffd24c" stop-opacity=".12"/><stop offset="1" stop-color="#ffd24c" stop-opacity="0"/></radialGradient>
  </defs>`;
  document.body.prepend(caixa);
}
function garantirPeca(d) {
  garantirBases();
  if (feitos.has(d.id)) return;
  feitos.add(d.id);
  caixa.querySelector('#med-defs').insertAdjacentHTML('beforeend', simbolo(d));
}

const FAISCA = 'M0-8L2-2L8 0L2 2L0 8L-2 2L-8 0L-2-2Z';
const COROA = '<svg class="med-coroa" viewBox="0 0 30 18" aria-hidden="true" focusable="false"><path d="M2 16L0.5 4l7 6L15 1l7.5 9 7-6L28 16z" fill="#ffd24c" stroke="#7a4e06" stroke-width="1.2" stroke-linejoin="round"/><circle cx="15" cy="1.8" r="1.6" fill="#fff"/></svg>';

function efeitos(d, placa, corpo) {
  const f = d.fx;
  if (!f.sw && !f.ring && !f.sp && !f.aura && !f.iris) return '';
  const pos = FORMAS[d.forma].pos, id = d.id;
  return `<svg class="med-fx" viewBox="0 0 ${L} ${A}" aria-hidden="true" focusable="false" style="--sw-op:${f.sw || 0};--sw-t:${f.t || 6}s;--ring-op:${f.ring || 0}">`
    + (f.aura ? `<g clip-path="url(#mcp-${id})"><path class="med-aura" d="${placa}" fill="url(#med-aura)"/></g>` : '')
    + (f.iris ? `<g clip-path="url(#mcp-${id})" opacity=".32" style="mix-blend-mode:soft-light"><rect class="med-iris" x="0" y="0" width="200" height="${A}" fill="url(#med-iris)"/></g>` : '')
    + (f.ring ? `<path class="med-luz" d="${corpo}" fill="none" stroke="#fff" stroke-width="2.2"/><path class="med-luz" d="${placa}" fill="none" stroke="#fff" stroke-width="1.4" style="animation-delay:.6s"/>` : '')
    + (f.sw ? `<g clip-path="url(#mcc-${id})"><rect class="med-varre" x="-34" y="-6" width="24" height="120" fill="url(#med-varre)"/></g>` : '')
    + Array.from({ length: f.sp || 0 }, (_, i) => `<g transform="translate(${pos[i][0]} ${pos[i][1]})"><path class="med-faisca f${i}" d="${FAISCA}" fill="#fff"/></g>`).join('')
    + '</svg>';
}

/**
 * Monta a peça de uma base: { html, estilo, tom }.
 *  - k: '1' a '10' (qualidade), ou 'disputada', 'unica', 'secreta', 'selo'. cor: cor da base de uma conquista de evento. forma: formato escolhido no Admin (senão, o do tipo).
 *  - estilo: variáveis CSS para o slot (cores, halo curto, tamanho e posição do ícone). tom: 'claro' quando a placa é escura.
 */
export function montarBase(k, cor, forma) {
  const d = descricao(k, cor, forma);
  garantirPeca(d);
  const F = FORMAS[d.forma], placa = F.c(esc(d.forma, 'placa')), corpo = F.c(esc(d.forma, 'corpo'));
  const [luz, meio, sombra] = d.c, f = d.fx;
  const estilo = `--sombra:${sombra};--c-luz:${luz};--c-meio:${meio};--ic:${d.ic}%;--dy:${d.dy || 0}%;`
    + (f.halo ? `--halo:${f.halo}px;--halo-cor:${d.haloCor || meio}aa;` : '');
  const html = `<svg class="med-svg" viewBox="0 0 ${L} ${A}" aria-hidden="true" focusable="false"><use href="#med-${d.id}"/></svg>${efeitos(d, placa, corpo)}${d.coroa ? COROA : ''}`;
  return { html, estilo, tom: d.tom || '' };
}
