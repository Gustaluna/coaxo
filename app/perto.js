// "Por perto": os anuros que podem estar cantando no lugar e na época da pessoa, em cartões com foto e canto.
import { cantoPrincipal, guardarCantos, temCanto } from './cantos.js';
import { guardarOlho } from './foto.js';
import { guardarFotos } from './fotos.js';
import { RARIDADE } from './juntar.js';

const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

// app: o que o maestro empresta. app.daqui(): [{ sci, situacao, chance }] do lugar escolhido, da mais provável para a menos
export function criarPerto(app) {
  const { $, prefs, album, lembrar, anotar } = app; let grupo = 'todos', vez = 0;
  const cartao = ({ sci, situacao }) => {
    const e = app.especies()[app.indice().get(sci)], r = RARIDADE[situacao];
    return `<li class="bicho"><button class="foto-bicho" data-sci="${limpo(sci)}" aria-label="${limpo(e.pop || sci)}">${app.retrato(sci, e.grupo)}</button>${album.tem(sci) ? '<span class="tem" title="No seu álbum"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg></span>' : ''}<span data-ouvir-de="${limpo(sci)}"></span><button class="nome-bicho" data-sci="${limpo(sci)}" tabindex="-1">${e.pop ? `<b>${limpo(e.pop)}</b><i>${limpo(sci)}</i>` : `<b><i>${limpo(sci)}</i></b>`}${r ? `<span class="raro"><span class="bolinha ${r.cor}"></span>${r.texto}</span>` : ''}</button></li>`;
  };

  // o botão de ouvir só aparece quando há um canto conferido; o endereço já fica pronto antes do toque
  const vigia = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { vigia.unobserve(x.target); botao(x.target); } }, { rootMargin: '300px' });
  async function botao(s) { const sci = s.dataset.ouvirDe, c = await temCanto(sci) && await cantoPrincipal(sci); if (!c || !s.isConnected) return; const b = Object.assign(document.createElement('button'), { className: 'bola', ariaLabel: 'Ouvir o canto', innerHTML: app.TOCAR }); b.onclick = () => app.tocar(c.url, b); s.replaceWith(b); }

  async function abrir(caixa, conta) {
    const minha = ++vez; await album.pronto; if (minha !== vez) return; const tudo = app.daqui(), l = tudo.filter(x => { const e = app.especies()[app.indice().get(x.sci)]; return grupo === 'todos' || (grupo === 'faltam' ? !album.tem(x.sci) : e.grupo === grupo); });
    const esperadas = l.filter(x => x.situacao === 'esperada'), raras = l.filter(x => x.situacao !== 'esperada'), n = tudo.filter(x => x.situacao === 'esperada').length, tenho = tudo.filter(x => album.tem(x.sci)).length;
    conta.innerHTML = `Em <b>${limpo(prefs.lugar.nome)}</b>, em ${MESES[new Date().getMonth()]}: ${n} ${n === 1 ? 'espécie esperada' : 'espécies esperadas'} e ${tudo.length - n} incomuns. ${tenho ? `Você já encontrou ${tenho}.` : ''}`;
    const bloco = (titulo, texto, x) => x.length ? `<section><h2>${titulo}</h2>${texto ? `<p class="suave">${texto}</p>` : ''}<ul class="bichos">${x.map(cartao).join('')}</ul></section>` : '';
    caixa.innerHTML = `<div class="fichas" role="group" aria-label="Filtrar">${[['todos', 'Todos'], ['Perereca', 'Pererecas'], ['Rã', 'Rãs'], ['Sapo', 'Sapos'], ['faltam', 'Faltam no álbum']].map(([k, r]) => `<button data-grupo="${k}" aria-pressed="${k === grupo}">${r}</button>`).join('')}</div>
      ${bloco('As mais prováveis agora', '', esperadas.slice(0, 12))}${bloco('Também vivem por aqui', '', esperadas.slice(12))}${bloco('Incomuns por aqui', 'Podem aparecer, mas desconfie: confirme com mais cuidado.', raras)}${l.length ? '' : `<p class="vazio" style="padding-inline:0">${grupo === 'faltam' ? 'Você já encontrou todas. Que coleção!' : 'Nenhuma espécie deste grupo por aqui.'}</p>`}`;
    app.olhar(caixa); caixa.querySelectorAll('[data-ouvir-de]').forEach(x => vigia.observe(x)); guardar(tudo.map(x => x.sci));
  }

  function guardar(quais) {                                                      // fotos e cantos da região, para o brejo sem sinal
    const b = $('guardar-fotos'), pronto = 'Guardado para usar sem internet'; b.hidden = !quais.length || !globalThis.caches; b.disabled = false; b.textContent = lembrar('fotos', '') === prefs.lugar.nome ? pronto : 'Guardar tudo daqui para usar sem internet';
    b.onclick = async () => { b.disabled = true; const passo = (de, ate) => p => { b.textContent = `Guardando: ${Math.round((de + p * (ate - de)) * 100)}%`; }; try { await guardarOlho(); await guardarCantos(quais, passo(.1, .4)); await guardarFotos(quais.map(s => app.especies()[app.indice().get(s)]), passo(.4, 1)).catch(() => {}); anotar('fotos', prefs.lugar.nome); b.textContent = pronto; } catch { b.textContent = 'Não consegui guardar agora'; } b.disabled = false; };
  }
  return { abrir, filtrar(g) { grupo = g; } };
}
