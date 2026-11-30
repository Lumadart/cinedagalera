import { PLURAL_CATEGORIAS } from '../categorias.js';
import { h, montar, icone } from '../dom.js';
import { estado, carregarCatalogo, achaTitulo } from '../estado.js';

import { cartaoTitulo } from '../cartao.js';
import { carregarEventos, eventoAtivo, colagem, quemVai, periodoEvento, duracaoEvento, estadoEvento } from '../eventos.js';
import { contagem, haQuanto } from '../datas.js';
import { casca, esqueleto, avatar, capa, fundoImg, COR_STATUS, duracaoTitulo, formatarNota, tmdbTamanho, seguro } from '../ui.js';
import { carrossel } from '../carrossel.js';
import { botaoMinhaLista } from '../minha-lista.js';
import { detalhesTmdb } from '../extras-titulo.js';

const VERBO = { visto: 'viu', assistindo: 'está assistindo', quero_ver: 'quer ver' };
let slideAtual = 0;
let atividadeAberta = false; // lembra o destaque ao redesenhar a tela

export function telaInicio({ raiz, ativa }) {
  const conteudo = h('div', { class: 'inicio' }, esqueleto('grade', 6));
  montar(raiz, casca('inicio', conteudo));
  let timer = null;
  const bannerEvento = h('a', { class: 'aviso-evento', hidden: true, href: '#/eventos', 'aria-label': 'Evento da comunidade' });
  let dadosEvento = null; // { e, vt } do último carregamento: o card é redesenhado quando o catálogo (com os membros) chega
  function pintarEvento() {
    if (!dadosEvento) return;
    const { e, vt } = dadosEvento;
    bannerEvento.hidden = false;
    bannerEvento.href = e ? '#/evento/' + e.id : '#/eventos';
    const rolando = e && estadoEvento(e) === 'agora';
    const membros = estado.catalogo ? estado.catalogo.membros : [];
    const vao = e ? quemVai(e, membros, 'vou', 6) : null;
    const filmes = e ? (e.titulos || []).length : 0;
    const primeiro = e ? (e.titulos || []).map(achaTitulo).find(Boolean) : null;
    const fundo = primeiro ? fundoImg(primeiro, 'ae-fundo') : null;
    const chip = (ic, txt, extra = '') => h('span', { class: 'ae-chip ' + extra }, icone(ic, 16), txt);
    montar(bannerEvento,
      fundo,
      e ? h('div', { class: 'ae-capa' }, colagem(e)) : null,
      h('div', { class: 'ae-texto' },
        h('span', { class: 'ae-rotulo' + (rolando ? ' ao-vivo' : '') }, rolando ? h('i', { class: 'ae-ponto' }) : icone('calendario', 16), e ? (rolando ? 'Rolando agora' : 'Próximo evento') : 'Votação aberta'),
        e ? h('h2', null, e.nome) : null,
        e ? h('div', { class: 'ae-chips' },
          chip('calendario', periodoEvento(e)),
          duracaoEvento(e) ? chip('relogio', 'Duração: ' + duracaoEvento(e)) : null,
          rolando ? null : chip('raio', contagem(e.inicio), 'ouro')) : null,
        e && e.descricao ? h('p', { class: 'ae-desc' }, e.descricao) : null,
        vt ? h('p', { class: 'ae-voto' }, `🗳️ ${vt} ${vt === 1 ? 'votação aberta esperando' : 'votações abertas esperando'} o seu voto`) : null),
      e ? h('div', { class: 'ae-lado' },
        h('div', { class: 'ae-quem' },
          vao.total ? [vao.pilha, h('span', null, h('strong', null, String(vao.total)), vao.total === 1 ? ' confirmado' : ' confirmados')]
            : h('span', { class: 'suave' }, 'Ninguém confirmou ainda'),
          filmes ? h('span', { class: 'suave' }, `${filmes} ${filmes === 1 ? 'filme' : 'filmes'} na programação`) : null),
        h('span', { class: 'btn-primario' }, 'Ver evento', h('span', { 'aria-hidden': 'true' }, '→'))) : null);
  }
  function carregarWidget() {
    carregarEventos().then((d) => {
      if (!ativa()) return;
      const ativos = d.eventos.filter(eventoAtivo).sort((a, b) => a.inicio.localeCompare(b.inicio));
      const e = ativos[0];
      const vt = d.votacoes.filter((v) => !v.encerrada && (v.meus_votos || []).length < v.max_votos).length;
      if (!e && !vt) return;
      dadosEvento = { e, vt };
      pintarEvento();
    }).catch(() => { /* a home funciona sem o aviso */ });
  }

  carregarWidget();
  if (estado.catalogo) desenhar();
  carregarCatalogo().then(() => { if (ativa()) desenhar(); }).catch((e) => {
    if (!ativa() || estado.catalogo) return;
    montar(conteudo, h('p', { class: 'erro' }, e.message),
      h('button', { type: 'button', class: 'btn-sec', onclick: () => telaInicio({ raiz, ativa }) }, 'Tentar de novo'));
  });

  function desenhar() {
    clearInterval(timer);
    const { titulos, membros, status } = estado.catalogo;
    const porId = Object.fromEntries(titulos.map((t) => [t.id, t]));
    const quem = Object.fromEntries(membros.map((m) => [m.id, m]));
    pintarEvento(); // agora que os membros chegaram, mostra quem vai
    const recentes = titulos.slice().sort((a, b) => String(b.criado_em).localeCompare(String(a.criado_em)));
    // o destaque prefere títulos com imagem de fundo
    const comFundo = recentes.filter((t) => t.fundo_url);
    const destaques = (comFundo.length >= 4 ? comFundo : recentes).slice(0, 5);
    montar(conteudo,
      hero(destaques),
      estatisticas(titulos, membros, status),
      h('div', { class: 'inicio-corpo' },
        h('div', { class: 'inicio-principal' }, bannerEvento, recentesCarrossel(recentes), popularesCarrossel(titulos, status)),
        h('aside', { class: 'inicio-lateral' }, atividade(titulos, status, porId, quem), generosEmAlta(titulos, status))
      ),
      h('section', { class: 'home-reservado', 'aria-label': 'Listas (em breve)' },
        h('span', { class: 'hr-ico' }, icone('grade', 40)),
        h('div', { class: 'hr-txt' }, h('strong', null, 'Monte suas listas e compartilhe com os amigos'),
          h('span', { class: 'suave' }, 'Em breve: listas personalizadas para reunir títulos por tema, data comemorativa ou clima.')),
        h('button', { type: 'button', class: 'btn-primario', disabled: true }, 'Em breve'))
    );
  }

  function estatisticas(titulos, membros, status) {
    const ativos = new Set(membros.map((m) => m.id));
    const meus = status.filter((s) => ativos.has(s.membro_id));
    const semana = Date.now() - 7 * 86400000, mes = Date.now() - 30 * 86400000;
    const recente = (iso, desde) => iso && new Date(iso).getTime() >= desde;
    const porId = Object.fromEntries(titulos.map((t) => [t.id, t]));
    const vistos = meus.filter((s) => s.status === 'visto');
    const minutos = (lista) => lista.reduce((n, s) => n + ((porId[s.titulo_id] && porId[s.titulo_id].duracao_min) || 0), 0);
    const horas = Math.round(minutos(vistos) / 60);
    const novosTit = titulos.filter((t) => recente(t.criado_em, semana)).length;
    const novosVistos = vistos.filter((s) => recente(s.visto_em || s.atualizado_em, semana)).length;
    const novasHoras = Math.round(minutos(vistos.filter((s) => recente(s.visto_em || s.atualizado_em, semana))) / 60);
    const novosAmigos = membros.filter((m) => recente(m.desde, mes)).length;
    const itens = [
      ['filme', 'Títulos catalogados', titulos.length.toLocaleString('pt-BR'), novosTit ? `+${novosTit} esta semana` : ''],
      ['olho', 'Assistidos pela comunidade', vistos.length.toLocaleString('pt-BR'), novosVistos ? `+${novosVistos} esta semana` : ''],
      ['relogio', 'Horas assistidas', horas.toLocaleString('pt-BR') + 'h', novasHoras ? `+${novasHoras}h esta semana` : ''],
      ['amigos', 'Amigos cadastrados', membros.length.toLocaleString('pt-BR'), novosAmigos ? `+${novosAmigos} ${novosAmigos === 1 ? 'novo' : 'novos'}` : '']
    ];
    return h('section', { class: 'stats', 'aria-label': 'Estatísticas da comunidade' }, itens.map(([ic, rot, n, delta]) =>
      h('div', { class: 'stat' }, h('span', { class: 'stat-ico' }, icone(ic, 34)),
        h('div', { class: 'stat-txt' }, h('small', null, rot), h('strong', null, n), h('span', { class: 'stat-delta' }, delta || ' ')))));
  }

  function hero(slides) {
    if (!slides.length) {
      return h('section', { class: 'hero vazio' },
        h('div', { class: 'slide ativo' }, h('div', { class: 'hero-texto' },
          h('h1', null, 'Descubra, compartilhe e monte ', h('span', { class: 'ouro' }, 'sua lista!')),
          h('p', { class: 'hero-sinopse' }, 'Busque um filme, série, anime ou dorama e indique o primeiro título da comunidade.'),
          h('a', { class: 'btn-primario', href: '#/adicionar' }, icone('busca', 18), 'Adicionar título'))));
    }
    if (slideAtual >= slides.length) slideAtual = 0;
    const caixa = h('section', { class: 'hero', 'aria-roledescription': 'carrossel', 'aria-label': 'Destaques' });
    const pontos = [];
    const carregados = new Set();
    const badges = slides.map(() => h('span', { class: 'badge-classif', hidden: true }));
    const seps = slides.map(() => h('span', { class: 'sep', 'aria-hidden': 'true', hidden: true }, '•'));
    const fatias = slides.map((t, i) => {
      const meta = [t.ano, duracaoTitulo(t)].filter(Boolean);
      return h('div', { class: 'slide' },
        fundoImg(t, 'hero-fundo'),
        h('div', { class: 'hero-texto' },
          t.generos && t.generos.length ? h('div', { class: 'hero-tags' }, t.generos.slice(0, 4).map((g) =>
            h('a', { class: 'tag-gen', href: '#/catalogo', onclick: () => { estado.filtro.categoria = 'todos'; estado.filtro.genero = g; estado.filtro.busca = ''; } }, g))) : null,
          h('h1', null, t.nome),
          h('p', { class: 'hero-meta' },
            meta.map((x, k) => [k ? h('span', { class: 'sep', 'aria-hidden': 'true' }, '•') : null, h('span', null, x)]),
            t.nota_tmdb !== null && t.nota_tmdb !== undefined ? [meta.length ? h('span', { class: 'sep', 'aria-hidden': 'true' }, '•') : null, h('span', { class: 'nota-hero' }, '★ ' + formatarNota(t.nota_tmdb))] : null,
            seps[i], badges[i]),
          h('p', { class: 'hero-sinopse' }, t.sinopse || 'Sem sinopse cadastrada.'),
          h('div', { class: 'hero-acoes' },
            h('a', { class: 'btn-primario', href: '#/titulo/' + t.id }, icone('play', 16), 'Ver detalhes'),
            botaoMinhaLista(t, desenhar))),
        null);
    });
    function classificacao(i) {
      if (carregados.has(i)) return;
      carregados.add(i);
      detalhesTmdb(slides[i]).then((d) => {
        if (!d.classificacao || !document.contains(caixa)) return;
        const b = badges[i];
        b.textContent = d.classificacao; b.setAttribute('data-c', d.classificacao); b.hidden = false; seps[i].hidden = false;
        b.title = d.classificacao === 'L' ? 'Classificação indicativa: livre' : `Classificação indicativa: ${d.classificacao} anos`;
      }).catch(() => { /* só um enfeite */ });
    }
    function mostrar(i) {
      slideAtual = i;
      fatias.forEach((f, k) => {
        f.classList.toggle('ativo', k === i);
        f.setAttribute('aria-hidden', k === i ? 'false' : 'true');
        if (k === i) f.removeAttribute('inert'); else f.setAttribute('inert', '');
      });
      pontos.forEach((b, k) => b.classList.toggle('ligado', k === i));
      (caixa.minis || []).forEach((b, k) => { b.classList.toggle('ligado', k === i); b.setAttribute('aria-current', k === i ? 'true' : 'false'); });
      classificacao(i);
    }
    caixa.append(...fatias);
    if (slides.length > 1) {
      const minis = [];
      caixa.append(
        h('div', { class: 'hero-minis', role: 'group', 'aria-label': 'Escolher destaque' }, slides.map((t, i) => {
          const b = h('button', { type: 'button', class: 'hero-mini', 'aria-label': 'Destaque ' + (i + 1) + ': ' + t.nome, onclick: () => mostrar(i) },
            (() => { const src = seguro(tmdbTamanho(t.fundo_url, 'w300')) || seguro(t.capa_url); return src ? h('img', { src, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : null; })());
          minis.push(b); return b;
        })),
        h('div', { class: 'hero-nav' },
          h('div', { class: 'pontos-hero', 'aria-hidden': 'true' }, slides.map((_, i) => { const b = h('span'); pontos.push(b); return b; })),
          h('button', { type: 'button', class: 'hero-seta', 'aria-label': 'Anterior', onclick: () => mostrar((slideAtual + slides.length - 1) % slides.length) }, icone('voltar', 18)),
          h('button', { type: 'button', class: 'hero-seta', 'aria-label': 'Próximo', onclick: () => mostrar((slideAtual + 1) % slides.length) }, icone('seta', 18))));
      caixa.minis = minis;
    }
    mostrar(slideAtual);
    if (slides.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      timer = setInterval(() => {
        if (!ativa() || !document.contains(caixa)) { clearInterval(timer); return; }
        if (caixa.matches(':hover, :focus-within')) return;
        mostrar((slideAtual + 1) % slides.length);
      }, 8000);
    }
    return caixa;
  }

  function secaoCarrossel(ic, titulo, lista, vazio) {
    return h('section', { class: 'bloco-home' },
      h('div', { class: 'titulo-secao' },
        h('h2', null, titulo, h('span', { class: 'chevron', 'aria-hidden': 'true' }, '›')),
        h('a', { href: '#/catalogo' }, 'Ver todos')),
      lista.length ? carrossel(lista.map((t) => cartaoTitulo(t, { aoMudar: desenhar })), { rotulo: titulo }) : h('p', { class: 'suave' }, vazio));
  }

  function recentesCarrossel(recentes) {
    return secaoCarrossel('novo', 'Adicionados recentemente', recentes.slice(0, 15), 'Ainda não há títulos. Que tal adicionar o primeiro?');
  }

  /** Populares: quem mais recebeu marcações nos últimos 30 dias; se ninguém marcou nesse período, vale o histórico todo. */
  function popularesCarrossel(titulos, status) {
    const corte = Date.now() - 30 * 86400000;
    const conta = (desde) => {
      const n = {};
      status.forEach((s) => { if (!desde || new Date(s.atualizado_em || 0).getTime() >= desde) n[s.titulo_id] = (n[s.titulo_id] || 0) + 1; });
      return n;
    };
    let n = conta(corte);
    if (!Object.keys(n).length) n = conta(0);
    const lista = titulos.filter((t) => n[t.id]).sort((a, b) => n[b.id] - n[a.id] || String(b.criado_em).localeCompare(String(a.criado_em))).slice(0, 15);
    return secaoCarrossel('coracao', 'Populares recentemente', lista, 'Ninguém marcou títulos ainda.');
  }

  function atividade(titulos, status, porId, quem) {
    const eventos = [];
    status.forEach((s) => { if (s.atualizado_em && quem[s.membro_id] && porId[s.titulo_id]) eventos.push({ quando: s.atualizado_em, m: quem[s.membro_id], t: porId[s.titulo_id], txt: VERBO[s.status], cor: COR_STATUS[s.status] }); });
    titulos.forEach((t) => { if (t.criado_em && quem[t.adicionado_por]) eventos.push({ quando: t.criado_em, m: quem[t.adicionado_por], t, txt: 'indicou', cor: 'var(--ouro)' }); });
    eventos.sort((a, b) => String(b.quando).localeCompare(String(a.quando)));
    const item = (e) => h('li', null, avatar(e.m, { tamanho: 36, cor: e.cor }),
      h('div', { class: 'at-texto' }, h('span', null, h('strong', null, e.m.nome.split(' ')[0]), ' ' + e.txt + ' ', h('a', { href: '#/titulo/' + e.t.id }, e.t.nome)),
        h('span', { class: 'suave pequeno' }, haQuanto(e.quando))),
      h('a', { class: 'at-capa', href: '#/titulo/' + e.t.id, 'aria-label': e.t.nome, tabindex: '-1' }, capa(e.t)));
    // "Ver todos" abre um painel com a lista completa, em vez de esticar o card
    const abrirTodos = () => {
      const fechar = () => { fundo.classList.add('saindo'); document.removeEventListener('keydown', tecla); setTimeout(() => fundo.remove(), 180); };
      const tecla = (e) => { if (e.key === 'Escape') fechar(); };
      const fundo = h('div', { class: 'modal-fundo painel-fundo', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Atividade dos amigos', onclick: (e) => { if (e.target === fundo) fechar(); } },
        h('div', { class: 'painel-atividade' },
          h('div', { class: 'painel-topo' }, h('h2', null, h('span', { class: 'ico-ouro' }, icone('amigos', 20)), 'Atividade dos amigos'),
            h('button', { type: 'button', class: 'btn-mini', 'aria-label': 'Fechar', onclick: fechar }, icone('fechar', 16))),
          h('ul', { class: 'atividade' }, eventos.slice(0, 30).map(item))));
      document.body.append(fundo); document.addEventListener('keydown', tecla);
    };
    return h('section', { class: 'card lateral' },
      h('div', { class: 'titulo-secao' }, h('h2', null, h('span', { class: 'ico-ouro' }, icone('amigos', 20)), 'Atividade dos amigos')),
      eventos.length ? [h('ul', { class: 'atividade' }, eventos.slice(0, 4).map(item)),
        eventos.length > 4 ? h('button', { type: 'button', class: 'btn-ver-todos', onclick: abrirTodos }, 'Ver todos', h('span', { 'aria-hidden': 'true' }, '›')) : null]
        : h('p', { class: 'suave' }, 'Quando a comunidade marcar títulos, a atividade aparece aqui.'));
  }

  /** Gêneros que mais receberam marcações nos últimos 30 dias (ou no histórico, se não houve nenhuma). */
  function generosEmAlta(titulos, status) {
    const porId = Object.fromEntries(titulos.map((t) => [t.id, t]));
    const conta = (desde) => {
      const n = {};
      status.forEach((s) => {
        const t = porId[s.titulo_id];
        if (!t || (desde && new Date(s.atualizado_em || 0).getTime() < desde)) return;
        (t.generos || []).forEach((g) => { n[g] = (n[g] || 0) + 1; });
      });
      return n;
    };
    let n = conta(Date.now() - 30 * 86400000);
    if (!Object.keys(n).length) n = conta(0);
    const top = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 6);
    if (!top.length) return null;
    return h('section', { class: 'card lateral' },
      h('div', { class: 'titulo-secao' }, h('h2', null, h('span', { class: 'ico-ouro' }, icone('coracao', 20)), 'Gêneros em alta')),
      h('div', { class: 'generos-alta' }, top.map((g) => h('a', { class: 'ga-item', href: '#/catalogo', onclick: () => { estado.filtro.categoria = 'todos'; estado.filtro.genero = g; estado.filtro.busca = ''; } }, g, h('small', null, String(n[g]))))));
  }
}
