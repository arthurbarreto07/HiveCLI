# Hive CLI · desinstalador de uma linha
#   irm https://raw.githubusercontent.com/arthurbarreto07/HiveCLI/main/uninstall.ps1 | iex
#
# Remove a pasta do Hive CLI e os atalhos dela. Pergunta antes de apagar seus dados (projetos,
# nomes, preferências). Não mexe no Node.js, no Git nem no Claude Code.
# Opcional: HIVE_DIR (pasta instalada), HIVE_LANG=pt (português; o padrão é inglês),
#           HIVE_SIM=1 (não pergunta, só remove o app), HIVE_APAGAR_DADOS=1 (apaga os dados também)

& {
$ErrorActionPreference = 'Stop'
$DEST = if ($env:HIVE_DIR) { $env:HIVE_DIR } else { Join-Path $HOME 'HiveCLI' }
$DEST = [IO.Path]::GetFullPath($DEST).TrimEnd('\')
$DADOS = Join-Path $env:APPDATA 'meu-terminal' # pasta de dados do Hive (nome antigo de propósito)
$EM_PT = $env:HIVE_LANG -eq 'pt'
function T([string]$pt, [string]$en) { if ($EM_PT) { $pt } else { $en } }

$E = [char]27
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
function Cor($r, $g, $b) { "$E[38;2;$r;$g;${b}m" }
$RST = "$E[0m"; $B = "$E[1m"
$LAR = Cor 255 122 69; $DIM = Cor 110 118 129; $VERDE = Cor 126 231 135; $VERM = Cor 255 123 114
function Ok([string]$txt) { Write-Host "  $VERDE✓$RST $txt" }
function Perguntar([string]$pergunta, [bool]$padraoSim) {
  if ($env:HIVE_SIM) { return $padraoSim }
  $r = Read-Host "  $pergunta $(if ($padraoSim) { '[Y/n]' } else { '[y/N]' })"
  if (-not $r) { return $padraoSim }
  return $r -match '^[ysYS]'
}

try {
  Write-Host ''
  Write-Host "  $LAR$B> HIVE CLI$RST $DIM· $(T 'desinstalador' 'uninstaller')$RST"
  Write-Host ''

  $temPasta = Test-Path $DEST
  if ($temPasta) {
    # 1. só remove uma instalação do Hive CLI de verdade
    if (-not (Test-Path (Join-Path $DEST '.git')) -or -not (Test-Path (Join-Path $DEST 'install.ps1'))) {
      throw (T "A pasta $DEST não parece uma instalação do Hive CLI. Nada foi apagado." "Folder $DEST doesn't look like a Hive CLI install. Nothing was removed.")
    }
    $origem = (& git -C $DEST remote get-url origin 2>$null) -join ''
    if ($origem -notmatch 'HiveCLI|NexusCLI|nexus') {
      throw (T "A pasta $DEST não é um clone do Hive CLI. Nada foi apagado." "Folder $DEST is not a Hive CLI clone. Nothing was removed.")
    }
    # o instalador sempre clona raso (--depth 1); um clone completo é de quem desenvolve: nunca apaga
    if (-not (Test-Path (Join-Path $DEST '.git\shallow'))) {
      throw (T "A pasta $DEST não foi criada pelo instalador (é um clone completo, de desenvolvimento). Nada foi apagado." "Folder $DEST wasn't created by the installer (it's a full development clone). Nothing was removed.")
    }
    # código alterado ou commits não publicados: nunca apaga
    $mexidos = @(& git -C $DEST status --porcelain --untracked-files=no 2>$null | Where-Object { $_ -notmatch 'package-lock\.json$' })
    $naoPublicados = @(& git -C $DEST log --oneline '@{u}..HEAD' 2>$null)
    if ($mexidos.Count -or $naoPublicados.Count) {
      throw (T "A pasta $DEST tem alterações suas no código. Por segurança, apague à mão se for isso mesmo." "Folder $DEST has your own code changes. To be safe, delete it by hand if that's really what you want.")
    }
    # 2. Hive aberto trava os arquivos
    $aberto = Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($DEST, [StringComparison]::OrdinalIgnoreCase) }
    if ($aberto) { throw (T 'O Hive CLI está aberto. Feche ele e rode este comando de novo.' 'Hive CLI is open. Close it and run this command again.') }
  } else {
    Write-Host "  $DIM$(T "O Hive CLI não está em $DEST." "Hive CLI is not in $DEST.")$RST"
  }

  # atalhos que apontam pra essa pasta (área de trabalho e menu iniciar)
  $pastasAtalho = if ($env:HIVE_TESTE_ATALHOS) { $env:HIVE_TESTE_ATALHOS -split ';' } else {
    @([Environment]::GetFolderPath('Desktop'), (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'))
  }
  $sh = New-Object -ComObject WScript.Shell
  $atalhos = @(foreach ($p in $pastasAtalho) {
    Get-ChildItem -Path $p -Filter '*.lnk' -ErrorAction SilentlyContinue | Where-Object {
      $alvo = $sh.CreateShortcut($_.FullName)
      ($alvo.TargetPath + ' ' + $alvo.Arguments + ' ' + $alvo.WorkingDirectory) -like "*$DEST*"
    }
  })

  if (-not $temPasta -and -not $atalhos.Count) {
    Write-Host "  $DIM$(T 'Nada pra remover.' 'Nothing to remove.')$RST"; Write-Host ''; return
  }

  Write-Host "  $(T 'Vai ser removido:' 'This will remove:')"
  if ($temPasta) { Write-Host "    $DIM•$RST $DEST" }
  foreach ($a in $atalhos) { Write-Host "    $DIM•$RST $($a.FullName)" }
  Write-Host "  $DIM$(T 'Node.js, Git e Claude Code continuam instalados.' 'Node.js, Git and Claude Code stay installed.')$RST"
  Write-Host ''
  if (-not (Perguntar (T 'Remover o Hive CLI?' 'Remove Hive CLI?') $true)) {
    Write-Host "  $DIM$(T 'Cancelado. Nada foi apagado.' 'Cancelled. Nothing was removed.')$RST"; Write-Host ''; return
  }

  foreach ($a in $atalhos) { Remove-Item -LiteralPath $a.FullName -Force; Ok "$(T 'Atalho removido:' 'Shortcut removed:') $($a.Name)" }
  if ($temPasta) {
    Remove-Item -LiteralPath $DEST -Recurse -Force
    Ok "$(T 'Pasta removida:' 'Folder removed:') $DEST"
  }

  # dados: projetos, nomes, workspace, preferências. Ficam por padrão (servem se reinstalar)
  if (Test-Path $DADOS) {
    Write-Host ''
    Write-Host "  $DIM$(T 'Seus dados do Hive (projetos, nomes das sessões, preferências) estão em' 'Your Hive data (projects, session names, preferences) is in')$RST $DADOS"
    $apagar = if ($env:HIVE_APAGAR_DADOS) { $true } elseif ($env:HIVE_SIM) { $false } else { Perguntar (T 'Apagar esses dados também?' 'Delete this data too?') $false }
    if ($apagar) { Remove-Item -LiteralPath $DADOS -Recurse -Force; Ok (T 'Dados apagados' 'Data deleted') }
    else { Write-Host "  $DIM$(T 'Dados mantidos (as conversas do Claude Code nunca são apagadas).' 'Data kept (your Claude Code conversations are never deleted).')$RST" }
  }

  Write-Host ''
  Write-Host "  $LAR$B$(T 'Pronto.' 'Done.')$RST $(T 'O Hive CLI foi desinstalado.' 'Hive CLI was uninstalled.')"
  Write-Host "  $DIM$(T 'Pra instalar de novo:' 'To install again:')$RST irm https://raw.githubusercontent.com/arthurbarreto07/HiveCLI/main/install.ps1 | iex"
  Write-Host ''
} catch {
  Write-Host ''
  Write-Host "  $VERM$(T 'Não deu certo:' 'Something went wrong:')$RST $($_.Exception.Message)"
  Write-Host ''
}
}
