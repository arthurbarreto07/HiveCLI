# Hive CLI · instalador de uma linha
#   irm https://raw.githubusercontent.com/arthurbarreto07/HiveCLI/main/install.ps1 | iex
#
# Mostra o logo animado, instala o que faltar (Node.js, Git, Claude Code), baixa o Hive CLI,
# roda o npm install e cria o atalho. Rodar de novo atualiza.
# Opcional: HIVE_DIR (pasta de destino), HIVE_LANG=pt (português; o padrão é inglês), HIVE_SEM_ATALHO=1, HIVE_NAO_ABRIR=1, HIVE_SEM_ESTRELA=1

& {
$ErrorActionPreference = 'Stop'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {} # Windows 10 antigo
$REPO = 'https://github.com/arthurbarreto07/HiveCLI.git'
$DEST = if ($env:HIVE_DIR) { $env:HIVE_DIR } else { Join-Path $HOME 'HiveCLI' }
$EM_PT = $env:HIVE_LANG -eq 'pt' # inglês por padrão; HIVE_LANG=pt pra português
function T([string]$pt, [string]$en) { if ($EM_PT) { $pt } else { $en } } # $PT colidiria com $pt (PowerShell ignora maiúsculas)

# ---------- terminal: UTF-8 e cores ANSI (o console antigo do Windows precisa ligar) ----------
$E = [char]27
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
if (-not $env:WT_SESSION) {
  try {
    Add-Type -Namespace HiveCli -Name Vt -MemberDefinition @'
[DllImport("kernel32.dll")] public static extern IntPtr GetStdHandle(int h);
[DllImport("kernel32.dll")] public static extern bool GetConsoleMode(IntPtr h, out int m);
[DllImport("kernel32.dll")] public static extern bool SetConsoleMode(IntPtr h, int m);
'@
  } catch {}
  try { $h = [HiveCli.Vt]::GetStdHandle(-11); $m = 0; if ([HiveCli.Vt]::GetConsoleMode($h, [ref]$m)) { [void][HiveCli.Vt]::SetConsoleMode($h, $m -bor 4) } } catch {}
}
function Cor($r, $g, $b) { "$E[38;2;$r;$g;${b}m" }
$RST = "$E[0m"; $B = "$E[1m"
$LAR = Cor 255 122 69; $DIM = Cor 110 118 129; $TXT = Cor 236 235 231; $VERDE = Cor 126 231 135; $VERM = Cor 255 123 114; $SOMBRA = Cor 158 66 30
$LARGURA = try { [Console]::WindowWidth } catch { 120 }
$BONITO = [bool]$env:WT_SESSION # Windows Terminal tem os símbolos; o console antigo fica no básico
$GIRO = if ($BONITO) { [char[]]'⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏' } else { [char[]]'|/-\' }

# ---------- logo "> HIVE CLI" em pixels (desenho nosso: 5 linhas, sombra pontilhada) ----------
$GLIFOS = @{
  '>' = '#..', '.#.', '..#', '.#.', '#..'
  'H' = '#..#', '#..#', '####', '#..#', '#..#'
  'I' = '###', '.#.', '.#.', '.#.', '###'
  'V' = '#...#', '#...#', '.#.#.', '.#.#.', '..#..'
  'E' = '####', '#...', '###.', '#...', '####'
  'C' = '.###', '#...', '#...', '#...', '.###'
  'L' = '#...', '#...', '#...', '#...', '####'
  ' ' = '.', '.', '.', '.', '.'
}
$linhas = @('', '', '', '', '')
$primeiro = $true
foreach ($ch in [char[]]'> HIVE CLI') {
  $g = $GLIFOS[[string]$ch]
  for ($r = 0; $r -lt 5; $r++) { $linhas[$r] += $(if ($primeiro) { '' } else { '.' }) + $g[$r] }
  $primeiro = $false
}
$W = $linhas[0].Length
$aceso = { param($r, $c) $r -ge 0 -and $r -lt 5 -and $c -ge 0 -and $c -lt $W -and $linhas[$r][$c] -eq '#' }
$PX = if ($LARGURA -ge 2 * ($W + 1) + 4) { 2 } else { 1 } # janela estreita: 1 caractere por pixel

function Quadro([int]$ate, [int]$brilho) {
  $sb = New-Object Text.StringBuilder
  for ($r = 0; $r -le 5; $r++) {
    [void]$sb.Append('  '); $ultima = ''
    for ($c = 0; $c -le $W; $c++) {
      $cor = ''; $cel = ' '
      if ($c -le $ate) {
        if (& $aceso $r $c) {
          $d = [math]::Abs($c - $brilho)
          if ($d -le 1) { $cor = Cor 255 236 214 }
          elseif ($d -eq 2) { $cor = Cor 255 196 150 }
          else { $t = $c / $W; $cor = Cor 255 ([int](92 + 92 * $t)) ([int](38 + 54 * $t)) } # laranja escuro → claro
          $cel = '█'
        } elseif (& $aceso ($r - 1) ($c - 1)) { $cor = $SOMBRA; $cel = '░' }
      }
      if ($cor -and $cor -ne $ultima) { [void]$sb.Append($cor); $ultima = $cor }
      [void]$sb.Append($cel * $PX)
    }
    [void]$sb.Append("$RST$E[K`n")
  }
  $sb.ToString()
}

function Logo {
  [Console]::Write("$E[?25l`n")
  [Console]::Write((Quadro -1 -99))
  for ($k = 0; $k -le $W; $k++) { [Console]::Write("$E[6A" + (Quadro $k -99)); Start-Sleep -Milliseconds 16 }
  for ($p = -3; $p -le $W + 3; $p++) { [Console]::Write("$E[6A" + (Quadro $W $p)); Start-Sleep -Milliseconds 12 }
  [Console]::Write("$E[6A" + (Quadro $W -99))
  $frase = T 'a central de comando do Claude Code' 'the command center for Claude Code'
  [Console]::Write("`n  $B$TXT" + 'Hive CLI' + "$RST$DIM  ·  ")
  foreach ($ch in [char[]]$frase) { [Console]::Write($ch); Start-Sleep -Milliseconds 10 }
  # autoria: no Windows Terminal o link do GitHub fica clicável (OSC 8)
  $gh = 'github.com/arthurbarreto07'
  $link = if ($BONITO) { "$E]8;;https://$gh$E\$gh$E]8;;$E\" } else { $gh }
  [Console]::Write("$RST`n  $DIM$(T 'feito por' 'made by') $RST$B$LAR" + 'Arthur Barreto' + "$RST$DIM  ·  $RST$TXT$link$RST`n`n")
}

# ---------- passos com spinner ----------
function Ok([string]$txt, [string]$extra = '') { Write-Host "  $VERDE✓$RST $txt $DIM$extra$RST" }
function Rodar([string]$rotulo, [string]$exe, [string]$argumentos, [string]$pasta = $HOME) {
  $cmd = Get-Command $exe -ErrorAction SilentlyContinue
  $psi = New-Object Diagnostics.ProcessStartInfo
  $psi.FileName = if ($cmd) { $cmd.Source } else { $exe }
  $psi.Arguments = $argumentos; $psi.WorkingDirectory = $pasta
  $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
  $p = [Diagnostics.Process]::Start($psi)
  $saida = $p.StandardOutput.ReadToEndAsync(); $erro = $p.StandardError.ReadToEndAsync()
  $ini = Get-Date; $i = 0
  while (-not $p.HasExited) {
    $s = [int]((Get-Date) - $ini).TotalSeconds
    $pos = $i % 20; $barra = ''
    for ($j = 0; $j -lt 14; $j++) { $barra += $(if ([math]::Abs($j - [math]::Abs(($pos % 20) - 10) * 1.3) -lt 2.5) { '█' } else { '░' }) }
    [Console]::Write("`r  $LAR$($GIRO[$i % $GIRO.Length])$RST $rotulo  $LAR$barra$RST $DIM${s}s$RST$E[K")
    $i++; Start-Sleep -Milliseconds 80
  }
  $p.WaitForExit()
  $s = [int]((Get-Date) - $ini).TotalSeconds
  [Console]::Write("`r$E[K")
  if ($p.ExitCode -ne 0) {
    Write-Host "  $VERM✗$RST $rotulo"
    $log = (($erro.Result + "`n" + $saida.Result).Trim() -split "`n" | Select-Object -Last 12) -join "`n"
    throw (T "Falhou: $rotulo`n$log" "Failed: $rotulo`n$log")
  }
  Ok $rotulo "(${s}s)"
}
function AtualizarPath {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
  $local = Join-Path $HOME '.local\bin'
  if ((Test-Path $local) -and ($env:Path -notlike "*$local*")) { $env:Path += ";$local" }
}
function Versao([string]$cmd, [string]$arg = '--version') {
  try { ((& $cmd $arg 2>$null) | Select-Object -First 1).ToString().Trim() } catch { '' }
}
function Garantir([string]$cmd, [string]$nome, [string]$wingetId) {
  if (Get-Command $cmd -ErrorAction SilentlyContinue) { Ok $nome (Versao $cmd); return }
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    throw (T "$nome não encontrado. Instale e rode este comando de novo." "$nome not found. Install it and run this command again.")
  }
  Rodar (T "Instalando $nome" "Installing $nome") 'winget' "install --id $wingetId -e --silent --accept-package-agreements --accept-source-agreements"
  AtualizarPath
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
    throw (T "$nome foi instalado, mas este terminal ainda não enxerga. Feche, abra outro e rode de novo." "$nome was installed, but this terminal can't see it yet. Open a new one and run again.")
  }
}

$inicio = Get-Date
try {
  Logo
  AtualizarPath

  # 1. ferramentas
  Garantir 'node' 'Node.js' 'OpenJS.NodeJS.LTS'
  $maior = 0; [void][int]::TryParse(((Versao 'node' '-v') -replace '^v(\d+).*', '$1'), [ref]$maior)
  if ($maior -lt 18) { throw (T 'O Hive CLI precisa do Node.js 18 ou mais novo. Atualize: winget upgrade OpenJS.NodeJS.LTS' 'Hive CLI needs Node.js 18 or newer. Update it: winget upgrade OpenJS.NodeJS.LTS') }
  Garantir 'git' 'Git' 'Git.Git'
  # o app Claude Desktop também põe um "claude.exe" no PATH: só vale se for o Claude Code de verdade
  $verCC = ''
  $candidatos = @((Join-Path $HOME '.local\bin\claude.exe')) + @(Get-Command claude -All -ErrorAction SilentlyContinue | ForEach-Object { $_.Source })
  foreach ($c in $candidatos) {
    if (-not $c -or -not (Test-Path $c) -or $c -match 'AnthropicClaude|\\WindowsApps\\') { continue }
    $v = Versao $c
    if ($v -match 'Claude Code') { $verCC = ($v -replace '\s*\(Claude Code\)', ''); break }
  }
  if ($verCC) { Ok 'Claude Code' $verCC }
  else {
    Rodar (T 'Instalando o Claude Code' 'Installing Claude Code') 'powershell.exe' '-NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072; irm https://claude.ai/install.ps1 | iex"'
    AtualizarPath
    $nativo = Join-Path $HOME '.local\bin\claude.exe'
    if (-not ((Test-Path $nativo) -and ((Versao $nativo) -match 'Claude Code'))) {
      throw (T 'O Claude Code não foi instalado. Instale pelo site (https://claude.com/claude-code) e rode este comando de novo.' 'Claude Code was not installed. Install it from https://claude.com/claude-code and run this command again.')
    }
  }

  # 2. baixa (ou atualiza) o Hive CLI
  if (Test-Path (Join-Path $DEST '.git')) {
    # Hive aberto trava os arquivos do Electron e o npm quebra no meio
    $aberto = Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($DEST, [StringComparison]::OrdinalIgnoreCase) }
    if ($aberto) { throw (T 'O Hive CLI está aberto. Feche ele e rode este comando de novo para atualizar.' 'Hive CLI is open. Close it and run this command again to update.') }
    # alterações feitas à mão em arquivos do repo nunca são apagadas (só o package-lock, que o npm mexe)
    $mexidos = @(& git -C $DEST status --porcelain --untracked-files=no 2>$null | Where-Object { $_ -notmatch 'package-lock\.json$' })
    if ($mexidos.Count) { throw (T "A pasta $DEST tem alterações suas no código ($($mexidos.Count) arquivo(s)). Faça commit/backup delas ou use outra pasta com `$env:HIVE_DIR." "Folder $DEST has your own code changes ($($mexidos.Count) file(s)). Commit/back them up or use another folder with `$env:HIVE_DIR.") }
    # fetch + reset: o npm install às vezes mexe no package-lock e um pull recusaria.
    # Arquivos fora do git (config.local.json, node_modules) ficam intactos.
    Rodar (T 'Atualizando o Hive CLI' 'Updating Hive CLI') 'git' "-C `"$DEST`" fetch --depth 1 origin main"
    Rodar (T 'Aplicando a atualização' 'Applying the update') 'git' "-C `"$DEST`" reset --hard FETCH_HEAD"
  } elseif ((Test-Path $DEST) -and (Get-ChildItem $DEST -Force | Select-Object -First 1)) {
    throw (T "A pasta $DEST já existe e não é do Hive CLI. Apague ou escolha outra com `$env:HIVE_DIR." "Folder $DEST already exists and is not Hive CLI. Remove it or pick another with `$env:HIVE_DIR.")
  } else {
    Rodar (T 'Baixando o Hive CLI' 'Downloading Hive CLI') 'git' "clone --depth 1 $REPO `"$DEST`""
  }

  # 3. dependências e atalho
  Rodar (T 'Instalando dependências (Electron, node-pty…)' 'Installing dependencies (Electron, node-pty…)') 'cmd.exe' '/d /s /c "npm install --no-audit --no-fund --loglevel=error"' $DEST
  if (-not $env:HIVE_SEM_ATALHO) { Rodar (T 'Criando o atalho' 'Creating the shortcut') 'node' 'scripts/criar-atalho.js' $DEST }

  # 4. pronto
  $total = [int]((Get-Date) - $inicio).TotalSeconds
  Write-Host ''
  Write-Host "  $LAR$B$(T 'Pronto!' 'All set!')$RST $DIM$(T "Hive CLI instalado em ${total}s" "Hive CLI installed in ${total}s")$RST"
  Write-Host "  $DIM$(T 'Pasta:' 'Folder:')$RST $DEST"
  if (-not $env:HIVE_SEM_ATALHO) { Write-Host "  $DIM$(T 'Abra pelo atalho' 'Open it from the')$RST ${TXT}Hive CLI$RST $DIM$(T 'na Área de Trabalho ou no Menu Iniciar.' 'shortcut on your Desktop or Start menu.')$RST" }
  if (-not (Test-Path (Join-Path $HOME '.claude\.credentials.json'))) {
    Write-Host "  $DIM$(T 'Falta entrar na sua conta: rode' 'One last thing, log in: run')$RST ${LAR}claude$RST $DIM$(T 'uma vez e faça o login.' 'once and sign in.')$RST"
  }
  Write-Host ''
  [Console]::Write("$E[?25h")
  # convite (opcional) pra deixar uma estrela: uma vez por instalação, inclusive quem já tinha o Hive
  $marcaEstrela = Join-Path $DEST '.hive-estrela'
  if (-not (Test-Path $marcaEstrela) -and -not $env:HIVE_NAO_ABRIR -and -not $env:HIVE_SEM_ESTRELA) {
    try { Set-Content -Path $marcaEstrela -Value 'ok' -ErrorAction Stop } catch {}
    Write-Host "  $LAR$(if ($BONITO) { '★' } else { '*' })$RST $(T 'Curtiu? Uma estrela no GitHub ajuda o Hive a chegar em mais gente.' 'Enjoying it? A star on GitHub helps Hive reach more people.')"
    $r = Read-Host (T '  Abrir o GitHub para dar uma estrela? [S/n]' '  Open GitHub to leave a star? [Y/n]')
    if ($r -notmatch '^[nN]') { Start-Process 'https://github.com/arthurbarreto07/HiveCLI' } else { Write-Host "  $DIM$(T 'Sem problema!' 'No worries!')$RST" }
    Write-Host ''
  }
  if (-not $env:HIVE_NAO_ABRIR) {
    $r = Read-Host (T '  Abrir agora? [S/n]' '  Open it now? [Y/n]')
    if ($r -notmatch '^[nN]') { Start-Process (Join-Path $DEST 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$DEST`"" -WorkingDirectory $DEST }
  }
} catch {
  [Console]::Write("$E[?25h")
  Write-Host ''
  Write-Host "  $VERM$(T 'Não deu certo:' 'Something went wrong:')$RST $($_.Exception.Message)"
  Write-Host "  $DIM$(T 'Ajuda:' 'Help:') https://github.com/arthurbarreto07/HiveCLI#-troubleshooting$RST"
  Write-Host ''
} finally {
  [Console]::Write("$E[?25h$RST")
}
}
