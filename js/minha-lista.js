import { h, icone } from './dom.js';
import { estado, statusDe, aplicarStatusLocal, removerStatusLocal } from './estado.js';
import { chamar } from './api.js';
import { avisar, ROTULOS } from './ui.js';

/**
 * "Minha lista": por enquanto é o status "Quero ver". Quem já marcou outro status (visto, assistindo…) vê o botão aceso e sem ação.
 * `aoMudar` é chamado depois que o servidor confirma.
 */
export function botaoMinhaLista(t, aoMudar, classe = 'btn-sec') {
  const meu = statusDe(estado.membro.id, t.id);
  const quer = meu && meu.status === 'quero_ver';
  const outro = meu && !quer;
  const b = h('button', { type: 'button', class: classe + ' btn-lista' + (meu ? ' ligado' : ''), 'aria-pressed': String(!!meu), disabled: outro || null,
    title: outro ? 'Você marcou como: ' + ROTULOS[meu.status] : quer ? 'Tirar da minha lista' : 'Adicionar à minha lista (Quero ver)',
    onclick: async () => {
      b.disabled = true;
      try {
        if (quer) { await chamar('remover_status', { titulo_id: t.id }); removerStatusLocal(estado.membro.id, t.id); avisar('Tirado da sua lista.'); }
        else { await chamar('marcar_status', { titulo_id: t.id, status: 'quero_ver' }); aplicarStatusLocal(estado.membro.id, t.id, { status: 'quero_ver', visto_em: '' }); avisar('Na sua lista!'); }
        aoMudar();
      } catch (err) { avisar(err.message, 'erro'); b.disabled = false; }
    } }, icone(meu ? 'check' : 'mais', 16), outro ? ROTULOS[meu.status] : 'Minha lista');
  return b;
}
