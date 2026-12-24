// tradução da interface: o código do app escreve em português, e aqui os textos conhecidos
// viram inglês quando a interface está em "en" (config "idiomaApp", ou o idioma do Windows).
// Só troca textos que batem exatamente com a lista: títulos de sessão e o terminal ficam como estão.
(() => {
  const lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'pt';
  window.IDIOMA = lang;
  window.LOCALE = lang === 'en' ? 'en-US' : 'pt-BR';
  document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';
  window.t = (s) => s;
  if (lang !== 'en') return;

  const EXATO = {
    // barra lateral e topo
    'Nova sessão': 'New session', 'Nova em outra pasta…': 'New in another folder…', 'Remote Control de outro PC…': 'Remote Control from another PC…',
    '＋ Remote Control de outro PC': '＋ Remote Control from another PC',
    '⟳ Atualizar': '⟳ Refresh', 'Recarregar a lista de sessões': 'Reload the session list',
    'outro pc': 'other pc',
    'Converse com as sessões de Remote Control que rodam nos seus outros computadores (claude.ai/code, sem abrir o Claude Desktop)': 'Chat with the Remote Control sessions running on your other computers (claude.ai/code, no Claude Desktop needed)',
    'PROJETOS': 'PROJECTS', 'ABERTAS': 'OPEN', 'RECENTES': 'RECENT', 'Buscar sessão…': 'Search sessions…',
    'Uso do plano…': 'Plan usage…', 'Uso indisponível': 'Usage unavailable', 'Carregando…': 'Loading…',
    'Dividir a tela (Ctrl+1 a Ctrl+4)': 'Split the screen (Ctrl+1 to Ctrl+4)', '1 painel': '1 pane', '2 painéis': '2 panes',
    '3 painéis': '3 panes', '4 painéis': '4 panes', 'Minimizar': 'Minimize', 'Maximizar': 'Maximize', 'Fechar': 'Close',
    'Liga o Remote Control na sessão atual (continua pelo celular / claude.ai)': 'Turn on Remote Control for the current session (continue from your phone / claude.ai)',
    'Botão direito: Codex, Remote Control, Claude Desktop': 'Right-click: Codex, Remote Control, Claude Desktop',
    'Lista as sessões que rodam na nuvem (claude.ai/code) e traz uma pra cá': 'Lists the sessions running in the cloud (claude.ai/code) and brings one here',
    'Novo projeto': 'New project', 'Atualizar': 'Refresh', 'Uso do plano do Claude (clique pra detalhes)': 'Claude plan usage (click for details)',
    'Nenhum projeto. Clique no ＋ pra criar.': 'No projects yet. Click ＋ to create one.',
    'Vazio. Botão direito no projeto → Editar, ou botão direito numa sessão → Mover pra projeto.': 'Empty. Right-click the project → Edit, or right-click a session → Move to project.',
    'Nenhuma sessão aberta.': 'No open sessions.', 'Nenhuma sessão encontrada.': 'No sessions found.', 'Nada por aqui.': 'Nothing here.',
    'Nenhuma sessão com Remote Control ligado neste notebook.': 'No sessions with Remote Control on this computer.',
    'Em segundo plano': 'In the background',
    'Continuam rodando, mas não estão em nenhum painel. Clique pra trazer pra tela.': 'Still running, but not in any pane. Click to bring one to the screen.',
    'Clique pra trocar o ícone': 'Click to change the icon',
    // status
    'TRABALHANDO': 'WORKING', 'FINALIZADO': 'DONE', 'PARADA': 'IDLE', 'ESPERANDO': 'WAITING', 'INICIANDO': 'STARTING',
    'ATIVA': 'ACTIVE', 'ENCERRADA': 'ENDED', 'trabalhando': 'working', 'esperando você': 'waiting for you', 'parada': 'idle',
    'iniciando': 'starting', 'ativa': 'active', 'encerrada': 'ended', 'na tela': 'on screen', 'agora': 'now',
    'Remote Control ligado': 'Remote Control on', '● Remote Control ligado': '● Remote Control on',
    // menus
    'IDIOMA': 'LANGUAGE', 'Ver o tutorial': 'Show the tutorial', 'TEMA': 'THEME', 'Escuro': 'Dark', 'Tema (Dracula, Nord, Tokyo Night…)': 'Theme (Dracula, Nord, Tokyo Night…)',
    'Sessão': 'Session', 'Abrir': 'Open', 'Apagar': 'Delete', 'Renomear': 'Rename', 'Abrir aqui': 'Open here', 'Fechar sessão': 'Close session',
    'Fechar e apagar': 'Close and delete', 'Retomar com Remote Control': 'Resume with Remote Control',
    'Mover pra outro projeto…': 'Move to another project…', 'Mover pra projeto…': 'Move to project…', 'MOVER PARA': 'MOVE TO',
    '＋ Novo projeto…': '＋ New project…', 'Novo projeto…': 'New project…', 'Tirar do projeto': 'Remove from project',
    'Editar (nome e sessões)…': 'Edit (name and sessions)…', 'Nova sessão dentro do projeto': 'New session in this project',
    '↑ Mover pra cima': '↑ Move up', '↓ Mover pra baixo': '↓ Move down', 'Trocar ícone…': 'Change icon…',
    'Escolher ícone…': 'Choose icon…', 'Remover ícone': 'Remove icon', 'Abrir Claude Desktop': 'Open Claude Desktop',
    'Adicionar Claude Desktop': 'Add Claude Desktop', 'Apagar projeto': 'Delete project', 'Novo Codex': 'New Codex',
    'Nova com Remote Control': 'New with Remote Control',
    // painéis
    'Painel vazio': 'Empty pane', 'ou clique numa sessão da lista': 'or click a session in the list', 'Sessão encerrada.': 'Session ended.',
    '⇱ Soltar': '⇱ Detach', 'Enviar ▸': 'Send ▸', 'Enviar o texto selecionado para outro painel': 'Send the selected text to another pane',
    'Soltar: o Claude Desktop volta a ser uma janela separada': 'Detach: Claude Desktop goes back to being a separate window',
    'Falar (ditado por voz do Windows). Fale e depois aperte Enter pra enviar.': 'Speak (Windows voice typing). Talk, then press Enter to send.',
    'Enter salva · Esc cancela': 'Enter saves · Esc cancels', 'Sessão retomada': 'Resumed session', 'Da nuvem': 'From the cloud',
    'app do Claude': 'Claude app', 'aberto aqui': 'open here', 'sessões do notebook': 'sessions on this computer',
    'app do Claude, encaixado': 'Claude app, docked',
    'o app de verdade, encaixado aqui · ferramentas, arquivos, Chrome': 'the real app, docked here · tools, files, Chrome',
    // janela de projeto e confirmações
    'NOME DO PROJETO': 'PROJECT NAME', 'SESSÕES DENTRO DELE': 'SESSIONS IN IT', 'Cancelar': 'Cancel', 'Criar projeto': 'Create project',
    'Salvar': 'Save', 'ex.: Azyon Tech': 'e.g. Acme Inc',
    'Só o projeto some. As sessões que estavam nele continuam salvas e voltam pra lista de Recentes.': 'Only the project goes away. Its sessions stay saved and go back to the Recent list.',
    'RESTAURAR WORKSPACE?': 'RESTORE WORKSPACE?', 'Enter = sim · Esc = não': 'Enter = yes · Esc = no', 'Não': 'No', 'Sim, restaurar': 'Yes, restore',
    // avisos rápidos
    'Espere a sessão iniciar pra renomear': 'Wait for the session to start before renaming', 'Renomeada': 'Renamed',
    'Movida pra Lixeira': 'Moved to Recycle Bin', 'Tirada do projeto': 'Removed from project', 'Ícone do projeto atualizado': 'Project icon updated',
    'Não consegui abrir essa imagem': "Couldn't open that image", 'Projeto apagado': 'Project deleted', 'Dê um nome pro projeto': 'Give the project a name',
    'Projeto salvo': 'Project saved', 'Projeto criado': 'Project created', 'Abrindo com o histórico…': 'Opening with history…',
    'Tudo selecionado · Ctrl+C copia': 'All selected · Ctrl+C copies', 'Abrindo o Claude Desktop…': 'Opening Claude Desktop…',
    'Não consegui encaixar o Claude Desktop': "Couldn't dock Claude Desktop", 'Claude Desktop foi fechado': 'Claude Desktop was closed',
    'Selecione o texto no painel primeiro': 'Select text in the pane first', 'Pode falar · Enter envia': 'Go ahead and talk · Enter sends',
    'Copiado': 'Copied', 'Retomando com Remote Control…': 'Resuming with Remote Control…', 'Workspace restaurado': 'Workspace restored',
    'Abra uma sessão primeiro': 'Open a session first', 'O Claude precisa de uma resposta ou permissão.': 'Claude needs an answer or permission.',
    // uso do plano
    'Sessão (renova a cada 5h)': 'Session (resets every 5h)', 'Semanal · todos os modelos': 'Weekly · all models',
    'Semanal · Opus': 'Weekly · Opus', 'Semanal · Sonnet': 'Weekly · Sonnet', 'Ver tudo →': 'See all →',
    'Falha ao consultar o uso.': 'Failed to check usage.',
    'Muitas consultas seguidas. Tento de novo em alguns minutos.': 'Too many requests in a row. Trying again in a few minutes.',
    'Não achei o login do Claude neste PC.': "Couldn't find a Claude login on this PC.",
    'Login expirado. Abra uma sessão do Claude que ele renova sozinho.': 'Login expired. Open a Claude session and it renews itself.',
    'Sem conexão com a Anthropic.': 'No connection to Anthropic.', 'Encaixe indisponível neste PC.': 'Docking is unavailable on this PC.',
    'Não consegui abrir o Claude Desktop.': "Couldn't open Claude Desktop.",
  };
  const pl = (n, um, varios) => `${n} ${+n === 1 ? um : varios}`;
  const REGRAS = [
    [/^Tema: (.+)$/, (_, nome) => `Theme: ${nome}`],
    [/^(\d+) sess(?:ão|ões)( ·)?$/, (_, n, p) => pl(n, 'session', 'sessions') + (p || '')],
    [/^(\d+) rodando$/, (_, n) => `${n} running`],
    [/^(\d+) sess(?:ão|ões) selecionadas?$/, (_, n) => pl(n, 'session', 'sessions') + ' selected'],
    [/^(\d+) ligadas?$/, (_, n) => `${n} on`],
    [/^desligada · (.+)$/, (_, r) => `off · ${r}`],
    [/^Sessão (\d+)%( · Semana (\d+)%)?$/, (_, a, s, b) => `Session ${a}%` + (s ? ` · Week ${b}%` : '')],
    [/^Sessão: quanto você já usou do limite que renova a cada 5 horas \((.*)\)\.(?:\nSemana: quanto já usou do limite semanal \((.*)\)\.)?\nClique pra detalhes\.$/,
      (_, a, b) => `Session: how much of the 5-hour limit you've used (${a}).` + (b !== undefined ? `\nWeek: how much of the weekly limit you've used (${b}).` : '') + '\nClick for details.'],
    [/^Limites de uso do plano( · .+)?$/, (_, p) => `Plan usage limits${p || ''}`],
    [/^Atualizado agora$/, () => 'Updated just now'], [/^Atualizado há (.+)$/, (_, x) => `Updated ${x} ago`],
    [/^Redefine às (.+)$/, (_, h) => `Resets at ${h}`], [/^Redefine (.+)$/, (_, h) => `Resets ${h}`], [/^Reinicia (.+)$/, (_, h) => `Resets ${h}`],
    [/^Movida pra (.+)$/, (_, p) => `Moved to ${p}`], [/^Tirar de (.+)$/, (_, p) => `Remove from ${p}`],
    [/^Apagar o projeto "(.*)"\?$/s, (_, p) => `Delete the project "${p}"?`],
    [/^(.*)\nBotão direito: renomear, escolher sessões, apagar$/s, (_, p) => `${p}\nRight-click: rename, choose sessions, delete`],
    [/^(.*)\n\nClique pra retomar$/s, (_, p) => `${p}\n\nClick to resume`],
    [/^(.*)\nRemote Control ligado$/s, (_, p) => `${p}\nRemote Control on`],
    [/^Enviado para o (.+)$/, (_, a) => `Sent to ${a}`],
    [/^● (.+): esperando você$/, (_, x) => `● ${x}: waiting for you`], [/^✓ (.+) terminou$/, (_, x) => `✓ ${x} finished`],
    [/^(.+) está esperando você$/, (_, x) => `${x} is waiting for you`], [/^(.+) terminou$/, (_, x) => `${x} finished`],
    [/^Pronto pra próxima\.(.*)$/, (_, r) => `Ready for the next one.${r}`],
    [/^(\d+) na tela · (\d+) em segundo plano \(abertas, mas fora da tela\)$/, (_, a, b) => `${a} on screen · ${b} in the background (open, but off screen)`],
    [/^Da última vez ficaram (\d+) sess(?:ão aberta|ões abertas)\. Quer abrir tudo de novo, com as conversas\?$/,
      (_, n) => `Last time you had ${pl(n, 'session', 'sessions')} open. Reopen them all, with their conversations?`],
    [/^Mensagem do (.+?) \(outro agente rodando ao lado, no painel "(.*?)"\):\n\n/s, (_, a, p) => `Message from ${a} (another agent running next to you, in the "${p}" pane):\n\n`],
    [/^outro pc( · .*)?$/, (_, r = '') => `other pc${r.replace(/ · na tela$/, ' · on screen')}`],
    [/^(.*) · na tela$/, (_, r) => `${r} · on screen`],
    [/^Sessão (\d+)$/, (_, n) => `Session ${n}`],
  ];

  function t(s) {
    if (typeof s !== 'string' || !s) return s;
    const ini = s.match(/^\s*/)[0], fim = s.match(/\s*$/)[0];
    const meio = s.trim();
    if (!meio) return s;
    if (EXATO[meio]) return ini + EXATO[meio] + fim;
    for (const [re, f] of REGRAS) if (re.test(meio)) return ini + meio.replace(re, f) + fim;
    return s;
  }
  window.t = t;

  // fora do terminal e do que você digita
  const ignorar = (el) => !el || el.closest?.('.xterm, textarea, [contenteditable], .letreiro, pre');
  const ATTRS = ['title', 'placeholder', 'aria-label'];
  function traduzirNo(no) {
    if (no.nodeType === 3) {
      if (ignorar(no.parentElement)) return;
      const n = t(no.nodeValue);
      if (n !== no.nodeValue) no.nodeValue = n;
      return;
    }
    if (no.nodeType !== 1 || ignorar(no)) return;
    for (const a of ATTRS) {
      const v = no.getAttribute(a);
      if (v) { const n = t(v); if (n !== v) no.setAttribute(a, n); }
    }
    for (const filho of no.childNodes) traduzirNo(filho);
  }
  const obs = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') traduzirNo(m.target);
      else if (m.type === 'attributes') {
        if (ignorar(m.target)) continue;
        const v = m.target.getAttribute(m.attributeName);
        const n = t(v);
        if (v && n !== v) m.target.setAttribute(m.attributeName, n);
      }
      else for (const n of m.addedNodes) traduzirNo(n);
    }
  });
  const ligar = () => {
    traduzirNo(document.body);
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  };
  if (document.body) ligar(); else document.addEventListener('DOMContentLoaded', ligar);
})();
