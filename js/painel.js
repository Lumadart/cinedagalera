import { h, icone } from './dom.js';

/**
 * Abre um painel sobre a página (fundo escurecido, Esc ou clique fora fecham).
 * Cuida do foco: vai para o botão de fechar, fica preso dentro do painel e volta para onde estava ao fechar.
 * `topo` é o conteúdo do título; `classe` acrescenta uma classe ao painel. Devolve a função que fecha.
 */
export function abrirPainel({ rotulo, topo, classe = '', corpo = [] }) {
  const voltarPara = document.activeElement;
  const fechar = () => {
    if (!fundo.isConnected || fundo.classList.contains('saindo')) return;
    fundo.classList.add('saindo');
    document.removeEventListener('keydown', tecla);
    setTimeout(() => fundo.remove(), 180);
    if (voltarPara && voltarPara.focus) voltarPara.focus({ preventScroll: true });
  };
  const tecla = (e) => {
    if (e.key === 'Escape') { fechar(); return; }
    if (e.key !== 'Tab') return;
    const alvos = [...fundo.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex="0"]')].filter((x) => x.offsetParent !== null);
    if (!alvos.length) return;
    const primeiro = alvos[0], ultimo = alvos[alvos.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
  };
  const botao = h('button', { type: 'button', class: 'btn-mini', 'aria-label': 'Fechar', onclick: fechar }, icone('fechar', 16));
  const fundo = h('div', { class: 'modal-fundo painel-fundo', role: 'dialog', 'aria-modal': 'true', 'aria-label': rotulo, onclick: (e) => { if (e.target === fundo) fechar(); } },
    h('div', { class: ('painel-atividade ' + classe).trim() }, h('div', { class: 'painel-topo' }, topo, botao), ...[].concat(corpo)));
  document.body.append(fundo);
  document.addEventListener('keydown', tecla);
  botao.focus({ preventScroll: true });
  return fechar;
}
