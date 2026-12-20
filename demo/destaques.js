// Gera as imagens de destaque do README (docs/destaque-*.png) a partir dos prints do modo demo.
// Uso: node demo/destaques.js   (precisa do Microsoft Edge instalado)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const DOCS = path.join(RAIZ, 'docs');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-destaques-'));
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
// print da interface no idioma da imagem (tela.png em português, tela-en.png em inglês)
const url = (f, lang = 'pt') => 'file:///' + path.join(DOCS, lang === 'en' ? f.replace('.png', '-en.png') : f).replace(/\\/g, '/');

const W = 1600, H = 1000;
const TEXTOS = {
  pt: {
    sessoes: { tag: 'TELA DIVIDIDA', a: 'Rode até 4 sessões', b: 'ao mesmo tempo', sub: 'Quatro agentes do Claude Code lado a lado, cada um no seu painel.' },
    status: { tag: 'STATUS AO VIVO', a: 'Saiba na hora', b: 'quem terminou', sub: 'Amarelo trabalhando, verde finalizado, laranja esperando você.' },
    uso: { tag: 'ANEL DE USO', a: 'Seu limite do plano', b: 'sempre à vista', sub: 'Sessão de 5 horas e semana, sem abrir o navegador.' },
  },
  en: {
    sessoes: { tag: 'SPLIT VIEW', a: 'Run up to 4 sessions', b: 'at the same time', sub: 'Four Claude Code agents side by side, each in its own pane.' },
    status: { tag: 'LIVE STATUS', a: 'Know instantly', b: 'which one finished', sub: 'Yellow working, green done, orange waiting on you.' },
    uso: { tag: 'USAGE RING', a: 'Your plan limits', b: 'always in sight', sub: '5-hour session and weekly usage, no browser needed.' },
  },
};

const base = `
@font-face { font-family: G; src: url('https://cdn.jsdelivr.net/fontsource/fonts/space-grotesk@latest/latin-700-normal.ttf'); font-weight: 700; }
@font-face { font-family: G; src: url('https://cdn.jsdelivr.net/fontsource/fonts/space-grotesk@latest/latin-400-normal.ttf'); font-weight: 400; }
@font-face { font-family: M; src: url('https://cdn.jsdelivr.net/fontsource/fonts/jetbrains-mono@latest/latin-400-normal.ttf'); }
* { margin: 0; box-sizing: border-box; }
/* visual sóbrio: fundo liso, branco e cinza, laranja só num detalhe, sem brilho nem degradê */
body { width: ${W}px; height: ${H}px; overflow: hidden; font-family: G, 'Segoe UI', sans-serif; color: #ecebe7; background: #0d0f14; }
.tag { display: inline-flex; align-items: center; gap: 10px; font-family: M; font-size: 17px; letter-spacing: .12em; color: #8b949e; }
.tag i { width: 8px; height: 8px; border-radius: 2px; background: #ff7a45; }
h1 { font-weight: 700; letter-spacing: -.025em; line-height: 1.04; color: #ecebe7; }
h1 span { color: #6e7681; }
p { color: #8b949e; }
.shot { border-radius: 12px; border: 1px solid #2a2f37; box-shadow: 0 24px 60px #00000080; overflow: hidden; background-repeat: no-repeat; }
`;

function sessoes(t, lang) {
  return `<style>${base}
  .topo { position: absolute; top: 64px; left: 0; right: 0; text-align: center; }
  h1 { font-size: 76px; margin-top: 26px; } p { font-size: 26px; margin-top: 18px; }
  .shot { position: absolute; left: 120px; right: 120px; top: 370px; height: 760px; background-image: url('${url('tela.png', lang)}'); background-size: 100% auto; }
  .fade { position: absolute; left: 0; right: 0; bottom: 0; height: 160px; background: linear-gradient(transparent, #0d0f14); }
  </style><div class="topo"><span class="tag"><i></i>${t.tag}</span><h1>${t.a} <span>${t.b}</span></h1><p>${t.sub}</p></div><div class="shot"></div><div class="fade"></div>`;
}

function lado(t, img, recorte, lang) {
  // texto na esquerda, recorte ampliado do print na direita
  const [x, y, w, h, escala] = recorte;
  return `<style>${base}
  .txt { position: absolute; left: 110px; top: 0; bottom: 0; width: 640px; display: flex; flex-direction: column; justify-content: center; }
  h1 { font-size: 78px; margin-top: 28px; } p { font-size: 27px; margin-top: 24px; line-height: 1.4; }
  .shot { position: absolute; right: 110px; top: 50%; width: ${w * escala}px; height: ${h * escala}px; transform: translateY(-50%);
    background-image: url('${url(img, lang)}'); background-size: ${1600 * escala}px auto; background-position: -${x * escala}px -${y * escala}px; }
  </style><div class="txt"><span class="tag" style="align-self:flex-start"><i></i>${t.tag}</span><h1>${t.a}<br><span>${t.b}</span></h1><p>${t.sub}</p></div><div class="shot"></div>`;
}

const PECAS = {
  sessoes: (t, lang) => sessoes(t, lang),
  status: (t, lang) => lado(t, 'tela.png', [0, 418, 270, 290, 1.8], lang),
  uso: (t, lang) => lado(t, 'tela-uso.png', [0, 690, 270, 230, 1.9], lang),
};

for (const [lang, textos] of Object.entries(TEXTOS)) {
  for (const [nome, fn] of Object.entries(PECAS)) {
    const html = path.join(TMP, `${nome}-${lang}.html`);
    fs.writeFileSync(html, `<!doctype html><meta charset="utf-8">${fn(textos[nome], lang)}`);
    const png = path.join(DOCS, `destaque-${nome}-${lang}.png`);
    execFileSync(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
      `--window-size=${W},${H}`, '--virtual-time-budget=4000', `--screenshot=${png}`, 'file:///' + html.replace(/\\/g, '/')], { stdio: 'ignore' });
    console.log('ok', path.basename(png));
  }
}

// vitrine dos temas: grade 2x2 com os prints gravados com --tema (docs/tela-<tema>.png)
const TEMAS_VITRINE = [['dracula', 'Dracula'], ['tokyonight', 'Tokyo Night'], ['nord', 'Nord'], ['gruvbox', 'Gruvbox']];
if (TEMAS_VITRINE.every(([id]) => fs.existsSync(path.join(DOCS, `tela-${id}.png`)))) {
  const html = path.join(TMP, 'temas.html');
  fs.writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>${base}
  .grade { position: absolute; inset: 40px; display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
  figure { margin: 0; } .shot { width: 100%; aspect-ratio: 1600 / 920; background-size: cover; }
  figcaption { margin-top: 12px; font-family: M; font-size: 17px; letter-spacing: .1em; color: #8b949e; text-transform: uppercase; }
  </style><div class="grade">${TEMAS_VITRINE.map(([id, nome]) => `<figure><div class="shot" style="background-image:url('${url(`tela-${id}.png`)}')"></div><figcaption>${nome}</figcaption></figure>`).join('')}</div>`);
  const png = path.join(DOCS, 'temas.png');
  execFileSync(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    `--window-size=${W},1080`, '--virtual-time-budget=4000', `--screenshot=${png}`, 'file:///' + html.replace(/\\/g, '/')], { stdio: 'ignore' });
  console.log('ok temas.png');
}
