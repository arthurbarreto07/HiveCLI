const { app, BrowserWindow, ipcMain, dialog, Menu, shell, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const pty = require('node-pty');

// config.json = padrão do projeto; config.local.json (fora do git) = suas preferências por cima
const config = (() => {
  const ler = (f) => { try { return JSON.parse(fs.readFileSync(path.resolve(__dirname, f), 'utf8')); } catch { return {}; } };
  // HIVE_CONFIG aponta pra outro arquivo (ex.: o modo demo dos prints) em vez do config.local.json
  return { ...ler('config.json'), ...ler(process.env.HIVE_CONFIG || 'config.local.json') };
})();
// idioma da interface (pt/en). "auto" segue o idioma do Windows; HIVE_IDIOMA força (prints do README)
let IDIOMA_APP = null;
function idiomaApp() {
  if (IDIOMA_APP) return IDIOMA_APP;
  // a escolha feita no próprio Hive (tela de boas-vindas ou menu 🎨) vale mais que o config
  const pedido = process.env.HIVE_IDIOMA || lerPrefs().idiomaApp || config.idiomaApp || 'auto';
  const sistema = (() => { try { return app.getPreferredSystemLanguages?.()[0] || app.getLocale(); } catch { return 'en'; } })();
  IDIOMA_APP = pedido === 'auto' ? (/^pt/i.test(sistema) ? 'pt' : 'en') : (pedido === 'pt' ? 'pt' : 'en');
  return IDIOMA_APP;
}
const EN = () => idiomaApp() === 'en';
// preferências escolhidas na própria interface (ficam por PC, fora do git)
const ARQ_PREFS = () => path.join(app.getPath('userData'), 'preferencias.json');
function lerPrefs() { try { return JSON.parse(fs.readFileSync(ARQ_PREFS(), 'utf8')); } catch { return {}; } }
// idioma das respostas do Claude: "auto" acompanha a interface
const idiomaRespostas = () => (!config.idioma || config.idioma === 'auto' ? (EN() ? 'english' : 'portuguese') : config.idioma);
const PASTA_PROJETOS = path.join(os.homedir(), '.claude', 'projects');
// dados do Hive (projetos, workspace, nomes) sempre na mesma pasta, mesmo que o nome do pacote mude
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', path.join(app.getPath('appData'), 'meu-terminal'));

let win;
const sessoes = new Map(); // id -> { pty, info }
let proximoId = 1;

// acha o executável no PATH (o node-pty no Windows precisa do caminho completo)
function resolverComando(cmd) {
  if (path.isAbsolute(cmd) && fs.existsSync(cmd)) return cmd;
  // o claude do instalador oficial (exe nativo) tem prioridade sobre atalhos do npm/bun no PATH
  if (cmd === 'claude' && process.platform === 'win32') {
    const nativo = path.join(os.homedir(), '.local', 'bin', 'claude.exe');
    if (fs.existsSync(nativo)) return nativo;
  }
  const exts = (process.env.PATHEXT || '.EXE;.CMD;.BAT').split(';').map((e) => e.toLowerCase());
  const pastas = [
    ...(process.env.PATH || '').split(path.delimiter),
    path.join(os.homedir(), '.local', 'bin'),
  ].filter(Boolean);
  for (const pasta of pastas) {
    // o app Claude Desktop também deixa um claude.exe no PATH: abrir ele no lugar do Claude Code dá "Script not found"
    if (cmd === 'claude' && /AnthropicClaude|WindowsApps|[\\/]Claude[\\/]?$/i.test(pasta)) continue;
    // extensões antes do nome puro: o npm cria um "codex" sem extensão (script bash) que o Windows não roda
    for (const ext of [...exts, '']) {
      const c = path.join(pasta, cmd + ext);
      try { if (fs.statSync(c).isFile()) return c; } catch {}
    }
  }
  return cmd;
}
// agentes que o Hive sabe abrir
const AGENTES = {
  claude: { comando: config.comando || 'claude', argumentos: config.argumentos || [] },
  codex: { comando: 'codex', argumentos: [] },
  ...(config.agentes || {}),
};
for (const a of Object.values(AGENTES)) a.caminho = resolverComando(a.comando);

function enviar(canal, dados) {
  if (win && !win.isDestroyed()) win.webContents.send(canal, dados);
}

// ---------- sessões ao vivo ----------
function abrirSessao({ agente = 'claude', cwd, resumeId, fork, teleport, remoteControl, titulo, cols, rows }) {
  const id = String(proximoId++);
  const ag = AGENTES[agente] || AGENTES.claude;
  const pasta = cwd && fs.existsSync(cwd) ? cwd : (fs.existsSync(config.pastaInicial) ? config.pastaInicial : os.homedir());
  const args = [...ag.argumentos];
  if (agente === 'claude') {
    {
      // respostas sempre no idioma escolhido (os textos fixos da interface do Claude Code não têm tradução)
      // status line própria: além do texto, grava os limites de uso pro anel da barra lateral
      const idioma = idiomaRespostas();
      const statusLine = { type: 'command', command: `node "${path.join(__dirname, 'statusline.js').replace(/\\/g, '/')}" "${ARQ_USO_SL().replace(/\\/g, '/')}"` };
      // vai num arquivo, não como texto: JSON com aspas na linha de comando se perde quando o claude
      // passa por um atalho (claude.cmd do npm, shim do bun…) e vira "error: Script not found"
      const arqSettings = path.join(app.getPath('userData'), 'hive-settings.json');
      try { fs.writeFileSync(arqSettings, JSON.stringify({ language: idioma, statusLine }, null, 2)); args.push('--settings', arqSettings); }
      catch { args.push('--settings', JSON.stringify({ language: idioma, statusLine })); }
      args.push('--append-system-prompt', idioma === 'portuguese' ? 'Sempre responda em português do Brasil.' : `Always answer in ${idioma}.`);
    }
    if (resumeId) args.push('--resume', resumeId);
    if (resumeId && fork) args.push('--fork-session');
    if (teleport) args.push('--teleport'); // puxa pra cá uma sessão que roda na nuvem (abre a lista delas) // sessão aberta em outro lugar: abre uma cópia com todo o histórico
    if (remoteControl) args.push('--remote-control', `${config.nome}-${id}`);
    // Sem nome fixo: um --name trava o título e o Claude deixa de criar o título automático
    // (ex.: "Site Ousadia iPhones"). Só usa se alguém puser config.nomeSessao de propósito.
    if (!resumeId && !teleport && config.nomeSessao) args.push('--name', config.nomeSessao);
  }

  const env = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor', FORCE_COLOR: '3' };
  delete env.NO_COLOR; // seu Windows tem NO_COLOR=1, que deixava o Claude sem cor

  // não achou na abertura? procura de novo (a pessoa pode ter instalado depois)
  if (!path.isAbsolute(ag.caminho)) ag.caminho = resolverComando(ag.comando);

  // .cmd/.bat (ex.: codex do npm) precisam rodar pelo cmd.exe
  let arquivo = ag.caminho;
  let argv = args;
  if (!path.isAbsolute(arquivo) && process.platform === 'win32') {
    // nem sinal do agente: explica no próprio painel em vez de um erro críptico
    const nome = agente === 'codex' ? 'Codex' : 'Claude Code';
    const como = agente === 'codex' ? 'npm install -g @openai/codex' : 'irm https://claude.ai/install.ps1 | iex';
    const msg = EN()
      ? [`${nome} was not found on this PC.`, '', 'Install it in PowerShell:', `  ${como}`, '', 'Then open a new session here.']
      : [`O ${nome} não foi encontrado neste PC.`, '', 'Instale pelo PowerShell:', `  ${como}`, '', 'Depois abra uma nova sessão aqui.'];
    arquivo = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    argv = ['-NoProfile', '-Command', '[Console]::OutputEncoding = [Text.Encoding]::UTF8; ' + msg.map((l) => `Write-Host '${l.replace(/'/g, "''")}'`).join('; ')];
  }
  if (/\.(cmd|bat)$/i.test(arquivo)) {
    argv = ['/d', '/s', '/c', arquivo, ...args];
    arquivo = process.env.ComSpec || 'cmd.exe';
  }

  const p = pty.spawn(arquivo, argv, {
    name: 'xterm-256color',
    cols: cols || 100,
    rows: rows || 30,
    cwd: pasta,
    env,
    useConpty: true,
  });
  const info = {
    id,
    agente,
    resumeId: resumeId || null,
    fork: !!fork,
    titulo: titulo || (resumeId ? 'Sessão retomada' : (agente === 'codex' ? `Codex ${id}` : `Sessão ${id}`)),
    pasta,
    remoteControl: !!remoteControl,
    viva: true,
  };
  sessoes.set(id, { pty: p, info });
  p.onData((data) => enviar('pty:data', { id, data }));
  p.onExit(({ exitCode }) => {
    info.viva = false;
    enviar('pty:exit', { id, exitCode });
  });
  return info;
}

function fecharSessao(id) {
  const s = sessoes.get(id);
  if (!s) return;
  try { s.pty.kill(); } catch {}
  sessoes.delete(id);
}

// ---------- sessões rodando no PC (~/.claude/sessions) ----------
const PASTA_ATIVAS = path.join(os.homedir(), '.claude', 'sessions');

function processoVivo(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

function listarAtivas() {
  if (!fs.existsSync(PASTA_ATIVAS)) return [];
  const nossas = new Map(); // pid -> id da aba no Hive
  for (const [id, s] of sessoes) if (s.info.viva) nossas.set(s.pty.pid, id);

  const lista = [];
  for (const f of fs.readdirSync(PASTA_ATIVAS)) {
    if (!f.endsWith('.json')) continue;
    let o;
    try { o = JSON.parse(fs.readFileSync(path.join(PASTA_ATIVAS, f), 'utf8')); } catch { continue; }
    if (!o.pid || !processoVivo(o.pid)) continue;
    const nexusId = nossas.get(o.pid) || null;
    lista.push({
      pid: o.pid,
      sessionId: o.sessionId,
      nome: o.name && o.name !== NOME_PADRAO ? o.name : null,
      titulo: o.sessionId ? tituloDaConversa(o.sessionId) : null,
      pasta: o.cwd,
      status: o.status || 'idle',           // idle | busy | waiting
      origem: nexusId ? 'nexus'
        : o.entrypoint === 'claude-desktop' ? 'desktop'
        : o.entrypoint === 'claude-vscode' ? 'vscode' : 'cli',
      remoteControl: !!o.bridgeSessionId,
      nexusId,
      desde: o.startedAt,
    });
  }
  lista.sort((a, b) => (b.desde || 0) - (a.desde || 0));
  return lista;
}

// ---------- nomes que você dá às sessões (botão direito > Renomear) ----------
const ARQ_APELIDOS = () => path.join(app.getPath('userData'), 'apelidos.json');
function lerApelidos() {
  try { return JSON.parse(fs.readFileSync(ARQ_APELIDOS(), 'utf8')); } catch { return {}; }
}
function salvarApelidos(a) { fs.writeFileSync(ARQ_APELIDOS(), JSON.stringify(a, null, 2)); }

function arquivoDaSessao(sessionId) {
  if (!sessionId || !fs.existsSync(PASTA_PROJETOS)) return null;
  for (const dir of fs.readdirSync(PASTA_PROJETOS)) {
    const f = path.join(PASTA_PROJETOS, dir, `${sessionId}.jsonl`);
    if (fs.existsSync(f)) return f;
  }
  return null;
}

function renomear(sessionId, nome) {
  const ap = lerApelidos();
  nome = (nome || '').trim();
  if (nome) ap[sessionId] = nome; else delete ap[sessionId];
  salvarApelidos(ap);
  // se a sessão não está rodando, grava o nome no próprio Claude também (aparece no /resume)
  const rodando = listarAtivas().some((a) => a.sessionId === sessionId);
  const arq = arquivoDaSessao(sessionId);
  if (nome && arq && !rodando) {
    fs.appendFileSync(arq, JSON.stringify({ type: 'custom-title', customTitle: nome, sessionId }) + '\n');
  }
  return true;
}

async function apagar(sessionId, titulo) {
  if (!sessionId) {
    await dialog.showMessageBox(win, { type: 'info', message: (EN() ? 'This session has no saved conversation yet.' : 'Essa sessão ainda não tem conversa salva.'), detail: (EN() ? 'Send at least one message in it, or just close it.' : 'Mande pelo menos uma mensagem nela, ou só feche.') });
    return false;
  }
  // espera até 3s caso a sessão tenha acabado de ser fechada
  for (let i = 0; i < 15 && listarAtivas().some((a) => a.sessionId === sessionId); i++) {
    await new Promise((r) => setTimeout(r, 200));
  }
  const aberta = listarAtivas().find((a) => a.sessionId === sessionId);
  if (aberta) {
    // está rodando em outro lugar: oferece encerrar o processo e apagar
    const onde = EN()
      ? ({ desktop: 'in Claude Desktop', vscode: 'in VS Code', cli: 'in another terminal', nexus: 'here in Hive' }[aberta.origem] || 'somewhere else')
      : ({ desktop: 'no Claude Desktop', vscode: 'no VS Code', cli: 'em outro terminal', nexus: 'aqui no Hive' }[aberta.origem] || 'em outro lugar');
    const r = await dialog.showMessageBox(win, {
      type: 'warning',
      buttons: (EN() ? ['End it and move to Recycle Bin', 'Cancel'] : ['Encerrar e mover pra Lixeira', 'Cancelar']),
      defaultId: 1, cancelId: 1,
      message: EN() ? `Delete "${titulo}"?` : `Apagar "${titulo}"?`,
      detail: EN() ? `It is running ${onde}. Hive will end it there and send the conversation to the Windows Recycle Bin (you can restore it from there).` : `Ela está rodando ${onde}. O Hive vai encerrar ela lá e mandar a conversa pra Lixeira do Windows (dá pra restaurar de lá).`,
    });
    if (r.response !== 0) return false;
    try { process.kill(aberta.pid); } catch {}
    for (let i = 0; i < 25 && processoVivo(aberta.pid); i++) await new Promise((res) => setTimeout(res, 200));
    if (processoVivo(aberta.pid)) {
      await dialog.showMessageBox(win, { type: 'error', message: (EN() ? 'Could not end the session.' : 'Não consegui encerrar a sessão.'), detail: EN() ? `Close it ${onde} and try again.` : `Feche ela ${onde} e tente de novo.` });
      return false;
    }
  }
  const arq = arquivoDaSessao(sessionId);
  if (!arq) {
    await dialog.showMessageBox(win, { type: 'info', message: (EN() ? 'Could not find this conversation file.' : 'Não achei o arquivo dessa conversa.'), detail: (EN() ? 'It may have been deleted already.' : 'Ela pode já ter sido apagada.') });
    return 'sumiu';
  }
  if (!aberta) {
    const r = await dialog.showMessageBox(win, {
      type: 'warning',
      buttons: (EN() ? ['Move to Recycle Bin', 'Cancel'] : ['Mover pra Lixeira', 'Cancelar']),
      defaultId: 1, cancelId: 1,
      message: EN() ? `Delete "${titulo}"?` : `Apagar "${titulo}"?`,
      detail: (EN() ? 'The conversation goes to the Windows Recycle Bin (you can restore it from there).' : 'A conversa vai pra Lixeira do Windows (dá pra restaurar de lá).'),
    });
    if (r.response !== 0) return false;
  }
  try {
    await shell.trashItem(arq);
    // a pasta de anexos/subagentes da sessão, se existir, vai junto
    const pastaExtra = arq.replace(/\.jsonl$/, '');
    if (fs.existsSync(pastaExtra)) await shell.trashItem(pastaExtra).catch(() => {});
  } catch (e) {
    await dialog.showMessageBox(win, { type: 'error', message: (EN() ? 'Could not delete it.' : 'Não consegui apagar.'), detail: `${e.message}\n\n${EN() ? 'File' : 'Arquivo'}: ${arq}` });
    return false;
  }
  const ap = lerApelidos(); delete ap[sessionId]; salvarApelidos(ap);
  // tira a conversa apagada dos projetos
  const pj = lerProjetos();
  for (const p of pj) p.sessoes = p.sessoes.filter((s) => s !== sessionId);
  salvarProjetos(pj);
  return true;
}

// ---------- projetos (grupos de sessões que você monta) ----------
const ARQ_PROJETOS = () => path.join(app.getPath('userData'), 'projetos.json');
function lerProjetos() {
  try { const p = JSON.parse(fs.readFileSync(ARQ_PROJETOS(), 'utf8')); return Array.isArray(p) ? p : []; } catch { return []; }
}
function salvarProjetos(p) { fs.writeFileSync(ARQ_PROJETOS(), JSON.stringify(p, null, 2)); return true; }

// ---------- histórico (~/.claude/projects) ----------
function lerTrecho(arquivo, bytes, doFim = false) {
  const fd = fs.openSync(arquivo, 'r');
  try {
    const tam = fs.fstatSync(fd).size;
    const inicio = doFim ? Math.max(0, tam - bytes) : 0;
    const buf = Buffer.alloc(Math.min(bytes, tam));
    const n = fs.readSync(fd, buf, 0, buf.length, inicio);
    return buf.toString('utf8', 0, n);
  } finally { fs.closeSync(fd); }
}
const lerInicio = (a) => lerTrecho(a, 256 * 1024);

// o Claude terminou mesmo a vez dele? (última mensagem da conversa é uma resposta final, sem ferramenta pendente)
// devolve o id dessa resposta, pra avisar uma vez só por resposta; null = ainda está no meio do trabalho
function respostaFinal(sessionId) {
  const arq = arquivoDaSessao(sessionId);
  if (!arq) return null;
  let linhas;
  try { linhas = lerTrecho(arq, 256 * 1024, true).split('\n'); } catch { return null; }
  for (let i = linhas.length - 1; i >= 0; i--) {
    let o;
    try { o = JSON.parse(linhas[i]); } catch { continue; }
    if (o.isSidechain) continue;
    if (o.type === 'user') return null; // depois da última resposta veio mensagem/resultado de ferramenta
    if (o.type === 'assistant') {
      const m = o.message || {};
      if (m.stop_reason !== 'end_turn') return null;
      const temTexto = Array.isArray(m.content) ? m.content.some((c) => c.type === 'text' && c.text?.trim()) : true;
      return temTexto ? (o.uuid || m.id || null) : null;
    }
  }
  return null;
}
ipcMain.handle('respostaFinal', (_e, sessionId) => respostaFinal(sessionId));

// título mais recente que o Claude deu pra conversa (fica espalhado pelo arquivo, pega o do fim)
function tituloDoFim(arquivo) {
  const txt = lerTrecho(arquivo, 512 * 1024, true);
  const re = /"(customTitle|aiTitle)":"((?:[^"\\]|\\.)*)"/g;
  let m, custom = null, ai = null;
  while ((m = re.exec(txt))) {
    try { const v = JSON.parse(`"${m[2]}"`); if (m[1] === 'customTitle') custom = v; else ai = v; } catch {}
  }
  return (custom && custom !== NOME_PADRAO ? custom : null) || ai;
}

// ---------- títulos ----------
// "Claude Code em NEXUS CLI" foi o nome fixo de uma versão antiga: não conta como título de verdade
const NOME_PADRAO = 'Claude Code em NEXUS CLI';
const ARQ_TITULOS = () => path.join(app.getPath('userData'), 'titulos-auto.json');
let titulosAuto = null;
const lerTitulosAuto = () => (titulosAuto ??= (() => { try { return JSON.parse(fs.readFileSync(ARQ_TITULOS(), 'utf8')); } catch { return {}; } })());
const gerando = new Set();
const tentouTitulo = new Map();

// primeiras mensagens do usuário (pra dar assunto ao título)
function primeirasMensagens(arquivo, max = 3) {
  const msgs = [];
  for (const linha of lerInicio(arquivo).split('\n')) {
    if (!linha.trim()) continue;
    let o; try { o = JSON.parse(linha); } catch { continue; }
    if (o.type !== 'user' || o.isMeta) continue;
    const t = textoDaMensagem(o.message);
    if (t && !t.trim().startsWith('<')) msgs.push(t.replace(/\[Image #\d+\]/g, '').trim().slice(0, 600));
    if (msgs.length >= max) break;
  }
  return msgs.filter(Boolean);
}

// conversa sem título nenhum: pede pro Haiku um título curto, uma vez só, e guarda no Hive
function gerarTitulo(sessionId, arquivo) {
  if (gerando.has(sessionId) || lerTitulosAuto()[sessionId] || !AGENTES.claude?.caminho) return;
  const msgs = primeirasMensagens(arquivo);
  if (!msgs.length) return;
  // tenta no máximo a cada 10 min por conversa (se o Haiku falhar, não fica martelando)
  if (Date.now() - (tentouTitulo.get(sessionId) || 0) < 600000) return;
  tentouTitulo.set(sessionId, Date.now());
  gerando.add(sessionId);
  const prompt = EN()
    ? 'Give a short title (2 to 6 words, English, no quotes, no final period) for a conversation that starts like this:\n\n'
      + msgs.map((m) => '- ' + m).join('\n') + '\n\nReply with the title only.'
    : 'Dê um título curto (2 a 6 palavras, português do Brasil, sem aspas, sem ponto final) para uma conversa que começa assim:\n\n'
      + msgs.map((m) => '- ' + m).join('\n') + '\n\nResponda só com o título.';
  let saida = '';
  let filho;
  try {
    filho = require('child_process').spawn(AGENTES.claude.caminho,
      ['-p', '--model', 'haiku', '--no-session-persistence', '--tools', '', '--setting-sources', ''],
      { cwd: os.homedir(), windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  } catch { gerando.delete(sessionId); return; }
  const prazo = setTimeout(() => { try { filho.kill(); } catch {} }, 60000);
  filho.stdout.on('data', (d) => { saida += d; });
  filho.on('close', () => {
    clearTimeout(prazo);
    gerando.delete(sessionId);
    const t = saida.split('\n').map((l) => l.trim()).filter(Boolean).pop()?.replace(/^["'“#*\s]+|["'”.*\s]+$/g, '').slice(0, 60);
    if (!t || t.length < 3) return;
    lerTitulosAuto()[sessionId] = t;
    try { fs.writeFileSync(ARQ_TITULOS(), JSON.stringify(titulosAuto, null, 2)); } catch {}
  });
  filho.on('error', () => { clearTimeout(prazo); gerando.delete(sessionId); });
  filho.stdin.end(prompt);
}

// título de uma conversa: nome que você deu > título do Claude > título gerado pelo Hive
const cacheTitulo = new Map(); // arquivo -> { mtime, titulo }
function tituloDaConversa(sessionId) {
  const ap = lerApelidos()[sessionId];
  if (ap) return ap;
  const arq = arquivoDaSessao(sessionId);
  if (!arq) return null;
  let mtime = 0; try { mtime = fs.statSync(arq).mtimeMs; } catch {}
  const c = cacheTitulo.get(arq);
  let t = c && c.mtime === mtime ? c.titulo : undefined;
  if (t === undefined) {
    try { t = tituloDoFim(arq); } catch { t = null; }
    cacheTitulo.set(arq, { mtime, titulo: t });
  }
  if (t) return t;
  const auto = lerTitulosAuto()[sessionId];
  if (auto) return auto;
  gerarTitulo(sessionId, arq);
  return null;
}

function textoDaMensagem(msg) {
  if (!msg) return null;
  const c = msg.content;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) {
    for (const parte of c) {
      if (parte.type === 'text' && parte.text && !parte.text.trim().startsWith('<')) return parte.text;
    }
  }
  return null;
}

// a conversa teve Remote Control? (o Claude grava uma linha "bridge-session" quando liga o RC)
const cacheRc = new Map(); // arquivo -> { mtime, rc }
function teveRemoteControl(arquivo, mtime) {
  const c = cacheRc.get(arquivo);
  if (c && c.mtime === mtime) return c.rc;
  let rc = false;
  try { rc = fs.readFileSync(arquivo).includes('"type":"bridge-session"'); } catch {}
  cacheRc.set(arquivo, { mtime, rc });
  return rc;
}

function listarHistorico(limite = 60) {
  if (!fs.existsSync(PASTA_PROJETOS)) return [];
  const arquivos = [];
  for (const dir of fs.readdirSync(PASTA_PROJETOS, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const base = path.join(PASTA_PROJETOS, dir.name);
    for (const f of fs.readdirSync(base)) {
      if (!f.endsWith('.jsonl')) continue;
      const full = path.join(base, f);
      try { arquivos.push({ full, mtime: fs.statSync(full).mtimeMs, id: f.replace('.jsonl', '') }); } catch {}
    }
  }
  arquivos.sort((a, b) => b.mtime - a.mtime);

  // as conversas que estão em algum projeto entram sempre, mesmo se forem antigas
  const emProjeto = new Set(lerProjetos().flatMap((p) => p.sessoes || []));
  const escolhidos = arquivos.filter((a, i) => i < limite || emProjeto.has(a.id));

  const resultado = [];
  const apelidos = lerApelidos();
  let i0 = 0;
  for (const a of escolhidos) {
    let titulo = null, cwd = null, resumo = null;
    try {
      for (const linha of lerInicio(a.full).split('\n')) {
        if (!linha.trim()) continue;
        let o; try { o = JSON.parse(linha); } catch { continue; }
        if (!cwd && o.cwd) cwd = o.cwd;
        if (o.type === 'summary' && o.summary) resumo = o.summary;
        if ((o.type === 'custom-title' || o.type === 'ai-title') && (o.customTitle || o.aiTitle || o.title)
          && (o.customTitle || o.aiTitle || o.title) !== NOME_PADRAO) {
          resumo = o.customTitle || o.aiTitle || o.title;
        }
        if (!titulo && o.type === 'user' && !o.isMeta) titulo = textoDaMensagem(o.message);
        if (titulo && cwd && resumo) break;
      }
    } catch {}
    try { resumo = tituloDoFim(a.full) || resumo || lerTitulosAuto()[a.id] || null; } catch {}
    if (!resumo && !apelidos[a.id] && titulo && i0++ < 5) gerarTitulo(a.id, a.full); // dá nome às recentes sem título
    if (!titulo && !resumo) continue;
    resultado.push({
      id: a.id,
      titulo: (apelidos[a.id] || resumo || titulo)
        .replace(/<command-name>([^<]*)<\/command-name>/, ' $1 ')
        .replace(/<[^>]+>[^<]*<\/[^>]+>|<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, 80) || 'Sessão sem título',
      pasta: cwd,
      quando: a.mtime,
      rc: teveRemoteControl(a.full, a.mtime),
    });
  }
  return resultado;
}

// ---------- ícone na barra de tarefas ----------
// O app roda pelo electron.exe: sem isso o Windows mostra o ícone do Electron na barra de tarefas.
// A janela diz qual é o ícone dela e os atalhos "Hive CLI" ganham o mesmo AppUserModelID.
const APP_ID = 'HiveCLI';
function iconeNaBarra() {
  if (process.platform !== 'win32' || !win) return;
  const ico = path.join(__dirname, 'icone.ico');
  try {
    win.setAppDetails({ appId: APP_ID, appIconPath: ico, appIconIndex: 0, relaunchDisplayName: 'Hive CLI',
      relaunchCommand: `"${process.execPath}" "${__dirname}"` });
  } catch {}
  if (process.env.HIVE_TESTE) return; // modo demo/teste não mexe nos atalhos de verdade
  // atalhos antigos (criados antes do ícone novo): atualiza ícone e ID sem mexer no resto
  for (const pasta of [app.getPath('desktop'), path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs')]) {
    const lnk = path.join(pasta, 'Hive CLI.lnk');
    try {
      if (!fs.existsSync(lnk)) continue;
      const atual = shell.readShortcutLink(lnk);
      if (atual.appUserModelId === APP_ID && atual.icon === ico) continue;
      shell.writeShortcutLink(lnk, 'update', { icon: ico, iconIndex: 0, appUserModelId: APP_ID });
    } catch {}
  }
}

// ---------- janela ----------
function criarJanela() {
  win = new BrowserWindow({
    width: 1280,
    height: 780,
    minWidth: 760,
    minHeight: 420,
    frame: false,
    backgroundColor: config.fundoJanela,
    title: config.nome,
    icon: path.join(__dirname, process.platform === 'win32' ? 'icone.ico' : 'icone.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true, // painel do claude.ai
      offscreen: !!(process.env.HIVE_TESTE && process.env.HIVE_FILMAR), // vídeo do README (demo/filmar.js)
    },
  });
  iconeNaBarra();
  if (process.env.HIVE_GRAVAR) require('./demo/gravar')(win, process.env.HIVE_GRAVAR); // prints do README
  win.loadFile(path.join(__dirname, 'index.html'), { query: { lang: idiomaApp() } });
  win.on('close', () => { try { embutir?.soltar(); } catch {} });
  // o Desktop é uma janela à parte: acompanha o Hive quando ele anda ou muda de tamanho
  for (const ev of ['move', 'resize', 'maximize', 'unmaximize', 'restore']) win.on(ev, () => { try { aplicarPosDesktop(); } catch {} });
  win.on('closed', () => {
    for (const id of [...sessoes.keys()]) fecharSessao(id);
    win = null;
  });
}

ipcMain.handle('config', () => ({
  ...config,
  _teste: process.env.HIVE_TESTE || null,
  _casa: os.homedir(),
  _buildWindows: process.platform === 'win32' ? Number(require('os').release().split('.')[2]) || 0 : 0,
}));
// idioma: na primeira abertura a pessoa escolhe; depois dá pra trocar pelo menu 🎨
ipcMain.handle('idioma:info', () => ({
  atual: idiomaApp(),
  escolhido: !!(process.env.HIVE_IDIOMA || process.env.HIVE_TESTE || lerPrefs().idiomaApp || (config.idiomaApp && config.idiomaApp !== 'auto')),
  tutorialVisto: !!(process.env.HIVE_TESTE || lerPrefs().tutorialVisto),
}));
ipcMain.handle('tutorial:visto', () => {
  try { fs.writeFileSync(ARQ_PREFS(), JSON.stringify({ ...lerPrefs(), tutorialVisto: true }, null, 2)); } catch {}
  return true;
});
ipcMain.handle('idioma:definir', (_e, lang) => {
  lang = lang === 'en' ? 'en' : 'pt';
  const mudou = lang !== idiomaApp();
  try { fs.writeFileSync(ARQ_PREFS(), JSON.stringify({ ...lerPrefs(), idiomaApp: lang }, null, 2)); } catch {}
  IDIOMA_APP = null;
  if (mudou && win && !win.isDestroyed()) {
    // a interface recarrega no outro idioma; as sessões abertas voltam pelo "restaurar workspace"
    for (const s of sessoes.values()) { try { s.pty.kill(); } catch {} }
    sessoes.clear();
    try { soltarDesktop(); } catch {}
    setTimeout(() => win.loadFile(path.join(__dirname, 'index.html'), { query: { lang: idiomaApp() } }), 50);
  }
  return mudou;
});
ipcMain.handle('sessao:abrir', (_e, opts) => abrirSessao(opts || {}));
ipcMain.handle('historico', () => listarHistorico());
ipcMain.handle('ativas', () => listarAtivas());

// microfone: liga o ditado por voz do Windows (Win+H), que digita no campo com foco
ipcMain.handle('ditado', () => {
  const ps = `Add-Type -Namespace N -Name K -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte b, byte s, uint f, System.UIntPtr e);';` +
    `[N.K]::keybd_event(0x5B,0,0,[UIntPtr]::Zero);[N.K]::keybd_event(0x48,0,0,[UIntPtr]::Zero);` +
    `[N.K]::keybd_event(0x48,0,2,[UIntPtr]::Zero);[N.K]::keybd_event(0x5B,0,2,[UIntPtr]::Zero)`;
  require('child_process').spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true });
  return true;
});
ipcMain.handle('apelidos', () => lerApelidos());
ipcMain.handle('renomear', (_e, { sessionId, nome }) => renomear(sessionId, nome));
ipcMain.handle('apagar', (_e, { sessionId, titulo }) => apagar(sessionId, titulo));
ipcMain.handle('projetos', () => lerProjetos());
ipcMain.handle('projetos:salvar', (_e, lista) => salvarProjetos(lista));
ipcMain.handle('confirmar', async (_e, { mensagem, detalhe, botao }) => {
  const r = await dialog.showMessageBox(win, { type: 'warning', buttons: [botao || 'OK', EN() ? 'Cancel' : 'Cancelar'], defaultId: 1, cancelId: 1, message: mensagem, detail: detalhe || '' });
  return r.response === 0;
});
// workspace: o que estava aberto quando o Hive fechou (pra oferecer restaurar na próxima abertura)
const ARQ_WORKSPACE = () => path.join(app.getPath('userData'), 'workspace.json');
ipcMain.handle('workspace', () => {
  let w;
  try { w = JSON.parse(fs.readFileSync(ARQ_WORKSPACE(), 'utf8')); } catch { return null; }
  // conversa que nunca recebeu mensagem não tem arquivo: volta como sessão nova na mesma pasta
  for (const i of w.itens || []) if (i.sessionId && !arquivoDaSessao(i.sessionId)) i.sessionId = null;
  return w;
});
ipcMain.handle('workspace:salvar', (_e, w) => { fs.writeFileSync(ARQ_WORKSPACE(), JSON.stringify(w, null, 2)); return true; });

// uso do plano (autorizado pelo usuário): mesma consulta que o /usage do Claude faz, com o login que o
// próprio Claude Code salvou neste PC. O token só vai pra api.anthropic.com e não é guardado em lugar nenhum.
// O servidor limita a frequência (erro 429): guarda a última leitura boa e espera antes de perguntar de novo.
const ARQ_USO_SL = () => path.join(app.getPath('userData'), 'uso-statusline.json');
let usoCache = null;          // { plano, dados, quando }
let usoLiberadoEm = 0;        // antes disso não consulta (respeita o 429)
ipcMain.handle('uso', async (_e, forcar) => {
  const agora = Date.now();
  // 1º: o que a status line das sessões gravou (vem junto de cada resposta do Claude, sem consulta extra)
  try {
    const sl = JSON.parse(fs.readFileSync(ARQ_USO_SL(), 'utf8'));
    const conv = (o) => (o ? { utilization: o.used_percentage ?? 0, resets_at: o.resets_at ? new Date(o.resets_at * 1000).toISOString() : null } : null);
    const dados = { five_hour: conv(sl.rate_limits.five_hour), seven_day: conv(sl.rate_limits.seven_day) };
    let plano = usoCache?.plano;
    if (!plano) { try { plano = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude', '.credentials.json'), 'utf8')).claudeAiOauth?.subscriptionType || ''; } catch { plano = ''; } }
    const daStatus = { plano, dados, quando: sl.quando };
    // serve se for mais novo que a última consulta ao servidor (ou se o servidor estiver bloqueando)
    if (!usoCache || sl.quando >= usoCache.quando || agora < usoLiberadoEm) {
      if (agora - sl.quando < 6 * 3600 * 1000) { usoCache = daStatus; return usoCache; }
    }
  } catch {}
  const minIntervalo = forcar ? 60 * 1000 : 4 * 60 * 1000;
  if (usoCache && (agora - usoCache.quando < minIntervalo || agora < usoLiberadoEm)) return usoCache;
  if (!usoCache && agora < usoLiberadoEm) return { erro: 'Muitas consultas seguidas. Tento de novo em alguns minutos.' };
  const r = await consultarUso();
  if (r.status === 429) {
    const espera = (Number(r.retryAfter) || 600) * 1000;
    usoLiberadoEm = agora + Math.max(espera, 5 * 60 * 1000);
    return usoCache || { erro: 'Muitas consultas seguidas. Tento de novo em alguns minutos.' };
  }
  if (r.dados) { usoCache = { plano: r.plano, dados: r.dados, quando: agora }; return usoCache; }
  return usoCache || { erro: r.erro };
});
async function consultarUso() {
  let cred;
  try { cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude', '.credentials.json'), 'utf8')).claudeAiOauth; } catch { return { erro: 'Não achei o login do Claude neste PC.' }; }
  if (!cred?.accessToken) return { erro: 'Não achei o login do Claude neste PC.' };
  if (cred.expiresAt && cred.expiresAt < Date.now()) return { erro: 'Login expirado. Abra uma sessão do Claude que ele renova sozinho.' };
  try {
    const r = await fetch('https://api.anthropic.com/api/oauth/usage', {
      headers: { Authorization: `Bearer ${cred.accessToken}`, 'anthropic-beta': 'oauth-2025-04-20', 'Content-Type': 'application/json' },
    });
    if (r.status === 429) return { status: 429, retryAfter: r.headers.get('retry-after') };
    if (!r.ok) return { erro: `O servidor recusou a consulta (${r.status}).` };
    return { plano: cred.subscriptionType || '', dados: await r.json() };
  } catch (e) { return { erro: 'Sem conexão com a Anthropic.' }; }
}
ipcMain.on('abrirLink', (_e, url) => { if (/^https:\/\/claude\.ai\//.test(url)) shell.openExternal(url); });

// ---------- Claude Desktop (o app de verdade) encaixado dentro do Hive ----------
let embutir = null;
try { embutir = require('./embutir'); } catch (e) { console.error('embutir indisponível', e); }
const escalaJanela = () => (win ? require('electron').screen.getDisplayMatching(win.getBounds()).scaleFactor : 1);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

ipcMain.handle('desktop:encaixar', async () => {
  if (!embutir || !win) return { erro: 'Encaixe indisponível neste PC.' };
  if (embutir.encaixado()) return { ok: true };
  let hwnd = embutir.acharJanela();
  if (!hwnd) {
    // Desktop fechado: abre ele e espera a janela aparecer
    require('child_process').spawn('explorer.exe', ['shell:AppsFolder\\Claude_pzs8sxrjxfjjc!Claude'], { detached: true, stdio: 'ignore' }).unref();
    for (let i = 0; i < 40 && !hwnd; i++) { await esperar(500); hwnd = embutir.acharJanela(); }
    if (!hwnd) return { erro: 'Não consegui abrir o Claude Desktop.' };
    await esperar(1200); // deixa ele terminar de montar a janela
  }
  const pai = Number(win.getNativeWindowHandle().readBigUInt64LE(0));
  embutir.encaixar(hwnd, pai);
  return { ok: true };
});
// o renderer manda o retângulo do painel (DIP, relativo à área da janela); vira pixel físico da tela
let ultimoRetDesktop = null;
function aplicarPosDesktop() {
  if (!win || !ultimoRetDesktop || !embutir?.encaixado()) return true;
  const c = win.getContentBounds();
  const r = ultimoRetDesktop;
  const t = require('electron').screen.dipToScreenRect(win, { x: c.x + r.x, y: c.y + r.y, width: r.w, height: r.h });
  return embutir.posicionar(t.x, t.y, t.width, t.height);
}
ipcMain.on('desktop:posicionar', (e, r) => {
  if (!embutir || !embutir.encaixado()) { if (embutir && !embutir.vivo()) e.sender.send('desktop:sumiu'); return; }
  ultimoRetDesktop = r;
  if (!aplicarPosDesktop()) e.sender.send('desktop:sumiu');
});
ipcMain.on('desktop:esconder', () => { ultimoRetDesktop = null; embutir?.esconder(); });
ipcMain.on('desktop:focar', () => embutir?.focar());
ipcMain.on('desktop:soltar', () => embutir?.soltar());
// nunca deixa o Desktop preso: ao fechar o Hive ele volta a ser uma janela normal
const soltarDesktop = () => { try { embutir?.soltar(); } catch {} };
app.on('before-quit', soltarDesktop);
process.on('exit', soltarDesktop);

// aviso do Windows quando uma sessão termina; clicar traz a janela e abre a sessão
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);
ipcMain.on('notificar', (_e, { titulo, corpo, id }) => {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: titulo, body: corpo, icon: path.join(__dirname, 'icone.png'), silent: false });
  n.on('click', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show(); win.focus();
    win.webContents.send('notif:clique', id);
  });
  n.show();
});

// ícone do projeto: escolhe uma imagem e devolve como data URL (o renderer reduz pra 96px)
ipcMain.handle('escolherImagem', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: EN() ? 'Images' : 'Imagens', extensions: ['png', 'jpg', 'jpeg', 'jfif', 'webp', 'gif', 'bmp', 'avif', 'ico', 'svg'] }] });
  if (r.canceled) return null;
  const f = r.filePaths[0];
  const ext = path.extname(f).slice(1).toLowerCase();
  const mime = { svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg', jfif: 'image/jpeg', ico: 'image/x-icon' }[ext] || `image/${ext}`;
  return `data:${mime};base64,${fs.readFileSync(f).toString('base64')}`;
});

ipcMain.handle('escolherPasta', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.on('sessao:fechar', (_e, id) => fecharSessao(id));
ipcMain.on('pty:input', (_e, { id, data }) => sessoes.get(id)?.pty.write(data));
ipcMain.on('pty:resize', (_e, { id, cols, rows }) => {
  const s = sessoes.get(id);
  if (s && s.info.viva) try { s.pty.resize(cols, rows); } catch {}
});
ipcMain.on('janela', (_e, acao) => {
  if (!win) return;
  if (acao === 'min') win.minimize();
  if (acao === 'max') win.isMaximized() ? win.unmaximize() : win.maximize();
  if (acao === 'fechar') win.close();
});

// painel claude.ai: a página roda isolada, sem acesso ao Node; janelas de login (Google etc.) abrem como popup
app.on('web-contents-created', (_e, contents) => {
  if (contents.getType() !== 'webview') return;
  contents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 720, autoHideMenuBar: true } };
    }
    return { action: 'deny' };
  });
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null); // sem menu padrão: os atalhos ficam só com o terminal
  criarJanela();
});
app.on('window-all-closed', () => app.quit());
