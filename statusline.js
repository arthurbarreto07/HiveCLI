// Status line das sessões abertas pelo NEXUS.
// O Claude Code manda um JSON pelo stdin a cada atualização; daqui tiramos os limites de uso (rate_limits)
// e gravamos num arquivo que o NEXUS lê pra mostrar o anel de uso na barra lateral.
// Uso: node statusline.js <arquivo-de-saida.json>
const fs = require('fs');
const saida = process.argv[2];
let entrada = '';
process.stdin.on('data', (d) => (entrada += d));
process.stdin.on('end', () => {
  let j = {};
  try { j = JSON.parse(entrada.replace(/^﻿/, '')); } catch {}
  const rl = j.rate_limits;
  if (saida && rl && (rl.five_hour || rl.seven_day)) {
    try { fs.writeFileSync(saida, JSON.stringify({ quando: Date.now(), rate_limits: rl })); } catch {}
  }
  // texto que aparece embaixo do campo de digitação
  const partes = [];
  if (j.model?.display_name) partes.push(j.model.display_name);
  const pct = (o) => Math.round(o?.used_percentage ?? 0);
  if (rl?.five_hour) partes.push(`Sessão ${pct(rl.five_hour)}%`);
  if (rl?.seven_day) partes.push(`Semana ${pct(rl.seven_day)}%`);
  process.stdout.write(partes.join(' · '));
});
