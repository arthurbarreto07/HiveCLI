// Agente de demonstração: faz o papel do Claude Code nos prints e no GIF do README.
// Não chama nenhuma IA: só toca um roteiro, escreve o registro de sessão que o Claude Code
// escreveria (~/.claude/sessions) e a resposta final no histórico, pro Hive mostrar os status.
const fs = require('fs');
const path = require('path');
const os = require('os');

const args = process.argv.slice(2);
const sid = args[args.indexOf('--resume') + 1] || 'nova';
const EN = process.env.HIVE_IDIOMA === 'en';
const ROTEIROS = require(EN ? './roteiros-en.json' : './roteiros.json');
const tx = (pt, en) => (EN ? en : pt);
const r = ROTEIROS[sid] || ROTEIROS.nova;

const E = '\x1b[';
const c = {
  rst: E + '0m', b: E + '1m', dim: E + '2m',
  laranja: E + '38;2;255;122;69m', verde: E + '38;2;126;231;135m', vermelho: E + '38;2;255;123;114m',
  cinza: E + '38;2;110;118;129m', azul: E + '38;2;121;192;255m', amarelo: E + '38;2;242;204;96m',
  fundoVerde: E + '48;2;18;54;30m', fundoVermelho: E + '48;2;70;22;24m', branco: E + '38;2;230;225;214m',
};
const out = (s = '') => process.stdout.write(s);
const linha = (s = '') => out(s + '\r\n');
const dormir = (ms) => new Promise((res) => setTimeout(res, ms));

// registro igual ao do Claude Code, pro Hive saber o status (trabalhando / esperando / parado)
const pastaReg = path.join(os.homedir(), '.claude', 'sessions');
fs.mkdirSync(pastaReg, { recursive: true });
const arqReg = path.join(pastaReg, `${process.ppid}.json`);
const reg = { pid: process.ppid, sessionId: sid, cwd: process.cwd(), startedAt: Date.now(), kind: 'interactive', entrypoint: 'cli', name: null, status: 'idle' };
const status = (s) => { reg.status = s; reg.updatedAt = Date.now(); try { fs.writeFileSync(arqReg, JSON.stringify(reg)); } catch {} };
const limpar = () => { try { fs.unlinkSync(arqReg); } catch {} };
process.on('exit', limpar);
process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));
status('idle');

function acharHistorico() {
  const base = path.join(os.homedir(), '.claude', 'projects');
  try { for (const d of fs.readdirSync(base)) { const f = path.join(base, d, sid + '.jsonl'); if (fs.existsSync(f)) return f; } } catch {}
  return null;
}
function registrarFinal(texto) {
  const f = acharHistorico();
  if (!f) return;
  const uuid = 'demo-' + Date.now().toString(36);
  fs.appendFileSync(f, JSON.stringify({ type: 'assistant', uuid, sessionId: sid, message: { role: 'assistant', stop_reason: 'end_turn', content: [{ type: 'text', text: texto }] } }) + '\n');
}

async function digitar(txt, ms = 18) { for (const ch of txt) { out(ch); await dormir(ms); } }

const GIRO = ['✻', '✶', '✳', '✢', '·', '✢', '✳', '✶'];
async function girar(rotulo, seg) {
  const t0 = Date.now();
  let i = 0;
  while (Date.now() - t0 < seg * 1000) {
    const s = Math.floor((Date.now() - t0) / 1000);
    out(`\r${c.laranja}${GIRO[i++ % GIRO.length]} ${rotulo}…${c.rst} ${c.cinza}(${s}s · ↓ ${(1.2 + i * 0.07).toFixed(1)}k tokens)${c.rst}${E}K`);
    await dormir(120);
  }
  out(`\r${E}K`);
}

async function passo(p) {
  if (p.ferramenta) {
    linha(`${c.verde}●${c.rst} ${c.b}${p.ferramenta}${c.rst}${c.cinza}(${p.alvo})${c.rst}`);
    for (const l of p.saida || []) linha(`  ${c.cinza}⎿  ${l}${c.rst}`);
    for (const l of p.mais || []) linha(`${c.fundoVerde}${c.verde}  + ${l}${c.rst}`);
    for (const l of p.menos || []) linha(`${c.fundoVermelho}${c.vermelho}  - ${l}${c.rst}`);
    linha();
  } else if (p.texto) {
    out(`${c.branco}●${c.rst} `);
    await digitar(p.texto, 12);
    linha(); linha();
  }
}

// logo grande que o Claude Code mostra ao abrir (letras de pixel, com sombra)
async function logo() {
  const G = {
    C: ['####', '#...', '#...', '#...', '####'], L: ['#...', '#...', '#...', '#...', '####'],
    A: ['.##.', '#..#', '####', '#..#', '#..#'], U: ['#..#', '#..#', '#..#', '#..#', '####'],
    D: ['###.', '#..#', '#..#', '#..#', '###.'], E: ['####', '#...', '###.', '#...', '####'],
    O: ['####', '#..#', '#..#', '#..#', '####'],
  };
  const desenhar = async (palavra) => {
    const larg = palavra.length * 5;
    const cheio = (x, y) => { const l = Math.floor(x / 5), cx = x % 5; return x >= 0 && y >= 0 && y < 5 && l < palavra.length && cx < 4 && G[palavra[l]][y][cx] === '#'; };
    for (let y = 0; y < 6; y++) {
      let s = ' ';
      for (let x = 0; x <= larg; x++) {
        const t = x / larg;
        if (cheio(x, y)) s += `${E}38;2;255;${Math.round(110 + 40 * t)};${Math.round(60 + 30 * t)}m██`;
        else if (cheio(x - 1, y - 1)) s += `${E}38;2;110;52;30m░░`;
        else s += '  ';
      }
      linha(s + c.rst);
      await dormir(45);
    }
  };
  linha();
  await desenhar('CLAUDE');
  await desenhar('CODE');
  await dormir(1700 + (r.atraso || 0) / 2);
  out(`${E}2J${E}3J${E}H`);
}

(async () => {
  if (!process.env.HIVE_DEMO_SEM_LOGO) await logo();
  // cabeçalho
  const L = 44; // largura interna da caixa
  const visivel = (s) => s.replace(/\x1b\[[0-9;]*m/g, '').length;
  const caixa = (s) => linha(`${c.laranja}│${c.rst}${s}${' '.repeat(Math.max(0, L - visivel(s)))}${c.laranja}│${c.rst}`);
  linha(`${c.laranja}╭${'─'.repeat(L)}╮${c.rst}`);
  caixa(` ${c.laranja}✻${c.rst} ${c.b}Claude Code${c.rst} ${c.cinza}· demo${c.rst}`);
  caixa(`   ${c.cinza}cwd: ${r.pasta}${c.rst}`);
  linha(`${c.laranja}╰${'─'.repeat(L)}╯${c.rst}`);
  linha();
  await dormir(500 + (r.atraso || 0));
  out(`${c.cinza}>${c.rst} `);
  await digitar(r.pedido, 22);
  linha(); linha();
  status('busy');
  for (const p of r.passos) { await girar(p.girando || tx('Pensando', 'Thinking'), p.seg || 1.4); await passo(p); }

  if (r.fim === 'pronto') {
    await girar(tx('Finalizando', 'Wrapping up'), 1);
    await passo({ texto: r.resposta });
    linha(`${c.cinza}✻ ${tx('Trabalhou por', 'Worked for')} ${r.tempo || '2m 14s'}${c.rst}`);
    registrarFinal(r.resposta);
    status('idle');
  } else if (r.fim === 'esperando') {
    linha(`${c.amarelo}╭─ ${tx('Permissão', 'Permission')} ${'─'.repeat(34)}╮${c.rst}`);
    linha(`${c.amarelo}│${c.rst} ${tx('Rodar', 'Run')} ${c.b}${r.comando}${c.rst}?`);
    linha(`${c.amarelo}│${c.rst}  ${c.laranja}❯ 1. ${tx('Sim', 'Yes')}${c.rst}`);
    linha(`${c.amarelo}│${c.rst}    2. ${tx('Sim, e não perguntar de novo', "Yes, and don't ask again")}`);
    linha(`${c.amarelo}│${c.rst}    3. ${tx('Não', 'No')}`);
    linha(`${c.amarelo}╰──────────────────────────────────────────────╯${c.rst}`);
    status('waiting');
  } else {
    // continua trabalhando pra sempre (fica amarelo no Hive)
    const extra = r.loop || [];
    for (let i = 0; ; i++) {
      if (extra.length) { await girar(extra[i % extra.length].girando || tx('Trabalhando', 'Working'), 4); await passo(extra[i % extra.length]); }
      else await girar(tx('Trabalhando', 'Working'), 10);
    }
  }
  process.stdin.setRawMode?.(true);
  process.stdin.resume();
})();
