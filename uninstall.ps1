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

  # restos de uma desinstalação interrompida (pasta renomeada pra apagar)
  $pai = Split-Path $DEST -Parent; $folha = Split-Path $DEST -Leaf
  $restos = @(Get-ChildItem -LiteralPath $pai -Directory -Force -ErrorAction SilentlyContinue | Where-Object { $_.Name -like "$folha.removendo-*" } | ForEach-Object { $_.FullName })

  $temPasta = Test-Path $DEST
  if ($temPasta) {
    $temGit = Test-Path (Join-Path $DEST '.git')
    # pasta já pela metade (uma tentativa anterior apagou o .git): reconhece pelos arquivos do Hive
    $pelaMetade = -not $temGit -and ((Test-Path (Join-Path $DEST 'node_modules\node-pty')) -or (Test-Path (Join-Path $DEST 'node_modules\electron')) -or ((Test-Path (Join-Path $DEST 'renderer.js')) -and (Test-Path (Join-Path $DEST 'temas.js'))))
    if ($pelaMetade) {
      Write-Host "  $DIM$(T 'Achei restos de uma desinstalação interrompida.' 'Found leftovers from an interrupted uninstall.')$RST"
    } else {
      # 1. só remove uma instalação do Hive CLI de verdade
      if (-not $temGit -or -not (Test-Path (Join-Path $DEST 'install.ps1'))) {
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
    }
  } elseif (-not $restos.Count) {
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

  if (-not $temPasta -and -not $atalhos.Count -and -not $restos.Count) {
    Write-Host "  $DIM$(T 'Nada pra remover.' 'Nothing to remove.')$RST"; Write-Host ''; return
  }

  Write-Host "  $(T 'Vai ser removido:' 'This will remove:')"
  if ($temPasta) { Write-Host "    $DIM•$RST $DEST" }
  foreach ($r in $restos) { Write-Host "    $DIM•$RST $r" }
  foreach ($a in $atalhos) { Write-Host "    $DIM•$RST $($a.FullName)" }
  Write-Host "  $DIM$(T 'Node.js, Git e Claude Code continuam instalados.' 'Node.js, Git and Claude Code stay installed.')$RST"
  Write-Host ''
  if (-not (Perguntar (T 'Remover o Hive CLI?' 'Remove Hive CLI?') $true)) {
    Write-Host "  $DIM$(T 'Cancelado. Nada foi apagado.' 'Cancelled. Nothing was removed.')$RST"; Write-Host ''; return
  }

  # 2. qualquer programa rodando de dentro da pasta (o Hive, sessões que ficaram abertas, o console
  #    do terminal) trava os arquivos: mostra e oferece fechar
  $alvos = @($DEST) + $restos
  $rodando = @(Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $p = try { $_.Path } catch { $null }
    $p -and ($alvos | Where-Object { $p.StartsWith($_ + '\', [StringComparison]::OrdinalIgnoreCase) })
  })
  if ($rodando.Count) {
    $nomes = ($rodando | ForEach-Object { $_.ProcessName } | Sort-Object -Unique) -join ', '
    Write-Host "  $(T 'Ainda tem coisa do Hive rodando:' 'Some Hive processes are still running:') $DIM$nomes$RST"
    if (-not (Perguntar (T 'Fechar esses programas agora?' 'Close them now?') $true)) {
      throw (T 'Feche o Hive CLI e rode este comando de novo. Nada foi apagado.' 'Close Hive CLI and run this command again. Nothing was removed.')
    }
    $rodando | ForEach-Object { try { Stop-Process -Id $_.Id -Force -ErrorAction Stop } catch {} }
    Start-Sleep -Milliseconds 1200
    Ok (T 'Programas fechados' 'Processes closed')
  }

  # 3. renomeia antes de apagar: se algo ainda estiver travado, a renomeação falha
  #    e nada fica pela metade. Depois apaga (com novas tentativas, o antivírus às vezes segura um arquivo)
  function Apagar([string]$pasta) {
    if (-not $pasta.Contains('.removendo-')) {
      $novo = "$folha.removendo-$(Get-Random)"; $ok = $false
      for ($k = 0; $k -lt 6 -and -not $ok; $k++) { try { Rename-Item -LiteralPath $pasta -NewName $novo -ErrorAction Stop; $ok = $true } catch { Start-Sleep -Milliseconds 700 } }
      if (-not $ok) { throw (T "Algum arquivo em $pasta está em uso. Feche o Hive (ou reinicie o PC) e rode de novo. Nada foi apagado." "A file in $pasta is in use. Close Hive (or restart the PC) and run again. Nothing was removed.") }
      $pasta = Join-Path $pai $novo
    }
    for ($k = 0; $k -lt 6; $k++) {
      try { Remove-Item -LiteralPath $pasta -Recurse -Force -ErrorAction Stop; return $true } catch { Start-Sleep -Milliseconds 900 }
    }
    return -not (Test-Path -LiteralPath $pasta)
  }

  foreach ($a in $atalhos) { Remove-Item -LiteralPath $a.FullName -Force; Ok "$(T 'Atalho removido:' 'Shortcut removed:') $($a.Name)" }
  $sobrou = @()
  foreach ($pasta in (@($(if ($temPasta) { $DEST })) + $restos | Where-Object { $_ })) {
    if (Apagar $pasta) { Ok "$(T 'Pasta removida:' 'Folder removed:') $pasta" } else { $sobrou += $pasta }
  }
  if ($sobrou.Count) {
    Write-Host "  $LAR!$RST $(T 'Quase tudo foi removido, mas o Windows ainda segura alguns arquivos. Reinicie o PC e rode este comando de novo pra terminar.' 'Almost everything was removed, but Windows is still holding a few files. Restart the PC and run this command again to finish.')"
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
