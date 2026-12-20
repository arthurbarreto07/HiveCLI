// npm run atalho → cria o atalho "Hive CLI" na Área de Trabalho e no Menu Iniciar,
// pra abrir o app com dois cliques, sem terminal.
const { execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const raiz = path.join(__dirname, '..');
const exe = path.join(raiz, 'node_modules', 'electron', 'dist', 'electron.exe');
if (!fs.existsSync(exe)) {
  console.error('Rode "npm install" antes de criar o atalho.');
  process.exit(1);
}
const icone = path.join(raiz, 'icone.ico');
const q = (s) => s.replace(/'/g, "''");

const ps = `
$w = New-Object -ComObject WScript.Shell
foreach ($pasta in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  $l = $w.CreateShortcut((Join-Path $pasta 'Hive CLI.lnk'))
  $l.TargetPath = '${q(exe)}'
  $l.Arguments = '"${q(raiz)}"'
  $l.WorkingDirectory = '${q(raiz)}'
  $l.IconLocation = '${q(icone)}'
  $l.Description = 'Hive CLI - the command center for Claude Code'
  $l.Save()
  Write-Output $l.FullName
}`;
const saida = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8' });
console.log('Atalho criado:\n' + saida.trim().split(/\r?\n/).map((l) => '  ' + l).join('\n'));
console.log('\nAbra o Hive CLI pelo atalho "Hive CLI" na Área de Trabalho ou no Menu Iniciar.');
