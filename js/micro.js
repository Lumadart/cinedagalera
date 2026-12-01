/** Pequenos detalhes de interação do site inteiro (todos desligam com "reduzir movimento" no sistema). */
const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Ondinha dourada no ponto do clique dos botões. */
function ondinha() {
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('.btn-primario, .btn-sec');
    if (!b || b.disabled || reduzido()) return;
    const r = b.getBoundingClientRect();
    const o = document.createElement('span');
    o.className = 'onda';
    const d = Math.max(r.width, r.height) * 2;
    o.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.append(o);
    o.addEventListener('animationend', () => o.remove(), { once: true });
  }, { passive: true });
}

/** Números grandes (estatísticas) contam de 0 até o valor quando aparecem. */
const ALVOS_NUMERO = '.stat-txt strong, .perfil-numero strong, .med-num strong';
function contar(el) {
  if (el.dataset.contado) return;
  el.dataset.contado = '1';
  const m = /^(\D*)(\d{1,3}(?:\.\d{3})*|\d+)(\D*)$/.exec(el.textContent.trim());
  if (!m) return;
  const alvo = Number(m[2].replace(/\./g, ''));
  if (!alvo || alvo > 1e6 || reduzido()) return;
  const t0 = performance.now(), dur = 700 + Math.min(500, alvo * 4);
  const passo = (agora) => {
    const p = Math.min(1, (agora - t0) / dur), v = Math.round(alvo * (1 - Math.pow(1 - p, 3)));
    el.textContent = m[1] + v.toLocaleString('pt-BR') + m[3];
    if (p < 1 && el.isConnected) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}
function numeros(raiz) {
  const varrer = (no) => { if (no.nodeType === 1) { if (no.matches(ALVOS_NUMERO)) contar(no); no.querySelectorAll(ALVOS_NUMERO).forEach(contar); } };
  new MutationObserver((lista) => lista.forEach((l) => l.addedNodes.forEach(varrer))).observe(raiz, { childList: true, subtree: true });
}

/** Botão "voltar ao topo": aparece depois de rolar um pouco. */
function voltarAoTopo() {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'voltar-topo'; b.setAttribute('aria-label', 'Voltar ao topo'); b.title = 'Voltar ao topo'; b.hidden = true;
  b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 14l6-6 6 6"/></svg>';
  b.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduzido() ? 'auto' : 'smooth' }));
  document.body.append(b);
  let visivel = false;
  addEventListener('scroll', () => {
    const v = scrollY > 700;
    if (v === visivel) return;
    visivel = v;
    if (v) { b.hidden = false; requestAnimationFrame(() => b.classList.add('visivel')); }
    else { b.classList.remove('visivel'); setTimeout(() => { if (!visivel) b.hidden = true; }, 200); }
  }, { passive: true });
}

/** "/" leva direto para a busca (se a pessoa não estiver digitando). */
function atalhos() {
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || (a && a.isContentEditable)) return;
    const busca = document.querySelector('.barra-topo input[type=search], .barra-topo input');
    if (busca) { e.preventDefault(); busca.focus(); busca.select(); }
  });
}

/** Barra fininha no topo enquanto uma tela está sendo carregada. */
export function barraDeProgresso() {
  const el = document.createElement('div');
  el.id = 'nav-progresso'; el.setAttribute('aria-hidden', 'true');
  document.body.append(el);
  let timer = 0, fim = 0;
  return {
    comecar() {
      clearTimeout(fim); clearTimeout(timer);
      el.className = '';
      timer = setTimeout(() => { el.className = 'andando'; }, 120);      // só aparece se demorar um pouco
    },
    terminar() {
      clearTimeout(timer);
      if (el.className !== 'andando') { el.className = ''; return; }
      el.className = 'fim';
      fim = setTimeout(() => { el.className = ''; }, 350);
    }
  };
}

export function iniciarMicro(raiz) { ondinha(); numeros(raiz); voltarAoTopo(); atalhos(); }
