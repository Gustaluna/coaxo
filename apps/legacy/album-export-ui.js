// The "Exportar meu álbum" sheet: what will go into the file, progress, saving and sharing.
// The data layer is loaded only when the sheet opens, so it never delays or breaks app startup.

const TITLE = 'Exportar meu álbum';
const CLOSE = '<button class="quieto" data-fechar>Fechar</button>';
const MB = 1_000_000;

const number = (n) => n.toLocaleString('pt-BR');
const count = (n, one, many) => `${number(n)} ${n === 1 ? one : many}`;

/** Takes bytes and returns the size as phones show it (base 1000, decimal comma). */
export function formatSize(bytes) {
  if (bytes < MB) return 'menos de 1 MB';
  const megabytes = Math.round(bytes / MB);
  if (megabytes < 1000) return `${megabytes} MB`;
  return `${(bytes / (1000 * MB)).toFixed(1).replace('.', ',')} GB`;
}

/** Takes the summary of a non-empty snapshot and returns the lines listed on the sheet. */
export function summaryLines(summary) {
  const lines = [
    [summary.encontros, 'encontro no álbum', 'encontros no álbum'],
    [summary.registros, 'registro', 'registros'],
    [summary.gravacoes, 'gravação', 'gravações'],
    [summary.fotos, 'foto', 'fotos'],
    [summary.cantosEnsinados, 'canto ensinado', 'cantos ensinados'],
  ]
    .filter(([n]) => n)
    .map(([n, one, many]) => count(n, one, many));
  if (summary.cantosEnsinados) {
    const species = count(summary.especiesEnsinadas, 'espécie', 'espécies');
    lines[lines.length - 1] += `, de ${species}`;
  }
  // nothing in the stores, yet not empty: there are only the chosen sticker photos
  return lines.length ? lines : ['As fotos escolhidas das suas figurinhas'];
}

const MISSING = [
  ['sons', 'gravação', 'gravações'],
  ['fotos', 'foto', 'fotos'],
  ['licoes', 'canto ensinado', 'cantos ensinados'],
  ['ensinadas', 'o que o app aprendeu de 1 espécie', 'espécies'],
];

/** Takes the `missing` list of an export and returns the warning, or '' if nothing is missing. */
export function missingNotice(missing) {
  const items = [];
  for (const [store, one, many] of MISSING) {
    // a photo counts once, even if both of its images failed
    const n = new Set(missing.filter((m) => m.store === store).map((m) => m.key)).size;
    if (!n) continue;
    if (store !== 'ensinadas') items.push(count(n, one, many));
    else items.push(n === 1 ? one : `o que o app aprendeu de ${number(n)} ${many}`);
  }
  if (!items.length) return '';
  const last = items.pop();
  const list = items.length ? `${items.join(', ')} e ${last}` : last;
  return `Não consegui ler ${list}. O resto está no arquivo.`;
}

async function loadData() {
  const [core, store] = await Promise.all([import('./album-export.js'), import('./gravacoes.js')]);
  return { ...core, retrato: store.retrato };
}

/**
 * Takes the app's sheet and toast helpers, a function telling whether the app is listening and
 * the version number; returns { open }, which shows the export sheet.
 */
export function createAlbumExport({ $, folha, recado, isListening, appVersion }) {
  // One token per screen flow: a late answer must not draw over a sheet the person already left.
  let run = 0;
  let controller = null;
  // addresses of the saved files, kept until another file is prepared (large downloads are slow)
  let addresses = new Map();

  $('folha').addEventListener('close', () => {
    // the event arrives late: ignore it if the sheet was already opened again
    if ($('folha').open) return;
    run += 1;
    controller?.abort();
  });

  // Shows a screen of the flow. The heading carries the token.
  const show = (token, title, body) => folha(`<h2 data-export="${token}">${title}</h2>${body}`);
  const current = (token) =>
    token === run
    && $('folha').open
    && Boolean($('conteudo-folha').querySelector(`[data-export="${token}"]`));
  const on = (selector, action) => {
    for (const element of $('conteudo-folha').querySelectorAll(selector)) {
      element.onclick = () => action(element);
    }
  };

  async function read() {
    const data = await loadData();
    const snapshot = await data.retrato();
    const preferences = data.readPreferences(localStorage);
    return { data, snapshot, preferences, summary: data.summarize(snapshot, preferences) };
  }

  const showReadError = (token) =>
    show(
      token,
      TITLE,
      '<p>Não consegui ler o que está guardado. '
        + `Feche as outras abas do Coaxo e tente de novo.</p>${CLOSE}`,
    );

  async function open() {
    if (isListening()) {
      // the toast would stay hidden behind an open sheet
      $('folha').close();
      return recado('Pare a escuta antes de exportar.');
    }
    controller?.abort();
    run += 1;
    const token = run;
    show(token, TITLE, CLOSE);
    let content;
    try {
      content = await read();
    } catch (error) {
      console.error(error);
      if (current(token)) showReadError(token);
      return;
    }
    if (current(token)) showContents(token, content);
  }

  function showContents(token, content) {
    const { summary } = content;
    if (summary.isEmpty) {
      const empty = 'Ainda não há nada para exportar. Grave um canto ou tire uma foto primeiro.';
      return show(token, TITLE, `<p>${empty}</p>${CLOSE}`);
    }
    const small = summary.estimatedBytes < MB;
    const size = `${small ? '' : 'cerca de '}${formatSize(summary.estimatedBytes)}`;
    const files =
      summary.estimatedParts > 1 ? `, em ${number(summary.estimatedParts)} arquivos` : '';
    show(
      token,
      TITLE,
      `<div><p>Vai tudo o que está guardado neste navegador:</p>
        ${summaryLines(summary).map((line) => `<p>${line}</p>`).join('')}</div>
      <p>Tamanho: ${size}${files}.</p>
      <p class="suave">O arquivo diz onde e quando você encontrou cada bicho, e as gravações
        podem ter vozes. Guarde com você e não publique.</p>
      <p class="suave">Se você usa o Coaxo instalado e também no navegador, exporte nos dois.</p>
      <button class="cheio" data-prepare>Preparar o arquivo</button>
      ${CLOSE}`,
    );
    on('[data-prepare]', () => prepare(token, content));
  }

  async function prepare(token, content) {
    show(
      token,
      'Preparando o arquivo',
      `<p>Deixe esta tela aberta.</p>
      <progress data-progress max="1" value="0" style="width:100%"></progress>
      <button class="quieto" data-fechar>Cancelar</button>`,
    );
    for (const address of addresses.values()) URL.revokeObjectURL(address);
    addresses = new Map();
    const { data, snapshot, preferences } = content;
    controller = new AbortController();
    const { signal } = controller;
    let result;
    try {
      result = await data.prepareExport({
        snapshot,
        preferences,
        appVersion,
        now: Date.now(),
        onProgress: (part) => {
          const bar = current(token) && $('conteudo-folha').querySelector('[data-progress]');
          if (bar) bar.value = part;
        },
        signal,
      });
    } catch (error) {
      if (error.name === 'AbortError') return;
      console.error(error);
      if (current(token)) showPrepareError(token);
      return;
    }
    if (current(token)) showReady(token, { ...result, touched: new Set() });
  }

  function showPrepareError(token) {
    show(
      token,
      'Não consegui preparar o arquivo.',
      `<button class="cheio" data-retry>Tentar de novo</button>${CLOSE}`,
    );
    // read again: what could not be prepared may have changed
    on('[data-retry]', async (button) => {
      // a second tap would start a second preparation that "Cancelar" cannot stop
      button.disabled = true;
      let content;
      try {
        content = await read();
      } catch (error) {
        console.error(error);
        if (current(token)) showReadError(token);
        return;
      }
      if (current(token)) await prepare(token, content);
    });
  }

  function showReady(token, ready) {
    const { parts, missing, touched } = ready;
    const total = parts.length;
    const next = parts.findIndex((_, index) => !touched.has(index));
    const sum = parts.reduce((bytes, part) => bytes + part.bytes, 0);
    // ask with a tiny stand-in: a part is only built when the person taps its button
    const probe = new File(['x'], parts[0].name, { type: 'application/zip' });
    const shares = Boolean(navigator.canShare?.({ files: [probe] }));
    const row = (part, index) => {
      const which = total > 1 ? `a parte ${index + 1} de ${total}` : '';
      const verb = touched.has(index) ? 'Salvar de novo' : 'Salvar';
      const object = which || (touched.has(index) ? '' : 'o arquivo');
      const label = `${[verb, object].filter(Boolean).join(' ')} (${formatSize(part.bytes)})`;
      const style = index === next ? 'cheio' : 'quieto';
      const share = shares
        ? `<button class="quieto" data-share="${index}">Compartilhar</button>`
        : '';
      return `<div class="acoes">
        <button class="${style}" data-save="${index}">${label}</button>${share}</div>`;
    };
    const lost = missingNotice(missing);
    show(
      token,
      total > 1
        ? `São ${total} arquivos, ${formatSize(sum)} ao todo`
        : 'O arquivo está pronto',
      `${total > 1 ? '<p>Salve todos: cada um leva uma parte dos sons e das fotos.</p>' : ''}
      ${parts.map(row).join('')}
      ${touched.size
        ? '<p class="suave">Confira se o arquivo apareceu nos seus downloads antes de apagar '
          + 'qualquer coisa daqui.</p>'
        : ''}
      ${lost ? `<p class="alerta">${lost}</p>` : ''}
      ${CLOSE}`,
    );
    on('[data-save]', (button) => save(token, ready, Number(button.dataset.save)));
    on('[data-share]', (button) => share(token, ready, button));
  }

  function save(token, ready, index) {
    const part = ready.parts[index];
    try {
      if (!addresses.has(index)) addresses.set(index, URL.createObjectURL(part.build()));
    } catch (error) {
      console.error(error);
      return showPrepareError(token);
    }
    const link = document.createElement('a');
    link.href = addresses.get(index);
    link.download = part.name;
    link.click();
    ready.touched.add(index);
    showReady(token, ready);
  }

  // No await before navigator.share: the browser only allows it right after the tap.
  async function share(token, ready, button) {
    const part = ready.parts[Number(button.dataset.share)];
    let file;
    try {
      file = new File([part.build()], part.name, { type: 'application/zip' });
    } catch (error) {
      console.error(error);
      return showPrepareError(token);
    }
    $('conteudo-folha').querySelector('[role="alert"]')?.remove();
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      // AbortError: the person closed the system's share sheet
      if (error.name !== 'AbortError' && current(token)) warnShare(button.closest('.acoes'));
    }
  }

  // The app's toast would be hidden behind the sheet, so this warning goes inside it
  function warnShare(row) {
    $('conteudo-folha').querySelector('[role="alert"]')?.remove();
    const warning = document.createElement('p');
    warning.className = 'alerta';
    warning.setAttribute('role', 'alert');
    warning.textContent = 'Não consegui compartilhar. Use Salvar o arquivo.';
    row.after(warning);
    warning.scrollIntoView({ block: 'nearest' });
  }

  return { open };
}
