// Abre o Hive em modo demonstração: uma "casa" falsa com conversas de exemplo,
// projetos, uso e quatro sessões do agente de demo, sem tocar nas suas conversas de verdade.
//   npm run demo                 → abre pra você olhar
//   npm run demo -- --gravar     → grava os prints e o GIF em docs/ (precisa do ffmpeg)
//   npm run demo -- --en         → interface e conversas em inglês (prints viram *-en.png)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const BASE = path.join(os.tmpdir(), 'nexus-demo');
const CASA = path.join(BASE, 'casa');
const DADOS = path.join(BASE, 'dados');
fs.rmSync(BASE, { recursive: true, force: true });

const EN = process.argv.includes('--en');
const TEMA = process.argv.includes('--tema') ? process.argv[process.argv.indexOf('--tema') + 1] : null; // ex.: --tema dracula
const SUF = (EN ? '-en' : '') + (process.argv.includes('--tema') ? '-' + process.argv[process.argv.indexOf('--tema') + 1] : '');
const agora = Date.now();
const H = 3600e3;
const TITULOS_EN = {
  'Refatorar auth com JWT': 'Refactor auth with JWT', 'Landing page com hero 3D': 'Landing page with 3D hero',
  'Corrigir testes de pagamento': 'Fix flaky payment tests', 'Migrar banco pro Postgres 17': 'Migrate DB to Postgres 17',
  'Rate limiter da API pública': 'Public API rate limiter', 'Tokens de dark mode': 'Dark mode tokens',
  'Cache no pipeline de CI': 'CI pipeline caching', 'Webhooks do Stripe com retry': 'Stripe webhooks with retry',
  'E-mails de onboarding': 'Onboarding emails', 'Preview deploys na Vercel': 'Vercel preview deploys',
};
const SESSOES = [
  { id: 'a1f3c2d4-0001-4000-8000-000000000001', titulo: 'Refatorar auth com JWT', pasta: 'acme-saas', idade: 0.1 },
  { id: 'a1f3c2d4-0002-4000-8000-000000000002', titulo: 'Landing page com hero 3D', pasta: 'acme-saas', idade: 0.2 },
  { id: 'a1f3c2d4-0003-4000-8000-000000000003', titulo: 'Corrigir testes de pagamento', pasta: 'app-mobile', idade: 0.3 },
  { id: 'a1f3c2d4-0004-4000-8000-000000000004', titulo: 'Migrar banco pro Postgres 17', pasta: 'infra', idade: 0.4 },
  { id: 'b2e4d6f8-0005-4000-8000-000000000005', titulo: 'Rate limiter da API pública', pasta: 'acme-saas', idade: 2 },
  { id: 'b2e4d6f8-0006-4000-8000-000000000006', titulo: 'Tokens de dark mode', pasta: 'acme-saas', idade: 5 },
  { id: 'b2e4d6f8-0007-4000-8000-000000000007', titulo: 'Cache no pipeline de CI', pasta: 'infra', idade: 9 },
  { id: 'b2e4d6f8-0008-4000-8000-000000000008', titulo: 'Webhooks do Stripe com retry', pasta: 'acme-saas', idade: 26 },
  { id: 'b2e4d6f8-0009-4000-8000-000000000009', titulo: 'E-mails de onboarding', pasta: 'app-mobile', idade: 50 },
  { id: 'b2e4d6f8-0010-4000-8000-000000000010', titulo: 'Preview deploys na Vercel', pasta: 'infra', idade: 75 },
];

if (EN) for (const s of SESSOES) s.titulo = TITULOS_EN[s.titulo] || s.titulo;

// conversas de exemplo em ~/.claude/projects (formato do Claude Code)
for (const s of SESSOES) {
  const cwd = path.join(CASA, 'dev', s.pasta);
  fs.mkdirSync(cwd, { recursive: true });
  const dir = path.join(CASA, '.claude', 'projects', cwd.replace(/[:\\/.]/g, '-'));
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, s.id + '.jsonl');
  fs.writeFileSync(f, [
    { type: 'user', sessionId: s.id, cwd, uuid: s.id + '-u', message: { role: 'user', content: s.titulo } },
    { type: 'ai-title', aiTitle: s.titulo, sessionId: s.id },
  ].map((o) => JSON.stringify(o)).join('\n') + '\n');
  const t = new Date(agora - s.idade * H);
  fs.utimesSync(f, t, t);
}
fs.mkdirSync(path.join(CASA, '.claude', 'sessions'), { recursive: true });

// dados do Hive: projetos com ícone, uso e o workspace com 4 sessões
fs.mkdirSync(DADOS, { recursive: true });
const icone = (a, b, letra) => 'data:image/svg+xml;base64,' + Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="96" height="96" fill="url(#g)"/><text x="48" y="64" font-family="Segoe UI,Arial" font-weight="800" font-size="46" fill="#fff" text-anchor="middle">${letra}</text></svg>`).toString('base64');
fs.writeFileSync(path.join(DADOS, 'projetos.json'), JSON.stringify([
  // só parte das conversas fica em projeto: o resto aparece em Recentes
  { id: 'p1', nome: 'ACME SAAS', sessoes: [SESSOES[0].id, SESSOES[1].id, SESSOES[4].id], aberto: false, desktop: false, icone: icone('#ff7a45', '#c2185b', 'A') },
  { id: 'p2', nome: 'APP MOBILE', sessoes: [SESSOES[2].id], aberto: false, desktop: false, icone: icone('#7c4dff', '#00b0ff', 'M') },
  { id: 'p3', nome: 'INFRA', sessoes: [SESSOES[3].id], aberto: false, desktop: false, icone: icone('#00c853', '#00897b', 'I') },
], null, 2));
fs.writeFileSync(path.join(DADOS, 'uso-statusline.json'), JSON.stringify({
  quando: agora, rate_limits: { five_hour: { used_percentage: 42, resets_at: Math.floor((agora + 2.3 * H) / 1000) }, seven_day: { used_percentage: 61, resets_at: Math.floor((agora + 76 * H) / 1000) } },
}));
fs.writeFileSync(path.join(DADOS, 'workspace.json'), JSON.stringify({
  layout: 4,
  itens: SESSOES.slice(0, 4).map((s) => ({ agente: 'claude', sessionId: s.id, cwd: path.join(CASA, 'dev', s.pasta), titulo: s.titulo })),
}));

// config do demo: o "claude" vira o agente de demonstração
const cmd = path.join(__dirname, 'agente-demo.cmd');
fs.writeFileSync(path.join(BASE, 'config.demo.json'), JSON.stringify({
  comando: cmd, argumentos: [], pastaInicial: path.join(CASA, 'dev'), idioma: EN ? 'english' : 'portuguese', idiomaApp: EN ? 'en' : 'pt', ...(TEMA ? { visual: TEMA } : {}),
}));

const gravar = process.argv.includes('--gravar');
const electron = require(path.join(RAIZ, 'node_modules', 'electron'));
const filho = spawn(electron, [RAIZ, `--user-data-dir=${DADOS}`], {
  stdio: 'inherit',
  env: {
    ...process.env,
    USERPROFILE: CASA, HOME: CASA,
    HIVE_CONFIG: path.join(BASE, 'config.demo.json'),
    HIVE_TESTE: 'demo',
    HIVE_IDIOMA: EN ? 'en' : 'pt',
    ...(gravar ? { HIVE_GRAVAR: path.join(BASE, 'gravacao') } : {}),
  },
});
filho.on('exit', (code) => {
  if (!gravar) return;
  const g = path.join(BASE, 'gravacao');
  const docs = path.join(RAIZ, 'docs');
  fs.mkdirSync(docs, { recursive: true });
  for (const f of fs.readdirSync(g).filter((x) => x.endsWith('.png') && !/^[qb]\d/.test(x))) fs.copyFileSync(path.join(g, f), path.join(docs, f.replace('.png', SUF + '.png')));
  // animação da tela de boas-vindas (HIVE_GRAVAR_NOVOS)
  if (fs.existsSync(path.join(g, 'b0000.png'))) require('child_process').spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '7', '-i', path.join(g, 'b%04d.png'),
    '-vf', 'tpad=stop_mode=clone:stop_duration=2.5,crop=iw:ih*0.62:0:ih*0.12,scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
    '-loop', '0', path.join(docs, 'boas-vindas.gif')], { stdio: 'inherit' });
  // GIF animado a partir dos quadros (se tiver ffmpeg)
  const gif = TEMA || process.env.HIVE_GRAVAR_NOVOS ? { status: 1 } : require('child_process').spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '10', '-i', path.join(g, 'q%04d.png'),
    '-vf', 'scale=1200:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
    '-loop', '0', path.join(docs, `demo${SUF}.gif`)], { stdio: 'inherit' });
  console.log('prints copiados pra docs/' + (gif.status === 0 ? ` (+ demo${SUF}.gif)` : TEMA ? '' : ' (GIF não gerado: instale o ffmpeg)'));
  process.exit(code || 0);
});
