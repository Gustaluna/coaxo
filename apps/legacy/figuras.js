// Os desenhos da página "Sapo, rã ou perereca?", feitos aqui mesmo, em traço. As cores de cada grupo (--sapo, --ra, --perereca) estão em estilo.css.
const n1 = v => +v.toFixed(1), sorteio = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const svg = (l, a, corpo, rotulo = '', classe = '') => `<svg viewBox="0 0 ${l} ${a}" class="desenho ${classe}" ${rotulo ? `role="img" aria-label="${rotulo}"` : 'aria-hidden="true"'}>${corpo}</svg>`;
const texto = (x, y, t, mais = '') => `<text x="${n1(x)}" y="${n1(y)}" ${mais}>${t}</text>`;

/* ------------------------------------------------------- os três sinais */

const dedo = g => svg(110, 100, {
  sapo: '<path class="cor" d="M35 100C34 78 36 60 38 46 40 28 46 20 55 20S70 28 72 46C74 60 76 78 75 100"/><path class="traco" d="M43 74q12 7 24 0M44 52q11 6 22 0"/><circle class="traco" cx="55" cy="34" r="4.5"/>',
  ra: '<path class="cor" d="M42 100C43 78 40 72 43 62 46 50 46 34 50 18 52 9 58 9 60 18 64 34 64 50 67 62 70 72 67 78 68 100"/><path class="traco" d="M46 66q9 5 18 0M49 38q6 3 12 0"/>',
  perereca: '<path class="cor" d="M45 100C46 82 43 76 46 67L49 52C34 49 28 40 28 30 28 15 40 6 55 6S82 15 82 30C82 40 76 49 61 52L64 67C67 76 64 82 65 100"/><path class="traco" d="M34 32C34 20 43 12 55 12S76 20 76 32M49 72q6 4 12 0"/><path class="traco fraco" d="M45 26l4-2.4 4 2.4v4.6l-4 2.4-4-2.4zM53 26l4-2.4 4 2.4v4.6l-4 2.4-4-2.4zM61 26l4-2.4 4 2.4v4.6l-4 2.4-4-2.4zM49 33l4-2.4 4 2.4v4.6l-4 2.4-4-2.4zM57 33l4-2.4 4 2.4v4.6l-4 2.4-4-2.4z"/>',
}[g], '', 'g-' + g);

const pulo = g => { const chao = '<path class="traco fraco" d="M4 74H106"/>', bicho = (x, y) => `<ellipse class="cor" cx="${x}" cy="${y}" rx="8" ry="5.5"/><circle class="olhinho" cx="${x + 4}" cy="${y - 4.5}" r="1.9"/>`; return svg(110, 84, chao + {
  sapo: `<path class="salto" d="M12 68q9-19 18 0M30 68q9-19 18 0M48 68q9-19 18 0M66 68q9-19 18 0"/>${bicho(93, 68)}`,
  ra: `<path class="salto" d="M12 68C30 2 74 0 90 60"/>${bicho(94, 68)}`,
  perereca: `<path class="folha" d="M96 74C92 52 98 30 92 4 106 20 108 56 101 74Z"/><path class="salto" d="M12 68C26 24 58 12 82 32M86 28l1-14"/><g transform="rotate(-82 86 34)">${bicho(86, 34)}</g>`,
}[g], '', 'g-' + g); };

const pele = g => { const r = sorteio({ sapo: 5, ra: 8, perereca: 21 }[g]), id = 'p-' + g; let c = `<defs><clipPath id="${id}"><circle cx="55" cy="46" r="40"/></clipPath></defs><circle class="cor" cx="55" cy="46" r="40"/><g clip-path="url(#${id})">`;
  if (g === 'sapo') { const l = []; for (let i = 0; i < 400 && l.length < 46; i++) { const x = 14 + r() * 82, y = 5 + r() * 82, q = 2.6 + r() * r() * 7; if (l.every(([a, b, d]) => Math.hypot(a - x, b - y) > d + q + 1)) l.push([x, y, q]); } c += l.map(([x, y, q]) => `<circle class="calombo" cx="${n1(x)}" cy="${n1(y)}" r="${n1(q)}"/><path class="brilho" d="M${n1(x - q * .55)} ${n1(y - q * .1)}A${n1(q * .6)} ${n1(q * .6)} 0 0 1 ${n1(x + q * .05)} ${n1(y - q * .6)}"/>`).join(''); }
  else { c += '<path class="agua" d="M20 34C32 14 60 6 84 18 62 14 38 24 28 46Z"/><path class="agua" d="M76 74c8-6 13-14 14-24 4 14-2 26-14 24Z"/>'; for (let i = 0; i < 7; i++) c += `<circle class="agua" cx="${n1(34 + r() * 46)}" cy="${n1(40 + r() * 36)}" r="${n1(1 + r() * 1.6)}"/>`; if (g === 'ra') c += '<path class="mancha" d="M58 30c8-4 18 0 17 8s-12 10-18 5-6-10 1-13ZM36 60c5-4 13-1 13 5s-8 9-13 5-4-7 0-10Z"/>'; }
  return svg(110, 92, c + '</g>', '', 'g-' + g); };

/* ------------------------------------------------------- o disco, em três aumentos */

function disco() {
  const lente = (id, x, y, r, dentro) => `<clipPath id="${id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><circle class="lente" cx="${x}" cy="${y}" r="${r}"/><g clip-path="url(#${id})">${dentro}</g><circle class="aro-lente" cx="${x}" cy="${y}" r="${r}"/>`;
  const hex = (x, y, a, classe) => `<path class="${classe}" d="M${Array.from({ length: 6 }, (_, i) => `${n1(x + a * Math.cos(Math.PI / 6 + i * Math.PI / 3))} ${n1(y + a * Math.sin(Math.PI / 6 + i * Math.PI / 3))}`).join('L')}Z"/>`;
  const colmeia = (cx, cy, raio, a, vao, classe) => { let s = ''; const dx = a * Math.sqrt(3) + vao, dy = a * 1.5 + vao * .87; for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) { const x = cx + (j + (i % 2 ? .5 : 0)) * dx, y = cy + i * dy; if (Math.hypot(x - cx, y - cy) < raio + a) s += hex(x, y, a, classe); } return s; };
  let pinos = ''; for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const x = 300 + (j + (i % 2 ? .5 : 0)) * 15.5, y = 74 + i * 13.4; if (Math.hypot(x - 300, y - 74) < 66) pinos += `<circle class="pino" cx="${n1(x)}" cy="${n1(y)}" r="6.3"/><circle class="covinha" cx="${n1(x)}" cy="${n1(y)}" r="1.7"/>`; }
  return svg(360, 214, `<path class="liga" d="M71 62 180 16M71 74 180 132M193 70 300 19M193 80 300 129"/>
    ${lente('d-1', 60, 74, 54, `<path class="cor" d="M48 140C50 118 50 108 52 98 34 94 24 82 24 66 24 46 40 32 60 32S96 46 96 66C96 82 86 94 68 98 70 108 70 118 72 140"/><path class="traco" d="M31 70C31 52 44 40 60 40S89 52 89 70"/>${colmeia(60, 64, 17, 3.4, 1, 'mini-hex')}<rect class="mira-lente" x="59" y="60" width="16" height="16"/>`)}
    ${lente('d-2', 180, 74, 58, `<rect class="muco" x="118" y="12" width="124" height="124"/>${colmeia(180, 74, 60, 15, 4, 'celula')}<rect class="mira-lente" x="183" y="69" width="13" height="13"/>`)}
    ${lente('d-3', 300, 74, 55, `<rect class="celula" x="240" y="14" width="120" height="120"/>${pinos}`)}
    ${texto(60, 158, 'a sola do disco', 'text-anchor="middle"')}${texto(180, 158, 'as células', 'text-anchor="middle"')}${texto(300, 158, 'os pinos', 'text-anchor="middle"')}
    <path class="regua-traco" d="M165 170h30M165 166v8M195 166v8M292.5 170h15.5M292.5 166v8M308 166v8"/>${texto(180, 190, '0,01 mm', 'class="medida" text-anchor="middle"')}${texto(300, 190, '0,0003 mm', 'class="medida" text-anchor="middle"')}${texto(180, 206, 'nos canais, o muco', 'class="medida" text-anchor="middle"')}`,
  'Três aumentos da sola de um disco. Primeiro, a ponta do dedo. Depois, as células de seis lados, separadas por canais com muco. Por último, os pinos que cobrem cada célula', 'g-perereca');
}

/* ------------------------------------------------------- a glândula do sapo, em corte */

function glandula() {
  const pele = x => 74 - 40 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - 10) / 340))) ** .9 + (x > 236 && x < 306 ? 15 * Math.sin(Math.PI * (x - 236) / 70) : 0), P = []; for (let x = 6; x <= 354; x += 4) P.push(`${x} ${n1(pele(x))}`);
  let s = ''; const N = 6; for (let i = 0; i < N; i++) {
    const x = 52 + i * 51, y = pele(x), aperta = i === 4, l = aperta ? 17 : 21, h = aperta ? 58 : 82, topo = y + 22, vaza = aperta;
    s += `<path class="alveolo" d="M${n1(x - 5)} ${n1(topo)}C${n1(x - l - 4)} ${n1(topo + 6)} ${n1(x - l - 3)} ${n1(topo + h)} ${n1(x)} ${n1(topo + h)}S${n1(x + l + 4)} ${n1(topo + 6)} ${n1(x + 5)} ${n1(topo)}Z"/><path class="veneno" d="M${n1(x - 2.5)} ${n1(topo + 5)}C${n1(x - l)} ${n1(topo + 12)} ${n1(x - l + 1)} ${n1(topo + h - 5)} ${n1(x)} ${n1(topo + h - 5)}S${n1(x + l)} ${n1(topo + 12)} ${n1(x + 2.5)} ${n1(topo + 5)}Z"/>
      <path class="saida" d="M${n1(x - 6)} ${n1(y + 1)}V${n1(topo + 3)}M${n1(x + 6)} ${n1(y + 1)}V${n1(topo + 3)}"/>${vaza ? `<path class="jato" d="M${n1(x)} ${n1(topo + 4)}V${n1(y - 2)}Q${n1(x - 10)} ${n1(y - 26)} ${n1(x - 38)} ${n1(y - 38)}"/>` : `<rect class="tampa-g" x="${n1(x - 5)}" y="${n1(y + 3)}" width="4.2" height="${n1(topo - y - 3)}"/><rect class="tampa-g" x="${n1(x + .8)}" y="${n1(y + 3)}" width="4.2" height="${n1(topo - y - 3)}"/>`}`;
  }
  return svg(360, 200, `<path class="corpo-g" d="M6 172L${P.join('L')}L354 172Z"/>${s}<path class="pele-g" d="M${P.join('L')}"/><path class="dente" d="M253 0h36l-9 ${n1(pele(271) - 22)}q-9 ${n1(26)} -18 0z"/>
    <path class="guia" d="M103 24V${n1(pele(103) + 12)}M52 148v24M256 178v-22"/>${texto(103, 16, 'saída quase entupida', 'text-anchor="middle"')}${texto(52, 188, 'veneno', 'text-anchor="middle"')}${texto(256, 188, 'apertou, espirrou', 'text-anchor="middle"')}${texto(294, 14, 'dente', '')}`,
  'Corte da glândula de um sapo: bolsas cheias de veneno, lado a lado como num favo de mel, cada uma com a saída quase entupida. Onde um dente aperta, o veneno sai num jato', 'g-sapo');
}

/* ------------------------------------------------------- o ninho de espuma */

function espuma() {
  const r = sorteio(12), bolhas = [], ovos = []; for (let i = 0; i < 900 && bolhas.length < 150; i++) { const a = r() * Math.PI, d = Math.sqrt(r()), x = 180 + Math.cos(a) * d * 112, y = 104 - Math.sin(a) * d * 66 + r() * 10, q = 5 + r() * 9; if (bolhas.every(([m, n, p]) => Math.hypot(m - x, n - y) > (p + q) * .62)) bolhas.push([x, y, q]); }
  for (let i = 0; i < 400 && ovos.length < 26; i++) { const x = 118 + r() * 124, y = 58 + r() * 48; if (((x - 180) / 74) ** 2 + ((y - 92) / 36) ** 2 < 1 && ovos.every(([a, b]) => Math.hypot(a - x, b - y) > 12)) ovos.push([x, y]); }
  const girino = (x, y, g) => `<g transform="translate(${x} ${y}) rotate(${g})"><ellipse class="girino" rx="6" ry="4"/><path class="cauda" d="M5 0q7-5 13 0t10 0"/></g>`;
  return svg(360, 168, `<path class="agua-lagoa" d="M0 108H360V168H0Z"/>${bolhas.map(([x, y, q]) => `<circle class="bolha" cx="${n1(x)}" cy="${n1(y)}" r="${n1(q)}"/>`).join('')}${ovos.map(([x, y]) => `<circle class="gelatina" cx="${n1(x)}" cy="${n1(y)}" r="5"/><circle class="ovo-g" cx="${n1(x)}" cy="${n1(y)}" r="2.3"/>`).join('')}<path class="linha-agua" d="M0 108H66M294 108H360"/>${girino(130, 138, 172)}${girino(196, 146, 8)}${girino(246, 134, 160)}
    <path class="guia" d="M92 34 134 78M268 28 226 56"/>${texto(20, 30, 'ovos', '')}${texto(272, 26, 'espuma')}${texto(286, 152, 'girinos')}`.replace('M92 34', 'M50 34'), 'Um ninho de espuma boiando na água, com os ovos no meio e os girinos embaixo', 'g-ra');
}

/* ------------------------------------------------------- a árvore das famílias */

// [família, grupo]; de onde sai: 'hy' e 'ra' são as explosões de 66 milhões de anos
const PONTAS = [['Salamandras', null], ['Pipidae', 'sapo'], ['Ranidae', 'ra'], ['Microhylidae', 'sapo'], ['Hemiphractidae', 'perereca'], ['Brachycephalidae', 'sapo'], ['Strabomantidae', 'ra'], ['Hylidae', 'perereca'], ['Phyllomedusidae', 'perereca'], ['Centrolenidae', 'perereca'], ['Leptodactylidae', 'ra'], ['Hylodidae', 'ra'], ['Cycloramphidae', 'ra'], ['Odontophrynidae', 'sapo'], ['Ceratophryidae', 'sapo'], ['Dendrobatidae', 'sapo'], ['Aromobatidae', 'sapo'], ['Bufonidae', 'sapo']];
function arvore() {
  const X = ma => 6 + (270 - ma) * .70, H = 23, Y0 = 46, Y = i => Y0 + i * H, fim = Y(PONTAS.length - 1), A = fim + 26, nomes = { sapo: 'sapo', ra: 'rã', perereca: 'perereca' };
  const linha = (d, g) => `<path class="ramo${g ? ' g-' + g : ''}" d="${d}"/>`, curva = (x0, y0, x1, y1) => `M${n1(x0)} ${n1(y0)}C${n1(x0 + (x1 - x0) * .42)} ${n1(y0)} ${n1(x0 + (x1 - x0) * .45)} ${n1(y1)} ${n1(x1)} ${n1(y1)}`, canto = (x0, y0, x1, y1) => `M${n1(x0)} ${n1(y0)}V${n1(y1)}H${n1(x1)}`;
  const yHy = Y(11), yR = Y(2), yM = Y(3), yRan = (yR + yM) / 2, yNeo = (yHy + yRan) / 2 - 18, yPip = Y(1), yAn = (yPip + yNeo) / 2 - 8, yRaiz = (Y(0) + yAn) / 2, hoje = X(0);
  const faixas = [['Triássico', 252, 201], ['Jurássico', 201, 145], ['Cretáceo', 145, 66]].map(([n, a, b], i) => `${i % 2 ? '' : `<rect class="faixa" x="${n1(X(a))}" y="14" width="${n1(X(b) - X(a))}" height="${A - 34}"/>`}<text class="era" transform="translate(${n1((X(a) + X(b)) / 2 + 4)} ${n1(fim - 8)}) rotate(-90)">${n}</text>`).join('');
  let s = faixas + `<path class="impacto" d="M${n1(X(66))} 14V${A - 20}"/>${texto(X(66) + 6, 24, 'há 66 milhões', 'class="era claro"')}`;
  s += linha(`M${n1(X(270))} ${n1(yRaiz)}V${n1(Y(0))}H${n1(hoje)}`) + linha(`M${n1(X(270))} ${n1(yRaiz)}V${n1(yAn)}H${n1(X(210))}`) + linha(`M${n1(X(210))} ${n1(yAn)}H${n1(X(200))}`) + linha(canto(X(200), yAn, X(120), yPip)) + linha(`M${n1(X(120))} ${n1(yPip)}H${n1(hoje)}`, 'sapo') + linha(canto(X(200), yAn, X(128), yNeo)) + linha(canto(X(128), yNeo, X(100), yRan)) + linha(canto(X(128), yNeo, X(66), yHy));
  for (const [y, g] of [[yR, 'ra'], [yM, 'sapo']]) { s += linha(canto(X(100), yRan, X(66), y)); for (const d of [-9, -4.5, 4.5, 9]) s += `<path class="ramo resto" d="${curva(X(66), y, X(66) + 26, y + d)}"/>`; s += linha(`M${n1(X(66))} ${n1(y)}H${n1(hoje)}`, g); }
  PONTAS.forEach(([f, g], i) => { if (i > 3) s += linha(curva(X(66), yHy, hoje, Y(i)), g); });
  s += [[270, yRaiz], [210, yAn], [128, yNeo], [66, yHy], [66, yR], [66, yM]].map(([a, y]) => `<circle class="no" cx="${n1(X(a))}" cy="${n1(y)}" r="3.2"/>`).join('');
  for (const [ma, y, ate, n] of [[250, yAn, yNeo + 72, 'Triadobatrachus'], [190, yNeo, yNeo + 24, 'Prosalirus']]) s += `<path class="fossil" d="M${n1(X(ma))} ${n1(y)}V${n1(ate)}"/><g class="osso"><circle cx="${n1(X(ma))}" cy="${n1(ate)}" r="3.4"/></g>${texto(ma > 200 ? X(ma) - 8 : 34, ate + 17, `<tspan class="cient">${n}</tspan>`, 'class="era"')}`;
  s += PONTAS.map(([f, g], i) => `<circle class="ponta${g ? ' g-' + g : ''}" cx="${n1(hoje + 7)}" cy="${n1(Y(i))}" r="4.6"/><text x="${n1(hoje + 17)}" y="${n1(Y(i) + 4.6)}">${g ? `<tspan class="cient">${f}</tspan><tspan class="povo" dx="5">${nomes[g]}</tspan>` : f}</text>`).join('') + texto(hoje, A - 4, 'hoje', 'class="era" text-anchor="end"') + texto(X(270), A - 4, '270 milhões de anos', 'class="era"');
  return svg(360, A, s, 'Árvore das famílias de anuros do Brasil ao longo do tempo. Os anuros se separam das salamandras há 270 milhões de anos. As famílias com nome de sapo, de rã e de perereca aparecem misturadas, e quase todas saem de três pontos, há 66 milhões de anos', 'arvore');
}

export const FIGURAS = { dedo, pulo, pele, disco, glandula, espuma, arvore };
