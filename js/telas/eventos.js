import { h, montar, icone } from '../dom.js';
import { estado, carregarCatalogo, achaTitulo } from '../estado.js';
import { casca, esqueleto, capa } from '../ui.js';
import { contagem } from '../datas.js';
import { aberturaEvento, carregarEventos, previaEventos, limparEventos, colagem, quemVai, seloData, estadoEvento, periodoEvento, duracaoEvento, diasDoEvento, TIPOS_EVENTO, faseRotulo } from '../eventos.js';

let filtro = null;   // 'agora' | 'proximos' | 'passados'; lembrado enquanto o site estiver aberto

export function telaEventos({ raiz, ativa }) {
  const area = h('div', { class: 'eventos' }, esqueleto('lista', 3));
  montar(raiz, casca('eventos', area));
  // Se já temos o catálogo e uma versão anterior dos eventos, mostra na hora e atualiza em segundo plano.
  const previa = estado.catalogo ? previaEventos() : null;
  let mostrado = previa ? JSON.stringify(previa) : '';
  if (previa) desenhar(previa);
  Promise.all([carregarCatalogo(), carregarEventos({ forcar: true })])
    .then(([, d]) => { if (ativa() && JSON.stringify(d) !== mostrado) desenhar(d); })
    .catch((e) => { if (ativa() && !previa) montar(area, h('p', { class: 'erro' }, e.message)); });

  function desenhar(d) {
    const membros = estado.catalogo.membros;
    const todos = d.eventos.filter((e) => !e.cancelado);
    const agora = todos.filter((e) => estadoEvento(e) === 'agora').sort((a, b) => aberturaEvento(a).localeCompare(aberturaEvento(b)));
    const proximos = todos.filter((e) => estadoEvento(e) === 'breve').sort((a, b) => aberturaEvento(a).localeCompare(aberturaEvento(b)));
    const passados = todos.filter((e) => estadoEvento(e) === 'passou').sort((a, b) => aberturaEvento(b).localeCompare(aberturaEvento(a)));
    if (!filtro) filtro = agora.length ? 'agora' : proximos.length ? 'proximos' : (passados.length ? 'passados' : 'agora');
    const lista = filtro === 'agora' ? agora : filtro === 'proximos' ? proximos : passados;

    const chip = (id, texto, n) => h('button', { type: 'button', class: 'chip' + (filtro === id ? ' ligado' : ''), 'aria-pressed': String(filtro === id),
      onclick: () => { filtro = id; desenhar(d); } }, texto, h('span', { class: 'contador' }, String(n)));

    montar(area,
      h('div', { class: 'titulo-linha' }, h('div', null, h('h1', null, h('span', { class: 'ico-ouro' }, icone('calendario', 30)), 'Eventos'),
        h('p', { class: 'suave' }, 'Maratonas e noites temáticas. Sugestões e votação acontecem dentro de cada evento.'))),
      h('div', { class: 'filtros ev-filtros' }, chip('agora', 'Rolando agora', agora.length), chip('proximos', 'Em breve', proximos.length), chip('passados', 'Já rolou', passados.length)),
      lista.length
        ? h('div', { class: 'ev-lista' }, lista.map((e, i) => (filtro === 'passados' ? linhaPassada(e, membros) : linhaEvento(e, membros, filtro === 'proximos' && i === 0))))
        : h('section', { class: 'ev-vazio' }, icone('calendario', 44), h('h2', null, filtro === 'passados' ? 'Nenhum evento passado' : filtro === 'agora' ? 'Nada rolando agora' : 'Nenhum evento marcado'),
          h('p', { class: 'suave' }, 'Quando a comunidade marcar uma maratona ou noite temática, ela aparece aqui.' + (estado.membro.admin ? ' Crie um em Administração → Eventos.' : ''))),);
  }

  /** Uma linha da lista: selo de data, capa, nome, quando e quantos vão. */
  function linhaEvento(e, membros, proximo) {
    const vao = quemVai(e, membros, 'vou', 4);
    const filmes = e.titulos.length;
    return h('a', { class: 'ev-item' + (proximo ? ' proximo' : ''), href: '#/evento/' + e.id },
      h('div', { class: 'ev-item-capa' }, colagem(e), seloData(aberturaEvento(e))),
      h('div', { class: 'ev-item-corpo' },
        h('div', { class: 'ev-linha' }, proximo ? h('span', { class: 'ev-etiqueta' }, 'Próximo') : null, faseRotulo(e) ? h('span', { class: 'ev-fase-pill f-' + e.fase }, faseRotulo(e)) : null, h('span', { class: 'pill-tipo fixo' }, TIPOS_EVENTO[e.tipo] || 'Evento'), e.tema ? h('span', { class: 'suave pequeno' }, e.tema) : null),
        h('h2', null, e.nome),
        e.descricao ? h('p', { class: 'suave ev-item-desc' }, e.descricao) : null,
        h('p', { class: 'ev-item-meta' }, icone('calendario', 16), periodoEvento(e),
          duracaoEvento(e) ? h('span', { class: 'suave' }, ' · ' + duracaoEvento(e)) : null,
          h('span', { class: 'suave' }, estadoEvento(e) === 'breve' ? ' · ' + contagem(aberturaEvento(e)) : ''),
          filmes ? h('span', { class: 'suave' }, ` · ${filmes} ${filmes === 1 ? 'filme' : 'filmes'}`) : null)),
      h('div', { class: 'ev-item-lado' },
        h('div', { class: 'ev-quem' }, vao.pilha, h('span', { class: 'suave pequeno' }, `${vao.total} ${vao.total === 1 ? 'confirmado' : 'confirmados'}`)),
        h('span', { class: 'btn-primario ev-ver' }, 'Ver detalhes')));
  }

  /** Evento que já acabou: só o resumo (dias, o que foi exibido e quem foi). */
  function linhaPassada(e, membros) {
    const vao = quemVai(e, membros, 'vou', 5);
    const dias = diasDoEvento(e);
    const exibidos = (e.titulos || []).map(achaTitulo).filter(Boolean);
    return h('a', { class: 'ev-passado', href: '#/evento/' + e.id },
      h('div', { class: 'ev-passado-topo' },
        h('h2', null, e.nome),
        h('span', { class: 'suave pequeno' }, periodoEvento(e) + ' · ' + dias + (dias === 1 ? ' dia' : ' dias'))),
      h('div', { class: 'ev-passado-corpo' },
        h('div', { class: 'ev-passado-exib' },
          h('span', { class: 'suave pequeno' }, exibidos.length ? `Exibido (${exibidos.length})` : 'Nada exibido'),
          exibidos.length ? h('span', { class: 'ev-passado-lista' }, exibidos.slice(0, 4).map((t) => t.nome).join(' · ') + (exibidos.length > 4 ? ` e mais ${exibidos.length - 4}` : '')) : null),
        h('div', { class: 'ev-quem' }, vao.pilha, h('span', { class: 'suave pequeno' }, `${vao.total} ${vao.total === 1 ? 'presença' : 'presenças'}`))));
  }
}
