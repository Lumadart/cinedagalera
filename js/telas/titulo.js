import { h, montar, icone } from '../dom.js';
import { estado, carregarCatalogo, achaTitulo, statusDe, aplicarStatusLocal, removerStatusLocal } from '../estado.js';
import { chamar } from '../api.js';
import { statusDoTipo, casca, esqueleto, avatar, capa, fundoImg, avisar, ROTULOS, COR_STATUS, ORDEM_STATUS, formatarNota, CATEGORIAS, CATEGORIAS_POR_TIPO, duracaoTitulo, rotuloCategoria } from '../ui.js';
import { dropdown } from '../dropdown.js';
import { carregarEventos, periodoEvento } from '../eventos.js';
import { haQuanto } from '../datas.js';
import { detalhesTmdb, abrirTrailer, linkTmdb } from '../extras-titulo.js';
import { carrossel } from '../carrossel.js';
import { cartaoTitulo } from '../cartao.js';
import { botaoMinhaLista } from '../minha-lista.js';

const VERBO = { visto: 'viu', assistindo: 'está assistindo', quero_ver: 'quer ver', abandonado: 'abandonou' };
const ABAS = [['geral', 'Visão da comunidade'], ['elenco', 'Elenco e equipe'], ['info', 'Informações'], ['imagens', 'Imagens']];
let abaAtual = 'geral';
const dinheiro = (n) => 'US$ ' + n.toLocaleString('pt-BR');
const irGenero = (g) => () => { estado.filtro.categoria = 'todos'; estado.filtro.genero = g; estado.filtro.busca = ''; };

export function telaTitulo({ raiz, ativa, params }) {
  abaAtual = 'geral'; // cada título abre na visão geral
  if (estado.catalogo) {
    desenhar();
  } else {
    montar(raiz, casca('catalogo', esqueleto('lista', 4)));
    carregarCatalogo()
      .then(() => { if (ativa()) desenhar(); })
      .catch((e) => {
        if (!ativa()) return;
        montar(raiz, casca('catalogo', h('div', { class: 'estado-vazio' },
          h('p', { class: 'erro' }, e.message), h('a', { class: 'btn-sec', href: '#/catalogo' }, 'Voltar ao catálogo'))));
      });
  }

  function desenhar() {
    const t = achaTitulo(params.id);
    if (!t) {
      montar(raiz, casca('catalogo', h('div', { class: 'estado-vazio' },
        h('p', null, 'Não encontramos este título.'), h('a', { class: 'btn-sec', href: '#/catalogo' }, 'Voltar ao catálogo'))));
      return;
    }
    document.title = t.nome + ' · Cine Arkham';

    const membros = estado.catalogo.membros;
    const quem = Object.fromEntries(membros.map((m) => [m.id, m]));
    const linhas = estado.catalogo.status.filter((s) => s.titulo_id === t.id && quem[s.membro_id]);
    const meu = statusDe(estado.membro.id, t.id);
    const notas = linhas.filter((s) => s.status !== 'quero_ver' && s.nota !== null && s.nota !== undefined).map((s) => s.nota);
    const media = notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null;
    const contagem = { visto: 0, assistindo: 0, quero_ver: 0, abandonado: 0 };
    linhas.forEach((s) => { contagem[s.status] += 1; });

    // ---------- espaços que a ficha do TMDB preenche quando chega ----------
    const sk = (cls = '') => h('span', { class: 'sk-texto ' + cls });
    const altSlot = h('div', { class: 'tit-alt-slot' }, alternativos(t, ''));
    const classifSlot = h('span', { class: 'badge-classif', hidden: true });
    const sepClassif = h('span', { class: 'sep', 'aria-hidden': 'true', hidden: true }, '•');
    const notasSlot = h('div', { class: 'tp-notas' });
    const trailerSlot = h('span', { class: 'trailer-slot' }, h('span', { class: 'sk-botao' }));
    const elencoLinha = h('p', { class: 'tp-elenco-linha', hidden: true });
    const ondeBox = h('div', { class: 'tp-onde' }, sk('larga'));
    const infoLista = h('div', { class: 'info-grade' });
    const abaBox = h('div', { class: 'tp-aba-corpo' });
    const relacionadosBox = h('section', { class: 'bloco-home tp-relacionados', hidden: true });
    let gradeEl = null;
    let d = null; // ficha do TMDB (quando chega)
    let eventosDoTitulo = [];

    const nota = (rotulo, valor, href, titulo) => {
      const cont = [h('span', { class: 'nt-rot' }, rotulo), h('strong', null, valor)];
      return href ? h('a', { class: 'nt', href, target: '_blank', rel: 'noopener noreferrer', title: titulo }, cont) : h('span', { class: 'nt', title: titulo }, cont);
    };
    function pintarNotas() {
      const itens = [];
      if (t.nota_tmdb !== null && t.nota_tmdb !== undefined) {
        const a = linkTmdb(t, '');
        itens.push(nota('TMDB', formatarNota(t.nota_tmdb), a ? a.href : null, 'Nota no TMDB' + (d && d.votos ? ` (${d.votos.toLocaleString('pt-BR')} votos)` : '')));
      }
      const x = d && d.notas_externas;
      if (x && x.imdb) itens.push(nota('IMDb', formatarNota(x.imdb), d.imdb_id ? `https://www.imdb.com/title/${d.imdb_id}/` : null, 'Nota no IMDb'));
      if (x && x.rotten) itens.push(nota('Rotten Tomatoes', x.rotten + '%', null, 'Crítica no Rotten Tomatoes'));
      if (media !== null) itens.push(nota('Cine Arkham', formatarNota(media), null, `Média da comunidade (${notas.length} ${notas.length === 1 ? 'nota' : 'notas'})`));
      montar(notasSlot, itens);
      notasSlot.hidden = !itens.length;
    }
    pintarNotas();

    function pintarInfo() {
      const c = (d && d.curiosidades) || {};
      const item = (ic, rot, val) => (val ? h('div', { class: 'info-item' }, h('span', { class: 'info-ico' }, icone(ic, 18)), h('div', null, h('small', null, rot), h('strong', null, val))) : null);
      const fmt = (iso) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR') : '');
      montar(infoLista,
        item('grade', 'Categoria', rotuloCategoria(t)),
        item('calendario', 'Lançamento', d ? fmt(d.lancamento) : (t.ano ? String(t.ano) : '')),
        item('camera', t.tipo === 'filme' ? 'Direção' : 'Criação', d && d.direcao.join(', ')),
        item('editar', 'Roteiro', d && d.roteiro.join(', ')),
        item('relogio', 'Situação', c.situacao),
        item('olho', 'Emissora', c.emissoras && c.emissoras.join(', ')),
        item('globo', 'País', d && d.pais.join(', ')),
        item('musical', 'Idioma original', d && d.idioma ? d.idioma.toUpperCase() : ''),
        item('etiqueta', 'Distribuição', d && d.produtoras.join(', ')),
        null);
    }
    pintarInfo();

    function pintarOnde() {
      const o = d && d.onde_assistir;
      const grupo = (rot, lista) => (lista && lista.length ? h('div', { class: 'onde-grupo' }, h('small', null, rot),
        h('div', { class: 'onde-logos' }, lista.map((p) => (p.logo ? h('img', { src: p.logo, alt: p.nome, title: p.nome, loading: 'lazy', referrerpolicy: 'no-referrer' }) : h('span', { class: 'onde-nome' }, p.nome))))) : null);
      const grupos = o ? [grupo('Assinatura', o.assinatura), grupo('Aluguel', o.aluguel), grupo('Compra', o.compra)].filter(Boolean) : [];
      montar(ondeBox, grupos.length ? [grupos, h('small', { class: 'suave pequeno' }, 'Disponibilidade no Brasil · dados de JustWatch via TMDB')]
        : h('p', { class: 'suave' }, 'Nenhum serviço de streaming encontrado no Brasil.'));
    }

    // ---------- abas ----------
    const animar = (el) => { if (!el) return; el.classList.remove('aba-entra'); void el.offsetWidth; el.classList.add('aba-entra'); };
    function pintarAba(porClique) {
      const lista = h('div', { class: 'tp-abas', role: 'tablist' }, ABAS.map(([k, nomeAba]) =>
        h('button', { type: 'button', role: 'tab', class: 'tp-aba' + (abaAtual === k ? ' ligado' : ''), 'aria-selected': String(abaAtual === k), onclick: () => { if (abaAtual !== k) { abaAtual = k; pintarAba(true); } } }, nomeAba)));
      const painel = abaAtual === 'geral' ? null : h('div', { class: 'tp-aba-painel', role: 'tabpanel' }, conteudoAba(abaAtual));
      abaBox.replaceChildren(...[lista, painel].filter(Boolean));
      if (gradeEl) { gradeEl.hidden = abaAtual !== 'geral'; relacionadosBox.hidden = abaAtual !== 'geral' || !relacionadosBox.childElementCount; }
      if (porClique) { if (painel) animar(painel); else { animar(gradeEl); animar(relacionadosBox); } }
    }
    function conteudoAba(k) {
      if (!d) return h('div', { class: 'tp-carregando' }, sk('larga'), sk(), sk('larga'));
      if (k === 'elenco') {
        const el = (d.elenco_completo || []).slice(0, 10), eq = (d.equipe || []).slice(0, 10);
        const pessoa = (p, sub) => h('li', { class: 'pessoa' },
          p.foto ? h('img', { src: p.foto, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : h('span', { class: 'pessoa-sem' }, p.nome.slice(0, 1)),
          h('strong', null, p.nome), h('small', null, sub || ''));
        const grade = (lista, sub) => h('ul', { class: 'pessoas-grade' }, lista.map((p) => pessoa(p, sub(p))));
        const tmdb = linkTmdb(t, 'Veja mais no TMDB ↗');
        if (tmdb) tmdb.href = tmdb.href.replace('?language', '/cast?language');
        return [
          el.length ? [h('h3', null, 'Elenco'), grade(el, (p) => p.personagem)] : null,
          eq.length ? [h('h3', null, 'Equipe'), grade(eq, (p) => p.cargo)] : null,
          !el.length && !eq.length ? h('p', { class: 'suave' }, 'O TMDB ainda não tem elenco e equipe para este título.') : null,
          tmdb ? h('p', { class: 'mais-tmdb' }, tmdb) : null
        ];
      }
      if (k === 'info') {
        const c = d.curiosidades || {};
        const compacto = (n) => 'US$ ' + n.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
        const tile = (ic, rot, val, dica) => (val ? h('div', { class: 'num-tile', title: dica || null }, h('span', { class: 'info-ico' }, icone(ic, 18)), h('strong', null, val), h('small', null, rot)) : null);
        const retorno = c.orcamento && c.bilheteria ? '×' + (c.bilheteria / c.orcamento).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '';
        const tiles = t.tipo === 'filme'
          ? [tile('dinheiro', 'Orçamento', c.orcamento ? compacto(c.orcamento) : '', c.orcamento ? dinheiro(c.orcamento) : ''),
            tile('dinheiro', 'Bilheteria', c.bilheteria ? compacto(c.bilheteria) : '', c.bilheteria ? dinheiro(c.bilheteria) : ''),
            tile('estrela', 'Retorno sobre o orçamento', retorno)]
          : [tile('miniserie', c.temporadas === 1 ? 'Temporada' : 'Temporadas', c.temporadas ? String(c.temporadas) : ''),
            tile('grade', 'Episódios', c.episodios ? String(c.episodios) : ''),
            tile('estrela', 'Votos no TMDB', d.votos ? d.votos.toLocaleString('pt-BR') : '')];
        const links = [linkTmdb(t, 'Ver no TMDB ↗'), d.imdb_id ? h('a', { class: 'btn-sec', href: `https://www.imdb.com/title/${d.imdb_id}/`, target: '_blank', rel: 'noopener noreferrer' }, 'Ver no IMDb ↗') : null].filter(Boolean);
        links.forEach((l) => { l.classList.add('btn-sec'); });
        return h('div', { class: 'info-aba' },
          c.tagline ? h('blockquote', { class: 'tp-tagline' }, '“' + c.tagline + '”') : null,
          h('div', { class: 'info-layout' },
            h('section', { class: 'info-bloco' }, h('h3', null, 'Ficha técnica'), infoLista),
            h('div', { class: 'info-lado' },
              tiles.some(Boolean) ? h('section', { class: 'info-bloco' }, h('h3', null, t.tipo === 'filme' ? 'Em números' : 'A série em números'), h('div', { class: 'num-tiles' }, tiles)) : null,
              h('section', { class: 'info-bloco' }, h('h3', null, 'Quem indicou'), indicacao(t)))),
          c.palavras && c.palavras.length ? h('section', { class: 'info-bloco' }, h('h3', null, 'Palavras-chave'), h('div', { class: 'tp-tags' }, c.palavras.map((p) => h('span', { class: 'tag-gen estatica' }, p)))) : null,
          links.length ? h('div', { class: 'info-links' }, links) : null);
      }
      if (k === 'imagens') {
        const im = (d.imagens || []).slice(0, 14);
        return im.length ? h('div', { class: 'imagens-grade' }, im.map((x) => h('button', { type: 'button', class: 'imagem-mini', 'aria-label': 'Ampliar imagem', onclick: () => ampliar(x.grande) },
          h('img', { src: x.mini, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' })))) : h('p', { class: 'suave' }, 'Sem imagens no TMDB para este título.');
      }
      // visão geral
      const eq = (d.equipe || []).filter((p) => /Director|Writer|Screenplay|Creator|Producer|Composer|Music|Photography|Editor/i.test(p.cargo)).slice(0, 8);
      return [
        h('p', { class: 'tp-sinopse-cheia' }, t.sinopse || 'Sem sinopse disponível.'),
        d.direcao.length || d.roteiro.length ? h('div', { class: 'fatos' },
          d.direcao.length ? h('div', { class: 'fato' }, h('small', null, t.tipo === 'filme' ? 'Direção' : 'Criação'), h('strong', null, d.direcao.join(', '))) : null,
          d.roteiro.length ? h('div', { class: 'fato' }, h('small', null, 'Roteiro'), h('strong', null, d.roteiro.join(', '))) : null) : null,
        eq.length ? h('p', { class: 'suave pequeno' }, 'Também na equipe: ' + eq.map((p) => `${p.nome} (${p.cargo})`).join(' · ')) : null
      ];
    }
    function ampliar(src) {
      const fechar = () => { f.remove(); document.removeEventListener('keydown', tecla); };
      const tecla = (e) => { if (e.key === 'Escape') fechar(); };
      const f = h('div', { class: 'modal-trailer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Imagem ampliada', onclick: fechar },
        h('div', { class: 'modal-trailer-caixa' }, h('button', { type: 'button', class: 'modal-trailer-fechar', 'aria-label': 'Fechar', onclick: fechar }, icone('fechar', 22)),
          h('img', { class: 'imagem-grande', src: src, alt: '', referrerpolicy: 'no-referrer' })));
      document.body.append(f); document.addEventListener('keydown', tecla);
    }
    pintarAba();

    /** Relacionados: o que o TMDB recomenda para este título e já está no catálogo, ou o que tem 2+ gêneros em comum
     *  (1 gênero só conta se a categoria for a mesma). Quem pontua mais aparece primeiro. */
    function pintarRelacionados() {
      const recs = new Set(((d && d.recomendados) || []).map((r) => String(r.tmdb_id)));
      const gs = new Set(t.generos);
      const pontuados = estado.catalogo.titulos.filter((x) => x.id !== t.id).map((x) => {
        const comuns = x.generos.filter((g) => gs.has(g)).length;
        const rec = recs.has(String(x.tmdb_id)) && x.tipo === t.tipo;
        const mesmaCat = x.categoria === t.categoria;
        const serve = rec || (comuns > 0 && comuns >= Math.min(2, gs.size) && (comuns >= 2 || mesmaCat));
        const pontos = (rec ? 10 : 0) + comuns * 2 + (mesmaCat ? 1 : 0) + (x.ano && t.ano && Math.abs(x.ano - t.ano) <= 10 ? 1 : 0);
        return { x, serve, pontos };
      }).filter((o) => o.serve).sort((a, b) => b.pontos - a.pontos || (b.x.nota_tmdb || 0) - (a.x.nota_tmdb || 0));
      const final = pontuados.slice(0, 15).map((o) => o.x);
      relacionadosBox.hidden = !final.length || abaAtual !== 'geral';
      montar(relacionadosBox,
        h('div', { class: 'titulo-secao' }, h('h2', null, h('span', { class: 'ico-ouro' }, icone('grade', 20)), 'Títulos relacionados')),
        final.length ? carrossel(final.map((x) => cartaoTitulo(x, { aoMudar: desenhar })), { rotulo: 'Títulos relacionados' }) : null);
    }
    pintarRelacionados();

    // ---------- exibição / eventos / ficha ----------
    const exibSlot = h('p', { class: 'tit-exibido', hidden: true });
    const eventosBox = h('div', { class: 'tp-eventos' });
    /** Só o que não aparece em "Quem assistiu": indicação, notas e críticas, e eventos com o título. */
    function pintarAtividades() {
      const itens = [];
      const indicador = quem[t.adicionado_por];
      if (indicador && t.criado_em) itens.push({ quando: t.criado_em, ic: 'mais', node: h('span', null, h('strong', null, indicador.nome.split(' ')[0]), ' indicou este título') });
      linhas.forEach((s) => {
        const temNota = s.status !== 'quero_ver' && s.nota !== null && s.nota !== undefined;
        if (!s.atualizado_em || (!temNota && !s.comentario)) return;
        const m = quem[s.membro_id];
        itens.push({ quando: s.atualizado_em, ic: s.comentario ? 'comentario' : 'estrela',
          node: h('span', null, h('strong', null, m.nome.split(' ')[0]), temNota ? ' deu nota ' : ' comentou', temNota ? h('b', { class: 'ouro' }, formatarNota(s.nota)) : null, temNota && s.comentario ? ' e comentou' : '') });
      });
      eventosDoTitulo.forEach((e) => itens.push({ quando: e.inicio, ic: 'calendario',
        node: h('span', null, 'Na programação de ', h('a', { href: '#/evento/' + e.id }, e.nome)), sub: periodoEvento(e) }));
      itens.sort((a, b) => String(b.quando).localeCompare(String(a.quando)));
      montar(eventosBox, itens.length ? h('ul', { class: 'tp-feed' }, itens.slice(0, 7).map((i) =>
        h('li', null, h('span', { class: 'tp-feed-ico' }, icone(i.ic, 15)),
          h('div', null, i.node, h('small', { class: 'suave' }, i.sub || haQuanto(i.quando))))))
        : h('p', { class: 'suave' }, 'Nada por aqui ainda. Notas, críticas e eventos com este título aparecem aqui.'));
    }
    pintarAtividades();
    const mostrarExibicao = (quando, evento) => {
      const data = new Date(quando).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
      exibSlot.textContent = '';
      exibSlot.append(icone('check', 16), 'Exibido em: ', evento ? h('a', { href: '#/evento/' + evento.id, title: evento.nome }, data) : h('span', null, data));
      exibSlot.hidden = false;
    };
    if (t.exibido_em) mostrarExibicao(t.exibido_em, null);
    carregarEventos().then((r) => {
      if (!ativa()) return;
      eventosDoTitulo = r.eventos.filter((e) => (e.titulos || []).includes(t.id));
      pintarAtividades();
      const passados = eventosDoTitulo.filter((e) => new Date(e.inicio).getTime() <= Date.now()).sort((a, b) => b.inicio.localeCompare(a.inicio))[0];
      if (passados && !(t.exibido_em && t.exibido_em > passados.inicio)) mostrarExibicao(passados.inicio, passados);
    }).catch(() => { /* informação extra */ });

    detalhesTmdb(t).then((r) => {
      if (!ativa()) return;
      d = r;
      montar(altSlot, alternativos(t, d.titulo_en));
      if (d.classificacao) {
        classifSlot.setAttribute('data-c', d.classificacao);
        classifSlot.title = d.classificacao === 'L' ? 'Classificação indicativa: livre' : `Classificação indicativa: ${d.classificacao} anos`;
        classifSlot.textContent = d.classificacao; classifSlot.hidden = false; sepClassif.hidden = false;
      }
      trailerSlot.textContent = '';
      if (d.trailer) {
        trailerSlot.append(h('button', { type: 'button', class: 'btn-primario', onclick: () => abrirTrailer(d.trailer) }, icone('play', 16), 'Trailer'));
      }
      if (d.elenco && d.elenco.length) { elencoLinha.textContent = ''; elencoLinha.append(h('strong', null, 'Elenco: '), d.elenco.join(', ')); elencoLinha.hidden = false; }
      pintarNotas(); pintarInfo(); pintarOnde(); pintarAba(); pintarRelacionados();
    }).catch(() => { /* a ficha é um bônus */
      trailerSlot.textContent = ''; d = { elenco_completo: [], equipe: [], imagens: [], direcao: [], roteiro: [], pais: [], produtoras: [], recomendados: [], onde_assistir: null, curiosidades: {} };
      pintarOnde(); pintarAba();
    });

    const conteudo = h('div', { class: 'pagina-titulo' },
      h('a', { class: 'voltar', href: '#/catalogo' }, icone('voltar', 18), 'Voltar ao catálogo'),
      h('section', { class: 'tp-hero' },
        fundoImg(t, 'tp-fundo'),
        h('div', { class: 'tp-topo' },
          h('div', { class: 'tit-capa' }, capa(t, true)),
          h('div', { class: 'tp-info' },
            t.generos.length ? h('div', { class: 'hero-tags' }, t.generos.map((g, k) => [k ? h('span', { class: 'tag-ponto', 'aria-hidden': 'true' }, '•') : null, h('a', { href: '#/catalogo', onclick: irGenero(g) }, g)])) : null,
            h('h1', null, t.nome),
            altSlot,
            h('p', { class: 'tp-meta' }, ...metaLinha(t), sepClassif, classifSlot),
            notasSlot,
            h('p', { class: 'tp-sinopse' }, t.sinopse || 'Sem sinopse disponível.'),
            elencoLinha,
            h('div', { class: 'tit-acoes' }, trailerSlot, botaoMinhaLista(t, desenhar), exibSlot)
          )
        )
      ),
      abaBox,
      gradeEl = h('div', { class: 'tp-grade' },
        h('div', { class: 'tp-esq' },
          h('section', { class: 'card' }, h('h2', { class: 'mini' }, 'Onde assistir'), ondeBox),
          resumoComunidade(media, notas, contagem)),
        h('div', { class: 'tp-cen' },
          h('section', { class: 'card' }, h('h2', { class: 'mini' }, 'Quem assistiu'), quemAssistiu(linhas, quem)),
          h('section', { class: 'card' }, h('h2', { class: 'mini' }, 'Atividades relacionadas'), eventosBox)),
        h('div', { class: 'tp-dir' }, painelMeu(t, meu)),
        h('div', { class: 'tp-aval' }, painelGrupo(t, linhas, membros, contagem))
      ),
      relacionadosBox
    );
    montar(raiz, casca('catalogo', conteudo));
    pintarAba();
  }

  /** Média da comunidade + distribuição em estrelas e quantos querem ver / assistiram. */
  function resumoComunidade(media, notas, contagem) {
    const balde = [0, 0, 0, 0, 0];
    notas.forEach((n) => { balde[Math.min(5, Math.max(1, Math.ceil(n / 2))) - 1] += 1; });
    const topo = Math.max(1, ...balde);
    const numero = (n, rotulo, cor) => h('div', { class: 'resumo-num' }, h('strong', { style: cor ? { color: cor } : null }, String(n)), h('span', null, rotulo));
    return h('section', { class: 'card tp-comunidade', 'aria-label': 'Avaliação da comunidade' },
      h('h2', { class: 'mini' }, 'Avaliações da comunidade'),
      media !== null ? h('div', { class: 'resumo-grande' }, h('strong', null, formatarNota(media)), h('span', { class: 'estrelas' }, '★'.repeat(Math.round(media / 2)) + '☆'.repeat(5 - Math.round(media / 2))),
        h('span', { class: 'suave pequeno' }, `${notas.length} ${notas.length === 1 ? 'avaliação' : 'avaliações'}`))
        : h('p', { class: 'suave' }, 'Ninguém avaliou ainda. Seja a primeira pessoa!'),
      h('ul', { class: 'resumo-barras', 'aria-label': 'Distribuição das notas' }, [5, 4, 3, 2, 1].map((e) => h('li', null,
        h('span', null, e + ' ', h('span', { class: 'estrelas' }, '★')),
        h('span', { class: 'barra-fina' }, h('span', { style: { width: (balde[e - 1] / topo * 100) + '%' } })),
        h('b', null, notas.length ? Math.round(balde[e - 1] / notas.length * 100) + '%' : '—')))),
      h('div', { class: 'resumo-contagens' },
        numero(contagem.quero_ver, 'querem ver', COR_STATUS.quero_ver),
        numero(contagem.assistindo, 'assistindo', COR_STATUS.assistindo),
        numero(contagem.visto, 'assistiram', COR_STATUS.visto),
        numero(contagem.abandonado, 'abandonaram', COR_STATUS.abandonado)),
      h('button', { type: 'button', class: 'btn-sec', onclick: () => { const c = document.getElementById('comentario'); const f = c && c.closest('form'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, icone('estrela', 16), 'Avaliar título'));
  }

  /** Quem viu, quem está vendo e quem quer ver, em grupos. */
  function quemAssistiu(linhas, quem) {
    const grupos = [['visto', 'Assistiram'], ['assistindo', 'Assistindo'], ['quero_ver', 'Querem ver'], ['abandonado', 'Abandonaram']]
      .map(([k, rot]) => [k, rot, linhas.filter((s) => s.status === k)]).filter(([, , l]) => l.length);
    if (!grupos.length) return h('p', { class: 'suave' }, 'Ninguém marcou este título ainda.');
    return h('div', { class: 'quem-grupos' }, grupos.map(([k, rot, l]) => h('div', { class: 'quem-grupo' },
      h('small', { style: { color: COR_STATUS[k] } }, `${rot} · ${l.length}`),
      h('ul', { class: 'quem-lista' }, l.map((s) => h('li', { title: quem[s.membro_id].nome }, h('a', { href: '#/perfil/' + s.membro_id, class: 'quem-item' }, avatar(quem[s.membro_id], { tamanho: 38, cor: COR_STATUS[k] }),
        h('span', null, quem[s.membro_id].nome.split(' ')[0]), s.nota !== null && s.nota !== undefined && k !== 'quero_ver' ? h('b', null, '★ ' + formatarNota(s.nota)) : null)))))));
  }

  /** Abaixo do nome: o título em inglês e, se for outro idioma, o título original (sem repetir o nome principal). */
  function alternativos(t, en) {
    const vistos = new Set([t.nome.trim().toLowerCase()]);
    const nomes = [en, t.titulo_original].filter((n) => {
      const k = String(n || '').trim().toLowerCase();
      if (!k || vistos.has(k)) return false;
      vistos.add(k); return true;
    });
    return nomes.length ? h('div', { class: 'tit-alt' }, nomes.map((n) => h('span', { class: 'alt' }, n))) : null;
  }

  /** Ano • duração (a classificação entra logo depois, pequena). */
  function metaLinha(t) {
    const itens = [t.ano, duracaoTitulo(t)].filter(Boolean).map((x) => h('span', null, String(x)));
    return itens.flatMap((x, i) => (i ? [h('span', { class: 'sep', 'aria-hidden': 'true' }, '•'), x] : [x]));
  }

  function indicacao(t) {
    const quem = estado.catalogo.membros.find((m) => m.id === t.adicionado_por);
    const pode = t.adicionado_por === estado.membro.id || estado.membro.admin;
    return h('div', { class: 'indicacao' },
      h('small', null, 'Indicado por'),
      h('div', { class: 'indicador' },
        quem ? avatar(quem, { tamanho: 36 }) : null,
        h('div', { class: 'indicador-texto' },
          h('strong', null, quem ? quem.nome : '—'),
          t.recado ? h('em', null, '“' + t.recado + '”') : null),
        pode ? h('button', { type: 'button', class: 'btn-mini', title: 'Editar categoria e recado', 'aria-label': 'Editar categoria e recado',
          onclick: (e) => { editarTitulo(e.currentTarget.closest('.indicacao'), t); } }, icone('editar', 14)) : null
      )
    );
  }

  function editarTitulo(caixa, t) {
    const cat = dropdown({ id: 'edit-cat', rotulo: 'Categoria', valor: t.categoria, opcoes: CATEGORIAS_POR_TIPO[t.tipo].map((c) => [c, CATEGORIAS[c]]) });
    const rec = h('input', { id: 'edit-recado', maxlength: '200', value: t.recado, placeholder: 'Recado (opcional)' });
    const erro = h('p', { class: 'erro', role: 'alert' });
    montar(caixa, h('form', {
      class: 'edita', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        try {
          const d = await chamar('atualizar_titulo', { titulo_id: t.id, categoria: cat.value, recado: rec.value.trim() });
          Object.assign(achaTitulo(t.id), d.titulo);
          avisar('Título atualizado.'); desenhar();
        } catch (err) { erro.textContent = err.message; }
      }
    }, h('label', { for: 'edit-cat' }, 'Categoria', cat), h('label', { for: 'edit-recado' }, 'Recado', rec), erro,
      h('div', { class: 'linha-botoes' }, h('button', { type: 'submit', class: 'btn-primario' }, 'Salvar'),
        h('button', { type: 'button', class: 'btn-sec', onclick: desenhar }, 'Cancelar'))));
  }

  /** Avaliações da comunidade: um cartão por pessoa (status, estrelas, nota, andamento e crítica), com filtro por status. */
  function painelGrupo(t, linhas, membros, contagem) {
    const porMembro = Object.fromEntries(linhas.map((s) => [s.membro_id, s]));
    const marcaram = membros.filter((m) => porMembro[m.id]).sort((a, b) =>
      (porMembro[b.id].comentario ? 1 : 0) - (porMembro[a.id].comentario ? 1 : 0) ||
      ORDEM_STATUS[porMembro[a.id].status] - ORDEM_STATUS[porMembro[b.id].status] || a.nome.localeCompare(b.nome, 'pt-BR'));
    let filtro = 'todos';

    const estrelasTexto = (n) => { const c = Math.round(n / 2); return '★'.repeat(c) + '☆'.repeat(5 - c); };

    const cartaoMembro = (m) => {
      const s = porMembro[m.id];
      const cor = COR_STATUS[s.status];
      const prog = t.tipo !== 'filme' && s.temporada_atual && s.episodio_atual ? `Temporada ${s.temporada_atual} · episódio ${s.episodio_atual}` : '';
      const moderar = s.comentario && estado.membro.admin && m.id !== estado.membro.id ? h('button', { type: 'button', class: 'link-discreto', onclick: async (e) => {
        if (!confirm('Apagar este comentário? A nota é mantida.')) return;
        try {
          await chamar('admin_limpar_comentario', { titulo_id: t.id, membro_id: m.id });
          s.comentario = ''; const q = e.target.parentElement.querySelector('.av-critica'); if (q) q.remove(); e.target.remove(); avisar('Comentário apagado.');
        } catch (err) { avisar(err.message, 'erro'); }
      } }, 'Apagar comentário (moderação)') : null;
      return h('li', { class: 'av-card', style: { '--cor': cor } },
        h('div', { class: 'av-topo' },
          avatar(m, { tamanho: 46, cor }),
          h('div', { class: 'av-quem' },
            h('strong', null, m.nome + (m.id === estado.membro.id ? ' (você)' : '')),
            h('span', { class: 'pill-status', style: { color: cor, borderColor: cor } }, ROTULOS[s.status])),
          s.nota !== null ? h('div', { class: 'av-nota', title: 'Nota de 0 a 10' },
            h('span', { class: 'estrelas' }, estrelasTexto(s.nota)), h('strong', null, formatarNota(s.nota))) : null),
        prog ? h('p', { class: 'av-prog' }, icone('play', 13), prog) : null,
        s.comentario ? h('blockquote', { class: 'av-critica' }, s.comentario) : null,
        moderar);
    };

    const lista = h('ul', { class: 'av-lista' });
    const filtros = h('div', { class: 'av-filtros', role: 'group', 'aria-label': 'Filtrar avaliações' });
    function pintar() {
      const vistos = marcaram.filter((m) => filtro === 'todos' || porMembro[m.id].status === filtro);
      montar(lista, vistos.map(cartaoMembro));
      montar(filtros, [['todos', 'Todos', marcaram.length], ...['visto', 'assistindo', 'quero_ver', 'abandonado'].map((k) => [k, ROTULOS[k], contagem[k]])]
        .filter(([k, , n]) => n > 0 && (k === 'todos' || marcaram.length > 1))
        .map(([k, rotulo, n]) => h('button', { type: 'button', class: 'av-filtro' + (filtro === k ? ' ligado' : ''), 'aria-pressed': String(filtro === k),
          onclick: () => { filtro = k; pintar(); } }, rotulo, h('span', { class: 'n' }, String(n)))));
      if (marcaram.length < 2) filtros.hidden = true;
    }
    pintar();

    const vazio = h('div', { class: 'av-vazio' },
      h('span', { class: 'av-vazio-ico' }, icone('estrela', 30)),
      h('strong', null, 'Ninguém avaliou ainda'),
      h('p', { class: 'suave' }, 'Marque como você está e deixe sua nota e sua crítica. Elas aparecem aqui para toda a comunidade.'),
      h('button', { type: 'button', class: 'btn-primario', onclick: () => {
        const campo = document.getElementById('comentario');
        const painel = campo && campo.closest('form');
        if (painel) painel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } }, 'Avaliar agora'));

    return h('div', { class: 'grupo-painel' },
      h('div', { class: 'grupo-topo' },
        h('h2', null, h('span', { class: 'ico-ouro' }, icone('estrela', 20)), 'Avaliações da comunidade'),
        h('span', { class: 'suave av-contagem' }, `${linhas.length} de ${membros.length} já marcaram`)),
      marcaram.length ? [filtros, lista] : vazio
    );
  }

  function painelMeu(t, meu) {
    let escolhido = meu ? meu.status : null;
    const botoes = {};
    const erro = h('p', { class: 'erro', role: 'alert' });
    const serie = t.tipo === 'serie';

    const campo = (id, valor, props = {}) => h('input', { id, type: 'number', inputmode: 'numeric', value: valor === null || valor === undefined ? '' : valor, ...props });
    // Temporadas e episódios já vêm prontos para escolher (o TMDB informa quantos episódios cada temporada tem).
    let eps = {}; // { 1: 10, 2: 8, … }
    const nTemps = () => Math.max(Number(t.temporadas) || 1, Object.keys(eps).length, meu && meu.temporada_atual ? Number(meu.temporada_atual) : 1);
    const nEps = (tp) => eps[tp] || Math.max(Math.ceil((Number(t.episodios) || 24) / (Number(t.temporadas) || 1)), meu && Number(meu.temporada_atual) === tp ? Number(meu.episodio_atual) || 0 : 0);
    const opTemps = () => [['', '—'], ...Array.from({ length: nTemps() }, (_, i) => [String(i + 1), 'Temporada ' + (i + 1)])];
    const opEps = (tp) => [['', '—'], ...Array.from({ length: tp ? nEps(Number(tp)) : 0 }, (_, i) => [String(i + 1), 'Episódio ' + (i + 1)])];
    const temporada = serie ? dropdown({ id: 'temporada', rotulo: 'Temporada', valor: meu && meu.temporada_atual ? String(meu.temporada_atual) : '', opcoes: opTemps() }) : null;
    const episodio = serie ? dropdown({ id: 'episodio', rotulo: 'Episódio', valor: meu && meu.episodio_atual ? String(meu.episodio_atual) : '', opcoes: opEps(temporada.value) }) : null;
    if (serie) {
      temporada.addEventListener('change', () => { episodio.definirOpcoes(opEps(temporada.value)); episodio.value = temporada.value ? '1' : ''; });
      detalhesTmdb(t).then((d) => {
        (d.temporadas_info || []).forEach((x) => { eps[x.numero] = x.episodios; });
        const tp = temporada.value, ep = episodio.value;
        temporada.definirOpcoes(opTemps()); temporada.value = tp;
        episodio.definirOpcoes(opEps(tp)); episodio.value = ep;
      }).catch(() => { /* ficam as listas estimadas */ });
    }
    const nota = campo('nota', meu && meu.nota, { min: '0', max: '10', step: '0.5', inputmode: 'decimal' });
    const avisoNota = h('p', { class: 'suave pequeno', hidden: true }, 'Você pode dar nota depois de marcar como visto' + (t.tipo === 'filme' ? '.' : ', assistindo ou abandonado.'));
    const comentario = h('textarea', { id: 'comentario', rows: '4', maxlength: '1000', placeholder: 'O que você achou?' }, meu ? meu.comentario : '');

    function marcar(status) {
      escolhido = status;
      Object.entries(botoes).forEach(([k, b]) => {
        const ligado = k === status;
        b.setAttribute('aria-pressed', ligado ? 'true' : 'false');
        b.classList.toggle('ligado', ligado);
        b.style.borderColor = ligado ? COR_STATUS[k] : '';
        b.style.background = ligado ? COR_STATUS[k] : '';
      });
      const pode = status === 'assistindo' || status === 'visto' || status === 'abandonado';
      nota.disabled = !pode;
      if (!pode) nota.value = '';
      nota.dispatchEvent(new Event('input'));
      avisoNota.hidden = pode;
    }

    const grupoStatus = h('div', { class: 'grupo-chips' }, statusDoTipo(t.tipo, meu && meu.status).map((st) => {
      botoes[st] = h('button', { type: 'button', class: 'chip-status', 'aria-pressed': 'false', onclick: () => marcar(st) }, ROTULOS[st]);
      return botoes[st];
    }));

    const proximo = serie ? h('button', {
      type: 'button', class: 'btn-sec',
      onclick: () => {
        let tp = parseInt(temporada.value, 10), ep = parseInt(episodio.value, 10);
        if (!tp || !ep) { tp = 1; ep = 1; }
        else if (ep + 1 > nEps(tp) && tp < nTemps()) { tp += 1; ep = 1; }   // acabou a temporada: segue para a próxima
        else ep += 1;
        temporada.value = String(tp);
        episodio.definirOpcoes(opEps(String(tp))); episodio.value = String(ep);
        if (escolhido !== 'visto') marcar('assistindo');
      }
    }, '+1') : null;

    const salvar = h('button', { type: 'submit', class: 'btn-primario cheio' }, 'Salvar');

    const form = h('form', {
      class: 'painel painel-discreto', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        erro.textContent = '';
        if (!escolhido) { erro.textContent = 'Escolha um status antes de salvar.'; return; }
        const n = nota.value.trim() === '' ? '' : Number(String(nota.value).replace(',', '.'));
        if (n !== '' && (!isFinite(n) || n < 0 || n > 10)) { erro.textContent = 'A nota vai de 0 a 10.'; return; }
        const dados = { titulo_id: t.id, status: escolhido, nota: n, comentario: comentario.value.trim() };
        if (serie) {
          dados.temporada_atual = temporada.value.trim() === '' ? '' : Number(temporada.value);
          dados.episodio_atual = episodio.value.trim() === '' ? '' : Number(episodio.value);
        }
        salvar.disabled = true; salvar.classList.add('salvando'); salvar.textContent = 'Salvando…';
        try {
          await chamar('marcar_status', dados);
          aplicarStatusLocal(estado.membro.id, t.id, {
            status: escolhido, nota: n === '' ? null : n, comentario: dados.comentario,
            temporada_atual: serie && dados.temporada_atual !== '' ? dados.temporada_atual : null,
            episodio_atual: serie && dados.episodio_atual !== '' ? dados.episodio_atual : null,
            visto_em: escolhido === 'visto' ? ((meu && meu.visto_em) || new Date().toISOString()) : ''
          });
          avisar('Salvo!');
          desenhar();
        } catch (err) {
          erro.textContent = err.message;
          salvar.disabled = false; salvar.classList.remove('salvando'); salvar.textContent = 'Salvar';
        }
      }
    },
      h('h2', { class: 'mini' }, 'Meus dados'),
      h('div', { class: 'bloco' }, h('p', { class: 'rotulo' }, 'Status'), grupoStatus),
      serie ? h('div', { class: 'bloco' },
        h('p', { class: 'rotulo' }, 'Andamento'),
        h('div', { class: 'linha-campos' },
          h('label', { for: 'temporada' }, 'Temporada', temporada),
          h('label', { for: 'episodio' }, 'Episódio', episodio)
        ),
        proximo,
        h('p', { class: 'suave pequeno' }, 'O +1 avança um episódio e, no fim da temporada, passa para a próxima.')
      ) : null,
      h('div', { class: 'bloco' }, h('label', { for: 'nota', class: 'rotulo' }, 'Sua nota'), h('div', { class: 'nota-linha' }, seletorEstrelas(nota), h('span', { class: 'nota-campo' }, nota, h('small', null, '/ 10'))), avisoNota),
      h('div', { class: 'bloco' }, h('label', { for: 'comentario', class: 'rotulo' }, 'Sua crítica'), comentario),
      erro, salvar,
      meu ? h('button', {
        type: 'button', class: 'link-discreto centro',
        onclick: async () => {
          try {
            await chamar('remover_status', { titulo_id: t.id });
            removerStatusLocal(estado.membro.id, t.id);
            avisar('Título removido da sua lista.');
            desenhar();
          } catch (err) { avisar(err.message, 'erro'); }
        }
      }, 'Tirar da minha lista') : null
    );
    marcar(escolhido);
    return form;
  }
}

/** Cinco estrelas clicáveis ligadas ao campo de nota (cada estrela = 2 pontos; clicar de novo na mesma tira meio ponto). */
function seletorEstrelas(campo) {
  const botoes = [1, 2, 3, 4, 5].map((i) => h('button', { type: 'button', class: 'estrela-btn', 'aria-label': `${i} ${i === 1 ? 'estrela' : 'estrelas'}`,
    onclick: () => {
      if (campo.disabled) return;
      const atual = Number(String(campo.value).replace(',', '.'));
      campo.value = atual === i * 2 ? String(i * 2 - 1) : String(i * 2);
      campo.dispatchEvent(new Event('input'));
    } }, '★'));
  const pintar = () => {
    const n = Number(String(campo.value).replace(',', '.')) || 0;
    botoes.forEach((b, k) => { b.classList.toggle('cheia', n >= (k + 1) * 2); b.classList.toggle('meia', n === (k + 1) * 2 - 1); b.disabled = campo.disabled; });
  };
  campo.addEventListener('input', pintar);
  setTimeout(pintar);
  return h('div', { class: 'estrelas-seletor', role: 'group', 'aria-label': 'Escolher nota em estrelas' }, botoes);
}

