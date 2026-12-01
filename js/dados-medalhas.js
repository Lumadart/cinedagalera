import { chamar } from './api.js';

/**
 * Dados da página Conquistas: uma chamada só (já traz o ranking do grupo), guardada por um minuto.
 * Quem abre a página vê na hora o que já foi buscado; `aquecer()` busca antes, quando o mouse passa no menu.
 */
let guardado = null, quando = 0, pendente = null;
const VALIDADE = 60000;

export const medalhasGuardadas = () => guardado;

export function carregarMedalhas({ forcar = false } = {}) {
  if (!forcar && guardado && Date.now() - quando < VALIDADE) return Promise.resolve(guardado);
  if (pendente) return pendente;
  pendente = chamar('medalhas_todas').then((r) => { guardado = r; quando = Date.now(); return r; }).finally(() => { pendente = null; });
  return pendente;
}

export const aquecer = () => { carregarMedalhas().catch(() => {}); };
export const esquecerMedalhas = () => { guardado = null; quando = 0; };
