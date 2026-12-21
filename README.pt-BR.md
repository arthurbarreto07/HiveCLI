<div align="center">

<img src="docs/banner.svg" alt="Hive CLI — a central de comando do Claude Code" width="100%"/>

<p><a href="README.md">English</a> · <b>Português</b></p>

[![Plataforma](https://img.shields.io/badge/plataforma-Windows%2010%2F11-0d0f14?style=for-the-badge&logo=windows&logoColor=ff7a45)](#-instale-em-5-minutos)
[![Electron](https://img.shields.io/badge/Electron-33-0d0f14?style=for-the-badge&logo=electron&logoColor=9feaf9)](https://www.electronjs.org/)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-pronto-0d0f14?style=for-the-badge&logo=anthropic&logoColor=ff7a45)](https://docs.claude.com/pt/docs/claude-code)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-0d0f14?style=for-the-badge&color=ff7a45)](LICENSE)
[![Estrelas](https://img.shields.io/github/stars/arthurbarreto07/HiveCLI?style=for-the-badge&logo=github&color=0d0f14&labelColor=0d0f14&label=estrelas)](https://github.com/arthurbarreto07/HiveCLI/stargazers)

**Rode quatro agentes do Claude Code lado a lado. Veja num relance qual está trabalhando, qual terminou e qual está esperando você.**

[Instalar](#-instale-em-5-minutos) · [Recursos](#-recursos) · [Como funciona](#-como-funciona) · [Modo demo](#-modo-demonstração) · [Problemas comuns](#-problemas-comuns)

<br/>

<img src="docs/demo.gif" alt="Hive CLI rodando quatro sessões do Claude Code em grade 2×2, com os status mudando ao vivo na barra lateral" width="100%"/>

<br/><br/>

**Uma linha no PowerShell e, cerca de um minuto depois, está pronto:**

<img src="docs/instalador.gif" alt="O instalador de uma linha: confere Node.js, Git e Claude Code, baixa o Hive CLI e instala" width="88%"/>

</div>

---

## ✨ Por que o Hive CLI?

O Claude Code rende mais quando você dá várias tarefas ao mesmo tempo. O terminal comum não foi feito para isso: as abas escondem qual agente ainda está trabalhando, respostas prontas se perdem no meio das outras e você só descobre que estourou o limite de uso quando já é tarde.

**O Hive CLI é um terminal para Windows feito só para o Claude Code.** Ele roda o `claude` oficial (nada é reimplementado nem passa por servidor intermediário) e coloca em volta o painel de controle que faltava.

## 🚀 Recursos

<table>
<tr>
<td width="50%" valign="top">

### ⊞ Tela dividida, até 4 painéis
1, 2, 3 ou 4 sessões na tela, cada uma com um terminal de verdade do Claude Code (xterm.js + ConPTY). Sessão nova abre exatamente no painel que você selecionou.

### ● Status ao vivo de cada sessão
Cada card mostra o que o agente está fazendo, lido direto do registro de sessões do próprio Claude Code:

| | |
|---|---|
| 🟡 **Trabalhando** | o agente está rodando |
| 🟢 **Finalizado** | terminou a resposta |
| 🟠 **Esperando** | precisa da sua permissão |
| 🔴 **Parada** | parada, sem fazer nada |

### 🔔 Notificações sem enxurrada
Uma notificação do Windows aparece **uma vez por resposta final**. O Hive CLI confere no histórico da conversa, então comandos longos não geram alarme falso. Clicar nela leva direto para a sessão.

### ◔ Anel de uso
Seus limites do plano (5 horas e semanal) num anel pequeno na barra lateral, com um painel igual ao do claude.ai. Os números vêm da status line do Claude Code, sem nenhuma consulta extra.

</td>
<td width="50%" valign="top">

### ▣ Projetos
Agrupe sessões em projetos com ícone próprio (qualquer imagem), arraste para reordenar, abra e feche.

### 🏷️ Títulos automáticos
Chega de dez abas chamadas "claude". Cada sessão ganha o título que o Claude dá ou um título curto escrito pelo Haiku a partir das suas primeiras mensagens.

### ♻️ Restaurar o workspace
Feche o Hive CLI, abra de novo e escolha trazer de volta todas as sessões, cada uma no seu painel.

### 🕘 Histórico com busca
Busque e retome qualquer conversa antiga, abra uma cópia de uma que está rodando em outro lugar, renomeie ou mande para a Lixeira.

### 🖥️ Claude Desktop dentro do Hive CLI
Encaixe o app Claude Desktop de verdade num painel, com ferramentas, arquivos e extensões funcionando.

### ◉ Remote Control de qualquer PC
Abra sessões com Remote Control e converse com as que rodam nos seus outros computadores direto no Hive, sem precisar do Claude Desktop. O Codex CLI também funciona.

### 🎨 Temas
Hive, Dracula, Escuro, One Dark, Tokyo Night, Catppuccin, Nord, Gruvbox, GitHub Dark e Solarized. Passe o mouse para ver a prévia e clique para aplicar: a interface inteira e todos os terminais abertos trocam na hora.

### 👋 Primeira abertura
Uma tela de boas-vindas pergunta o idioma (português ou inglês) e um tour de 6 passos mostra onde fica cada coisa. Dá para rever quando quiser no menu 🎨.

### 🌐 Português e inglês
Troque o idioma quando quiser no menu 🎨: a interface e as respostas do Claude acompanham.

</td>
</tr>
</table>

## 📸 Prints

<img src="docs/destaque-sessoes-pt.png" alt="Rode até 4 sessões ao mesmo tempo"/>

<table>
<tr>
<td width="50%"><img src="docs/destaque-status-pt.png" alt="Saiba na hora quem terminou"/></td>
<td width="50%"><img src="docs/destaque-uso-pt.png" alt="Seu limite do plano sempre à vista"/></td>
</tr>
</table>

<img src="docs/temas.png" alt="Temas: Dracula, Tokyo Night, Nord, Gruvbox"/>

<table>
<tr>
<td width="50%"><img src="docs/boas-vindas.png" alt="Tela de boas-vindas com a escolha de idioma"/></td>
<td width="50%"><img src="docs/tutorial.png" alt="O tour da primeira abertura"/></td>
</tr>
<tr>
<td align="center"><sub>Boas-vindas: escolha o idioma</sub></td>
<td align="center"><sub>Um tour rápido na primeira abertura</sub></td>
</tr>
</table>

<img src="docs/tela.png" alt="Quatro sessões em grade 2×2"/>
<p align="center"><sub>Quatro agentes, quatro status: trabalhando, finalizado, finalizado e esperando permissão.</sub></p>

<table>
<tr>
<td width="50%"><img src="docs/tela-projetos.png" alt="Projetos com ícone próprio"/></td>
<td width="50%"><img src="docs/tela-uso.png" alt="Painel de uso do plano"/></td>
</tr>
<tr>
<td align="center"><sub>Projetos com ícone próprio</sub></td>
<td align="center"><sub>Uso do plano, 5 horas e semanal</sub></td>
</tr>
</table>

## 📦 Instale em 5 minutos

> **Você precisa de:** Windows 10 ou 11 e um plano do Claude (Pro, Max, Team ou Enterprise) ou uma chave da API da Anthropic.

### ⚡ Em uma linha

Abra o **PowerShell** (aperte <kbd>Win</kbd>, digite `powershell` e aperte <kbd>Enter</kbd>) e cole:

```powershell
irm https://raw.githubusercontent.com/arthurbarreto07/HiveCLI/main/install.ps1 | iex
```

Ele instala o que faltar (Node.js, Git, Claude Code), baixa o Hive CLI em `~\HiveCLI`, deixa tudo pronto e cria o atalho **Hive CLI**. Rode de novo quando quiser atualizar.

### 🛠️ Ou passo a passo

Prefere ver cada etapa? Siga os passos abaixo. Cada um diz como conferir se deu certo.

#### Passo 1 · Instale as ferramentas (pule o que você já tem)

| Ferramenta | Para ver se já tem | Se não tiver, rode |
|---|---|---|
| **Node.js 20+** | `node -v` | `winget install OpenJS.NodeJS.LTS` |
| **Git** | `git --version` | `winget install Git.Git` |
| **Claude Code** | `claude --version` | `irm https://claude.ai/install.ps1 \| iex` |

> 💡 Depois de instalar alguma coisa, **feche o PowerShell e abra de novo**, para o Windows achar o comando novo.

Depois, entre na sua conta do Claude Code uma vez (ele abre o navegador):

```powershell
claude
```

Quando aparecer o campo de digitação do Claude, o login está feito. Digite `/exit` para sair.

#### Passo 2 · Baixe o Hive CLI

```powershell
cd $HOME
git clone https://github.com/arthurbarreto07/HiveCLI.git
cd HiveCLI
```

<sub>Sem Git? Clique no botão verde <b>Code</b> nesta página → <b>Download ZIP</b>, descompacte e abra o PowerShell dentro da pasta.</sub>

#### Passo 3 · Instale

```powershell
npm install
```

Leva cerca de um minuto (ele baixa o Electron). Algumas linhas amarelas de `warn` são normais.

#### Passo 4 · Crie o atalho

```powershell
npm run atalho
```

Aparece um ícone **Hive CLI** na Área de Trabalho e no Menu Iniciar.

#### Passo 5 · Abra 🎉

Dê dois cliques em **Hive CLI**. Aperte <kbd>Ctrl</kbd>+<kbd>T</kbd> para abrir uma sessão nova e use os botões de layout no topo para dividir a tela.

<sub>Prefere o terminal? `npm start` dentro da pasta faz a mesma coisa.</sub>

### Atualizar

Rode o mesmo comando de instalação de novo. Ele atualiza o Hive e mantém suas configurações:

```powershell
irm https://raw.githubusercontent.com/arthurbarreto07/HiveCLI/main/install.ps1 | iex
```

### Desinstalar

```powershell
$env:HIVE_LANG = 'pt'; irm https://raw.githubusercontent.com/arthurbarreto07/HiveCLI/main/uninstall.ps1 | iex
```

Remove a pasta do Hive e os atalhos dele, e pergunta antes de apagar seus dados do Hive (projetos, nomes das sessões, preferências). Node.js, Git, Claude Code e suas conversas do Claude nunca são apagados.

## ⌨️ Atalhos de teclado

| Teclas | O que faz |
|---|---|
| <kbd>Ctrl</kbd>+<kbd>T</kbd> | Sessão nova |
| <kbd>Ctrl</kbd>+<kbd>A</kbd> | Seleciona a conversa inteira |
| <kbd>Ctrl</kbd>+<kbd>C</kbd> / <kbd>Ctrl</kbd>+<kbd>V</kbd> | Copia (com algo selecionado) / cola |
| Botão direito num card | Renomear, mover para projeto, fechar, apagar |
| Botão direito em **Nova sessão** | Codex, Remote Control, Claude Desktop, novo projeto |

## ⚙️ Configuração

Os padrões ficam no [`config.json`](config.json). Para mudar algo, crie um `config.local.json` ao lado dele. Ele fica fora do git, então as atualizações nunca apagam suas preferências:

```json
{
  "pastaInicial": "C:\\Users\\voce\\dev",
  "argumentos": ["--permission-mode", "auto"],
  "idiomaApp": "pt",
  "corDestaque": "#ff7a45"
}
```

| Chave | O que faz |
|---|---|
| `pastaInicial` | Pasta onde as sessões novas começam |
| `argumentos` | Opções extras passadas para o `claude` |
| `idiomaApp` | Idioma da interface: `auto` (segue o Windows), `pt` ou `en` |
| `idioma` | Idioma em que o Claude responde (`auto` acompanha a interface) |
| `visual` | Tema padrão (`hive`, `dracula`, `escuro`, `onedark`, `tokyonight`, `catppuccin`, `nord`, `gruvbox`, `github`, `solarized`). O botão 🎨 tem prioridade |
| `corDestaque` | Cor de destaque da interface |
| `tema` | Cores do terminal |
| `fonte`, `tamanhoFonte` | Fonte do terminal |

## 🧠 Como funciona

```mermaid
flowchart LR
    subgraph HIVE["Hive CLI (Electron)"]
        UI["Interface<br/>painéis xterm.js · barra lateral"]
        MAIN["Processo principal"]
    end
    UI <-->|IPC| MAIN
    MAIN -->|node-pty / ConPTY| C1["claude"]
    MAIN -->|node-pty / ConPTY| C2["claude"]
    MAIN -->|node-pty / ConPTY| C3["claude"]
    C1 & C2 & C3 -->|grava| REG[("~/.claude/sessions<br/>status ao vivo")]
    C1 & C2 & C3 -->|grava| HIST[("~/.claude/projects<br/>conversas")]
    C1 & C2 & C3 -->|status line| USE[("limites de uso")]
    REG & HIST & USE -->|lê| MAIN
    MAIN -->|Win32 via koffi| DESK["Janela do Claude Desktop"]
```

- **Sem intermediário e sem chave de API.** O Hive CLI abre o `claude` oficial num pseudoterminal. Seu login, configurações, servidores MCP e hooks continuam funcionando.
- **O status** vem do registro que o Claude Code mantém em `~/.claude/sessions`. O **"finalizado"** é confirmado lendo a última resposta no histórico da conversa.
- **O uso** vem de um script pequeno de status line ([`statusline.js`](statusline.js)) que o Claude Code chama depois de cada resposta.
- **O Claude Desktop** é encaixado com algumas chamadas da API do Windows ([`embutir.js`](embutir.js)) e devolvido intacto quando o Hive CLI fecha.

```
HiveCLI/
├── main.js          # sessões, terminais, histórico, títulos, uso, notificações
├── renderer.js      # painéis, barra lateral, projetos, cards
├── preload.js       # ponte segura entre os dois
├── embutir.js       # encaixa a janela do Claude Desktop (Win32)
├── statusline.js    # status line que registra o uso do plano
├── index.html       # layout e estilos
├── scripts/         # npm run atalho (atalho na Área de Trabalho)
└── demo/            # modo demonstração usado nos prints acima
```

## 🎬 Modo demonstração

Todos os prints e o GIF acima saíram de um modo demonstração com dados de exemplo. Dá para ver a interface sem mexer nas suas conversas de verdade:

```powershell
npm run demo              # abre o Hive CLI com sessões e projetos de exemplo
npm run demo -- --gravar  # regrava docs/*.png e docs/demo.gif (precisa do ffmpeg)
npm run demo -- --gravar --en   # o mesmo, com a interface em inglês (*-en.png)
node_modules\electron\dist\electron.exe demo\gravar-instalador.js   # regrava o docs/instalador.gif
```

O agente de demonstração ([`demo/agente-demo.js`](demo/agente-demo.js)) só toca um roteiro, sem chamar nenhuma IA.

## 🩺 Problemas comuns

<details>
<summary><b><code>node</code>, <code>npm</code>, <code>git</code> ou <code>claude</code> "não é reconhecido"</b></summary>

Feche o PowerShell e abra um novo depois de instalar. Se continuar, reinicie o Windows uma vez para ele atualizar o PATH.
</details>

<details>
<summary><b>O Hive CLI abre, mas o terminal diz "Not logged in"</b></summary>

Rode `claude` uma vez no PowerShell e termine o login no navegador. Depois abra uma sessão nova no Hive CLI.
</details>

<details>
<summary><b><code>winget</code> não é reconhecido</b></summary>

Instale o **Instalador de Aplicativo** (App Installer) pela Microsoft Store, ou baixe o Node.js em [nodejs.org](https://nodejs.org/) e o Git em [git-scm.com](https://git-scm.com/).
</details>

<details>
<summary><b>O anel de uso mostra "Uso indisponível"</b></summary>

Ele se preenche depois da primeira resposta do Claude em qualquer sessão do Hive CLI.
</details>

## 🗺️ Próximos passos

- [ ] Instalador `.exe` de um clique na aba Releases
- [x] Interface em inglês
- [ ] Suporte a macOS e Linux
- [ ] Gráficos de custo e tokens por sessão
- [ ] Mandar o mesmo pedido para vários painéis de uma vez

## 🤝 Contribuir

Issues e pull requests são bem-vindos! Comece pelo [guia de contribuição](CONTRIBUTING.md) (aceita PT) e pelas issues [`good first issue`](https://github.com/arthurbarreto07/HiveCLI/labels/good%20first%20issue), ou mande um oi nas [Discussions](https://github.com/arthurbarreto07/HiveCLI/discussions). Se o Hive CLI melhorou seu dia com o Claude Code, **uma ⭐ ajuda muito**: é assim que outras pessoas encontram o projeto.

<div align="center">

[![Gráfico de estrelas](https://api.star-history.com/svg?repos=arthurbarreto07/HiveCLI&type=Date&theme=dark)](https://star-history.com/#arthurbarreto07/HiveCLI&Date)

<br/>

<sub>Feito no Brasil com ☕ e Claude Code · <a href="LICENSE">Licença MIT</a></sub>

</div>
