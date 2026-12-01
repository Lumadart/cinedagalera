import { h, montar, icone } from '../dom.js';
import { estado } from '../estado.js';
import { chamar } from '../api.js';
import { casca, esqueleto, avatar, normalizar } from '../ui.js';
import { slotMedalha, qtd, valorDisputa, fmtNum, ROTULO_TIPO } from '../medalhas.js';

const PASSO = 12;

let dados = null, ranking = null;        // última resposta (a tela abre na hora e atualiza em seguida)
const ui = { grupo: 'todos', busca: '', mostrando: PASSO };

/** Situação da conquista para quem está olhando. */
function situacao(b) {
  if (b.tipo === 'trilha') {
    if (b.nivel >= b.niveis.length) return 'concluidas';
    return b.nivel > 0 || b.valor > 0 ? 'andamento' : 'bloqueadas';
  }
  return b.nivel > 0 ? 'concluidas' : 'bloqueadas';
}

/** Progresso rumo ao próximo nível: { pct, texto } (só para trilhas). */
function progresso(b) {
  if (b.tipo !== 'trilha') return null;
  const proximo = b.niveis[b.nivel];
  if (!proximo) return { pct: 100, texto: `Nível ${b.niveis.length} de ${b.niveis.length}` };
  const pct = Math.max(0, Math.min(100, Math.round((b.valor / proximo.meta) * 100)));
  return { pct, texto: `${fmtNum(Math.min(b.valor, proximo.meta))} / ${qtd(proximo.meta, b.unidade)}` };
}

export function telaMedalhas({ raiz, ativa }) {
  const area = h('div', { class: 'med-pagina' }, dados ? null : esqueleto('lista', 4));
  montar(raiz, casca('medalhas', area));
  if (dados) desenhar();
  chamar('medalhas_todas').then((r) => { dados = r; if (ativa()) desenhar(); })
    .catch((e) => { if (ativa() && !dados) montar(area, h('p', { class: 'erro' }, e.message)); });
  chamar('medalhas', { resumo: true }).then((r) => { ranking = r; if (ativa() && dados) desenhar(); }).catch(() => {});

  const eu = () => estado.membro && estado.membro.id;

  function desenhar() {
    const lista = dados.medalhas;
    const disputadas = lista.filter((b) => b.tipo === 'disputada');
    const minhasDisputadas = disputadas.filter((b) => b.dono && b.dono.id === eu());
    const andamento = lista.filter((b) => situacao(b) === 'andamento').length;
    const pct = dados.total ? Math.round((dados.ganhas / dados.total) * 100) : 0;
    const grupos = dados.grupos.filter((g) => lista.some((b) => b.grupo === g));

    montar(area,
      h('div', { class: 'titulo-linha' }, h('div', null, h('h1', null, h('span', { class: 'ico-ouro' }, icone('trofeu', 28)), ' Conquistas'),
        h('p', { class: 'suave' }, 'Desafios, marcos e disputas que mostram a paixão do grupo pelo cinema.'))),
      resumo(pct, andamento, minhasDisputadas.length),
      disputadas.length ? secaoDisputadas(disputadas) : null,
      secaoTodas(lista, grupos),
      podio());
  }

  // ----- resumo pessoal -----
  function resumo(pct, andamento, nDisputadas) {
    const cartao = (ic, n, rot) => h('div', { class: 'med-num' }, h('span', { class: 'med-num-ico' }, icone(ic, 26)),
      h('div', null, h('strong', null, String(n)), h('span', null, rot)));
    return h('section', { class: 'card med-resumo', 'aria-label': 'Seu progresso' },
      h('div', { class: 'med-nums' },
        cartao('trofeu', dados.ganhas, 'conquistas desbloqueadas'),
        cartao('estrela', nDisputadas, 'conquistas disputadas'),
        cartao('raio', andamento, 'em andamento'),
        cartao('check', dados.total - dados.ganhas, 'faltam conquistar')),
      h('div', { class: 'med-anel-caixa' }, h('div', { class: 'compat-anel med-anel', style: { '--p': pct } }, h('strong', null, pct + '%')),
        h('span', null, 'progresso geral', h('small', null, `${dados.ganhas} de ${dados.total}`))));
  }

  // ----- pódio do grupo -----
  function podio() {
    const cartao = h('section', { class: 'card med-podio', 'aria-label': 'Ranking de conquistas' },
      h('div', { class: 'titulo-secao' }, h('h2', null, h('span', { class: 'ico-ouro' }, icone('trofeu', 20)), 'Ranking do grupo')));
    if (!ranking) { cartao.append(h('p', { class: 'suave' }, 'Carregando…')); return cartao; }
    const membros = estado.catalogo ? estado.catalogo.membros : [];
    const linhas = membros.map((m) => ({ m, n: (ranking.resumo[m.id] || {}).conquistadas || 0 }))
      .sort((a, b) => b.n - a.n || a.m.nome.localeCompare(b.m.nome, 'pt-BR'));
    if (!linhas.length) { cartao.append(h('p', { class: 'suave' }, 'Ainda sem dados.')); return cartao; }
    const top = linhas.slice(0, 3);
    const ordem = [top[1], top[0], top[2]].filter(Boolean);     // 2º, 1º, 3º
    const posicao = (l) => linhas.indexOf(l) + 1;
    cartao.append(h('div', { class: 'podio' }, ordem.map((l) => {
      const p = posicao(l);
      return h('a', { class: 'podio-lugar p' + p + (l.m.id === eu() ? ' eu' : ''), href: '#/perfil/' + l.m.id },
        h('span', { class: 'podio-avatar' }, avatar(l.m, { tamanho: p === 1 ? 64 : 52, cor: p === 1 ? 'var(--ouro)' : null })),
        h('strong', null, l.m.nome.split(' ')[0]),
        h('small', null, `${l.n} conquistas`),
        h('span', { class: 'podio-base' }, String(p)));
    })));
    const meuIdx = linhas.findIndex((l) => l.m.id === eu());
    if (meuIdx > 2) cartao.append(h('p', { class: 'podio-voce' }, `Você está em ${meuIdx + 1}º, com ${linhas[meuIdx].n} conquistas.`));
    return cartao;
  }

  // ----- disputadas (carrossel) -----
  function secaoDisputadas(lista) {
    const pista = h('div', { class: 'disp-pista' }, lista.map((b) => {
      const dono = b.dono;
      const membro = dono && estado.catalogo ? estado.catalogo.membros.find((x) => x.id === dono.id) : null;
      const minha = dono && dono.id === eu();
      return h('article', { class: 'disp-card' + (minha ? ' minha' : ''), tabindex: '0', onclick: () => detalhe(b), onkeydown: (e) => { if (e.key === 'Enter') detalhe(b); } },
        slotMedalha({ chave: b.chave, nivel: 1, imagens: dados.imagens, tem: !!minha, tamanho: 112 }),
        h('div', { class: 'disp-texto' },
          h('strong', null, b.nome),
          h('p', null, (b.descricao || '').replace(/\s*A disputa só começa com \d+ títulos de vantagem\.?/i, '')),
          dono ? h('div', { class: 'disp-dono' }, membro ? avatar(membro, { tamanho: 24 }) : null,
            h('span', null, minha ? 'Você é o campeão' : 'Campeão: ', minha ? null : h('b', null, dono.nome)),
            valorDisputa(b, dono.valor) ? h('small', null, valorDisputa(b, dono.valor)) : null)
            : h('div', { class: 'disp-dono suave' }, 'Sem dono ainda')));
    }));
    const pontos = h('div', { class: 'disp-pontos', role: 'tablist', 'aria-label': 'Páginas' });
    const porPagina = () => Math.max(1, Math.round(pista.clientWidth / (pista.firstElementChild ? pista.firstElementChild.getBoundingClientRect().width + 16 : 1)));
    const paginas = () => Math.max(1, Math.ceil(lista.length / porPagina()));
    const paginaAtual = () => {
      const max = pista.scrollWidth - pista.clientWidth;
      return max <= 0 ? 0 : Math.round((pista.scrollLeft / max) * (paginas() - 1));
    };
    const pintar = () => {
      const n = paginas(), at = paginaAtual();
      pontos.hidden = n < 2;
      pontos.replaceChildren(...Array.from({ length: n }, (_, i) => h('button', { type: 'button', role: 'tab', class: 'ponto' + (i === at ? ' ligado' : ''), 'aria-label': 'Página ' + (i + 1), 'aria-selected': String(i === at),
        onclick: () => pista.scrollTo({ left: n > 1 ? (pista.scrollWidth - pista.clientWidth) * (i / (n - 1)) : 0, behavior: 'smooth' }) })));
    };
    let adiado = 0;
    pista.addEventListener('scroll', () => { cancelAnimationFrame(adiado); adiado = requestAnimationFrame(pintar); }, { passive: true });
    window.addEventListener('resize', pintar);
    setTimeout(pintar, 0);
    const rolar = (d) => pista.scrollBy({ left: d * Math.max(300, pista.clientWidth * .8), behavior: 'smooth' });
    return h('section', { class: 'card med-secao-card' },
      h('div', { class: 'titulo-secao' },
        h('div', null, h('h2', null, h('span', { class: 'ico-ouro' }, icone('trofeu', 20)), 'Conquistas disputadas'),
          h('p', { class: 'suave pequeno' }, 'Só uma pessoa tem cada uma por vez. Quem passa o recorde toma a conquista.')),
        h('div', { class: 'disp-setas' },
          h('button', { type: 'button', class: 'btn-mini', 'aria-label': 'Anterior', onclick: () => rolar(-1) }, icone('voltar', 16)),
          h('button', { type: 'button', class: 'btn-mini', 'aria-label': 'Próximas', onclick: () => rolar(1) }, h('span', { class: 'gira-dir' }, icone('seta', 16))))),
      pista, pontos);
  }

  // ----- todas, com filtros -----
  function secaoTodas(lista, grupos) {
    const contagem = (g) => lista.filter((b) => g === 'todos' || b.grupo === g).length;
    const filtroAbas = h('div', { class: 'abas abas-linha', role: 'tablist' }, [['todos', 'Todas'], ...grupos.map((g) => [g, g])].map(([k, r]) =>
      h('button', { type: 'button', role: 'tab', class: 'aba' + (ui.grupo === k ? ' ligada' : ''), 'aria-selected': String(ui.grupo === k),
        onclick: () => { ui.grupo = k; ui.mostrando = PASSO; desenhar(); } }, r, h('small', { class: 'med-contagem' }, String(contagem(k))))));
    const busca = h('input', { type: 'search', class: 'med-busca', placeholder: 'Buscar conquistas…', value: ui.busca, 'aria-label': 'Buscar conquistas',
      oninput: (e) => { ui.busca = e.target.value; ui.mostrando = PASSO; atualizarGrade(); } });

    const filtrar = () => {
      const q = normalizar(ui.busca);
      return lista.filter((b) => (ui.grupo === 'todos' || b.grupo === ui.grupo)
        && (!q || normalizar(b.nome + ' ' + (b.descricao || '')).includes(q)));
    };
    const grade = h('div', { class: 'med-grade2' });
    const rodape = h('div', { class: 'med-mais' });
    function atualizarGrade() {
      const itens = filtrar();
      grade.replaceChildren(...(itens.length ? itens.slice(0, ui.mostrando).map(cartao) : [h('p', { class: 'suave med-vazio' }, 'Nenhuma conquista por aqui.')]));
      rodape.replaceChildren(...(itens.length > ui.mostrando ? [h('button', { type: 'button', class: 'btn-sec', onclick: () => { ui.mostrando += PASSO; atualizarGrade(); } },
        `Carregar mais (${itens.length - ui.mostrando})`)] : []));
    }
    atualizarGrade();
    return h('section', { class: 'card med-secao-card' },
      h('div', { class: 'titulo-secao med-todas-topo' }, h('h2', null, 'Todas as conquistas'), busca),
      filtroAbas, grade, rodape);
  }

  function cartao(b) {
    const sit = situacao(b), pg = progresso(b);
    const nivelAtual = b.tipo === 'trilha' ? Math.max(1, b.nivel) : 1;
    return h('article', { class: 'med-c ' + sit, tabindex: '0', onclick: () => detalhe(b), onkeydown: (e) => { if (e.key === 'Enter') detalhe(b); } },
      slotMedalha({ chave: b.chave, nivel: nivelAtual, imagens: dados.imagens, tem: sit !== 'bloqueadas', tamanho: 76 }),
      h('div', { class: 'med-c-texto' },
        h('strong', null, b.nome),
        h('p', null, b.descricao),
        pg ? h('div', { class: 'med-c-prog' }, h('span', { class: 'med-barra' }, h('span', { style: { width: pg.pct + '%' } })),
          h('small', null, h('span', null, pg.texto), h('b', null, pg.pct + '%')))
          : h('small', { class: 'med-c-estado' }, sit === 'concluidas' ? (b.tipo === 'disputada' ? 'Você é o campeão' : 'Conquistada') : (b.tipo === 'disputada' ? 'Em disputa' : 'Bloqueada'))),
      b.tipo === 'trilha' ? h('span', { class: 'med-c-nivel' }, `Nível ${b.nivel}/${b.niveis.length}`) : sit === 'concluidas' ? h('span', { class: 'med-c-nivel ok' }, icone('check', 14)) : null);
  }

  // ----- detalhe (todos os níveis, quem tem, quem é o dono) -----
  function detalhe(b) {
    const fechar = () => { fundo.classList.add('saindo'); document.removeEventListener('keydown', tecla); setTimeout(() => fundo.remove(), 180); };
    const tecla = (e) => { if (e.key === 'Escape') fechar(); };
    const sit = situacao(b);
    let corpo;
    if (b.tipo === 'trilha') {
      corpo = h('div', { class: 'med-niveis' }, b.niveis.map((n, i) =>
        h('div', { class: 'med-nivel' + (i < b.nivel ? ' tem' : '') },
          slotMedalha({ chave: b.chave, nivel: i + 1, imagens: dados.imagens, tem: i < b.nivel }),
          h('strong', { class: 'med-nivel-num' }, `Nível ${i + 1}`),
          h('strong', null, n.nome),
          h('small', null, qtd(n.meta, b.unidade)),
          h('small', null, n.quantos ? `${n.quantos} ${n.quantos === 1 ? 'pessoa' : 'pessoas'}` : 'Ninguém ainda'))));
    } else {
      const dono = b.dono;
      corpo = h('div', { class: 'med-det-unica' }, slotMedalha({ chave: b.chave, nivel: 1, imagens: dados.imagens, tem: sit === 'concluidas', tamanho: 120 }),
        h('div', null,
          b.tipo === 'disputada'
            ? (dono ? h('p', null, 'Campeão: ', h('a', { href: '#/perfil/' + dono.id }, dono.nome), valorDisputa(b, dono.valor) ? ' · ' + valorDisputa(b, dono.valor) : '') : h('p', { class: 'suave' }, 'Sem dono ainda.'))
            : h('p', { class: 'suave' }, b.quantos ? `${b.quantos} ${b.quantos === 1 ? 'pessoa já ganhou' : 'pessoas já ganharam'}` : 'Ninguém ganhou ainda')));
    }
    const fundo = h('div', { class: 'modal-fundo painel-fundo', role: 'dialog', 'aria-modal': 'true', 'aria-label': b.nome, onclick: (e) => { if (e.target === fundo) fechar(); } },
      h('div', { class: 'painel-atividade med-detalhe' },
        h('div', { class: 'painel-topo' }, h('h2', null, b.nome), h('button', { type: 'button', class: 'btn-mini', 'aria-label': 'Fechar', onclick: fechar }, icone('fechar', 16))),
        h('p', { class: 'suave' }, b.descricao || ''),
        h('small', { class: 'med-tipo' }, (ROTULO_TIPO[b.tipo] || b.tipo) + (b.grupo ? ' · ' + b.grupo : '')),
        corpo));
    document.body.append(fundo); document.addEventListener('keydown', tecla);
  }
}
