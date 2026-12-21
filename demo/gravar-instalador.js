// Grava o GIF do instalador (docs/instalador.gif): roda o install.ps1 de verdade num terminal falso
// (xterm.js) e captura os quadros. O caminho da pasta vira C:\Users\you\HiveCLI, sem dado nenhum seu.
//   node_modules\electron\dist\electron.exe demo\gravar-instalador.js   (precisa do ffmpeg no PATH)
const { app, BrowserWindow } = require('electron');
const pty = require('node-pty');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const QUADROS = path.join(os.tmpdir(), 'hive-gif-quadros');
const DEST = path.join(os.tmpdir(), 'HiveCLI-gif');
const SAIDA = path.join(RAIZ, 'docs', 'instalador.gif');
const VIDEO = process.argv.find((a) => a.endsWith('.mp4')); // opcional: também gera um mp4 (pra postar)
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

fs.rmSync(QUADROS, { recursive: true, force: true });
try { fs.rmSync(DEST, { recursive: true, force: true }); } catch {}
fs.mkdirSync(QUADROS, { recursive: true });

app.whenReady().then(async () => {
  const win = new BrowserWindow({ useContentSize: true, width: 1100, height: 640, show: true, frame: false, backgroundColor: '#0d0f14',
    webPreferences: { nodeIntegration: true, contextIsolation: false, offscreen: process.argv.some((x) => x.startsWith('--video=')) } });
  await win.loadFile(path.join(__dirname, 'terminal.html'));
  await dormir(700);
  const escrever = (t) => win.webContents.send('escrever', t);
  const VID = process.argv.find((x) => x.startsWith('--video='))?.slice(8);
  const marcas = {};
  let parar = null;
  if (VID) { parar = require('./filmar')(win, VID); await dormir(400); }
  const marcar = (n) => { if (parar && !(n in marcas)) marcas[n] = parar.desde(); };

  // captura contínua, marcando a fase (a espera do npm é acelerada no GIF)
  const quadros = [];
  let fase = 'inicio', gravando = !process.argv.some((x) => x.startsWith('--video='));
  (async () => {
    while (gravando) {
      const t = Date.now();
      const img = await win.webContents.capturePage();
      if (!img.isEmpty()) {
        const nome = `q${String(quadros.length).padStart(4, '0')}.png`;
        fs.writeFileSync(path.join(QUADROS, nome), img.toPNG());
        quadros.push({ nome, t, fase });
      }
      await dormir(Math.max(0, 85 - (Date.now() - t)));
    }
  })();

  // um PowerShell de verdade, com o prompt neutro; o comando é digitado dentro dele
  const caminhos = [DEST, DEST.replace(/\\/g, '/')];
  const p = pty.spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command',
    "function prompt { 'PS C:\\Users\\you> ' }; Clear-Host"], {
    name: 'xterm-256color', cols: 106, rows: 26, cwd: os.homedir(),
    env: { ...process.env, HIVE_DIR: DEST, HIVE_SEM_ATALHO: '1', HIVE_NAO_ABRIR: '1', HIVE_LANG: process.argv.includes('--pt') ? 'pt' : 'en', WT_SESSION: 'gif' },
  });
  let terminou = false;
  p.onData((d) => {
    for (const c of caminhos) d = d.split(c).join('C:\\Users\\you\\HiveCLI');
    if (/(?:Installing dependencies|Instalando depend)/.test(d) && fase === 'rodando') { fase = 'npm'; marcar('npm'); }
    if (/✓[\s\S]{0,24}(?:Installing dependencies|Instalando depend)/.test(d)) { fase = 'depois'; marcar('npmFim'); }
    if (/All set|Pronto!/.test(d)) marcar('pronto');
    if (fase === 'depois' && /PS C:\\Users\\you> $/.test(d.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ''))) terminou = true;
    escrever(d);
  });
  await dormir(2500); // PowerShell abrindo
  quadros.length = 0; // começa o GIF já com o prompt na tela
  await dormir(600);
  marcar('digitar');
  // o comando real do README (instalador publicado no GitHub)
  for (const ch of 'irm https://raw.githubusercontent.com/arthurbarreto07/HiveCLI/main/install.ps1 | iex') {
    p.write(ch); await dormir(16);
  }
  await dormir(400);
  fase = 'rodando';
  p.write('\r');
  for (let k = 0; k < 600 && !terminou; k++) await dormir(100);
  await dormir(1200);
  gravando = false;
  await dormir(300);
  try { p.kill(); } catch {}
  if (VID) {
    marcar('fim'); await parar();
    fs.writeFileSync(VID.replace(/\.mp4$/, '.json'), JSON.stringify(marcas, null, 2));
    console.log('vídeo:', VID, marcas);
    try { fs.rmSync(DEST, { recursive: true, force: true }); } catch {}
    app.quit(); return;
  }

  // monta o GIF: durações reais, mas a espera do npm fica 7x mais curta
  const lista = [];
  quadros.forEach((q, i) => {
    if (q.fase === 'npm' && i % 7) return;
    const prox = quadros[i + 1];
    const dur = prox ? Math.min(0.2, (prox.t - q.t) / 1000) * 0.7 : 2.2; // 1.4x mais rápido, pausa no fim
    lista.push(`file '${path.join(QUADROS, q.nome).replace(/\\/g, '/')}'\nduration ${dur.toFixed(3)}`);
  });
  lista.push(`file '${path.join(QUADROS, quadros[quadros.length - 1].nome).replace(/\\/g, '/')}'`);
  const arqLista = path.join(QUADROS, 'lista.txt');
  fs.writeFileSync(arqLista, lista.join('\n'));
  const filtro = 'fps=14,scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4';
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', arqLista, '-vf', filtro, SAIDA]);
  if (VIDEO) execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', arqLista, '-vf', 'fps=30,scale=1000:-2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '20', VIDEO]);
  console.log('GIF:', SAIDA, (fs.statSync(SAIDA).size / 1024).toFixed(0) + ' KB', '| quadros:', quadros.length, '| no GIF:', lista.length - 1);
  try { fs.rmSync(DEST, { recursive: true, force: true }); } catch {} // o antivírus às vezes segura um arquivo
  app.quit();
});
