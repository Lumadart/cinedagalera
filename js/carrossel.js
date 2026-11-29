import { h, icone } from './dom.js';

/** Faixa que rola de lado, com setas (desktop) e arraste/rolagem (celular). */
export function carrossel(itens, { rotulo = 'Lista', livre = false } = {}) {
  const faixa = h('div', { class: 'carrossel-faixa', tabindex: '0', role: 'list', 'aria-label': rotulo }, itens.map((i) => h('div', { class: 'carrossel-item', role: 'listitem' }, i)));
  const passo = (dir) => faixa.scrollBy({ left: dir * (faixa.clientWidth - 12 + 16), behavior: 'smooth' });
  const seta = (dir, ic) => h('button', { type: 'button', class: 'carrossel-seta ' + (dir < 0 ? 'esq' : 'dir'), 'aria-label': dir < 0 ? 'Voltar' : 'Avançar', onclick: () => passo(dir) }, icone(ic, 20));
  const esq = seta(-1, 'voltar'), dir = seta(1, 'seta');
  const atualizar = () => {
    esq.hidden = faixa.scrollLeft < 8;
    dir.hidden = faixa.scrollLeft + faixa.clientWidth >= faixa.scrollWidth - 8;
  };
  faixa.addEventListener('scroll', atualizar, { passive: true });
  setTimeout(atualizar, 50); setTimeout(atualizar, 600);
  return h('div', { class: 'carrossel' + (livre ? ' livre' : '') }, esq, faixa, dir);
}
