// temas visuais do Hive: cores da interface + paleta do terminal.
// "hive" usa as cores do config.json (corDestaque, fundoJanela, tema), então quem já personalizou não perde nada.
(() => {
  const term = (fundo, texto, cursor, selecao, c) => ({
    background: fundo, foreground: texto, cursor, cursorAccent: fundo, selectionBackground: selecao,
    black: c[0], red: c[1], green: c[2], yellow: c[3], blue: c[4], magenta: c[5], cyan: c[6], white: c[7],
    brightBlack: c[8], brightRed: c[9], brightGreen: c[10], brightYellow: c[11],
    brightBlue: c[12], brightMagenta: c[13], brightCyan: c[14], brightWhite: c[15],
  });

  window.TEMAS = {
    hive: { nome: 'Hive', ui: null, terminal: null }, // preenchido com o config na hora de aplicar
    dracula: {
      nome: 'Dracula',
      ui: { destaque: '#bd93f9', fundo: '#282a36', lateral: '#21222c', painel: '#343746', texto: '#f8f8f2' },
      terminal: term('#282a36', '#f8f8f2', '#f8f8f2', '#44475a', ['#21222c', '#ff5555', '#50fa7b', '#f1fa8c', '#bd93f9', '#ff79c6', '#8be9fd', '#f8f8f2',
        '#6272a4', '#ff6e6e', '#69ff94', '#ffffa5', '#d6acff', '#ff92df', '#a4ffff', '#ffffff']),
    },
    escuro: {
      nome: 'Escuro',
      ui: { destaque: '#e5e5e5', fundo: '#121212', lateral: '#0c0c0c', painel: '#1c1c1c', texto: '#e6e6e6' },
      terminal: term('#121212', '#d4d4d4', '#e5e5e5', '#264f78', ['#1e1e1e', '#f44747', '#6a9955', '#d7ba7d', '#569cd6', '#c586c0', '#4ec9b0', '#d4d4d4',
        '#808080', '#f14c4c', '#23d18b', '#f5f543', '#3b8eea', '#d670d6', '#29b8db', '#ffffff']),
    },
    onedark: {
      nome: 'One Dark',
      ui: { destaque: '#61afef', fundo: '#282c34', lateral: '#21252b', painel: '#2f343e', texto: '#abb2bf' },
      terminal: term('#282c34', '#abb2bf', '#528bff', '#3e4451', ['#282c34', '#e06c75', '#98c379', '#e5c07b', '#61afef', '#c678dd', '#56b6c2', '#abb2bf',
        '#5c6370', '#e06c75', '#98c379', '#e5c07b', '#61afef', '#c678dd', '#56b6c2', '#ffffff']),
    },
    tokyonight: {
      nome: 'Tokyo Night',
      ui: { destaque: '#7aa2f7', fundo: '#1a1b26', lateral: '#16161e', painel: '#222436', texto: '#c0caf5' },
      terminal: term('#1a1b26', '#c0caf5', '#c0caf5', '#33467c', ['#15161e', '#f7768e', '#9ece6a', '#e0af68', '#7aa2f7', '#bb9af7', '#7dcfff', '#a9b1d6',
        '#414868', '#f7768e', '#9ece6a', '#e0af68', '#7aa2f7', '#bb9af7', '#7dcfff', '#c0caf5']),
    },
    catppuccin: {
      nome: 'Catppuccin Mocha',
      ui: { destaque: '#cba6f7', fundo: '#1e1e2e', lateral: '#181825', painel: '#26263a', texto: '#cdd6f4' },
      terminal: term('#1e1e2e', '#cdd6f4', '#f5e0dc', '#45475a', ['#45475a', '#f38ba8', '#a6e3a1', '#f9e2af', '#89b4fa', '#f5c2e7', '#94e2d5', '#bac2de',
        '#585b70', '#f38ba8', '#a6e3a1', '#f9e2af', '#89b4fa', '#f5c2e7', '#94e2d5', '#a6adc8']),
    },
    nord: {
      nome: 'Nord',
      ui: { destaque: '#88c0d0', fundo: '#2e3440', lateral: '#272c36', painel: '#353c4a', texto: '#d8dee9' },
      terminal: term('#2e3440', '#d8dee9', '#d8dee9', '#434c5e', ['#3b4252', '#bf616a', '#a3be8c', '#ebcb8b', '#81a1c1', '#b48ead', '#88c0d0', '#e5e9f0',
        '#4c566a', '#bf616a', '#a3be8c', '#ebcb8b', '#81a1c1', '#b48ead', '#8fbcbb', '#eceff4']),
    },
    gruvbox: {
      nome: 'Gruvbox',
      ui: { destaque: '#fe8019', fundo: '#282828', lateral: '#1d2021', painel: '#32302f', texto: '#ebdbb2' },
      terminal: term('#282828', '#ebdbb2', '#ebdbb2', '#504945', ['#282828', '#cc241d', '#98971a', '#d79921', '#458588', '#b16286', '#689d6a', '#a89984',
        '#928374', '#fb4934', '#b8bb26', '#fabd2f', '#83a598', '#d3869b', '#8ec07c', '#ebdbb2']),
    },
    github: {
      nome: 'GitHub Dark',
      ui: { destaque: '#2f81f7', fundo: '#0d1117', lateral: '#010409', painel: '#161b22', texto: '#e6edf3' },
      terminal: term('#0d1117', '#e6edf3', '#2f81f7', '#264f78', ['#484f58', '#ff7b72', '#3fb950', '#d29922', '#58a6ff', '#bc8cff', '#39c5cf', '#b1bac4',
        '#6e7681', '#ffa198', '#56d364', '#e3b341', '#79c0ff', '#d2a8ff', '#56d4dd', '#ffffff']),
    },
    solarized: {
      nome: 'Solarized Dark',
      ui: { destaque: '#b58900', fundo: '#002b36', lateral: '#00212b', painel: '#073642', texto: '#93a1a1' },
      terminal: term('#002b36', '#93a1a1', '#93a1a1', '#073642', ['#073642', '#dc322f', '#859900', '#b58900', '#268bd2', '#d33682', '#2aa198', '#eee8d5',
        '#586e75', '#cb4b16', '#859900', '#b58900', '#268bd2', '#6c71c4', '#2aa198', '#fdf6e3']),
    },
  };

  // tema salvo neste PC (ou o "visual" do config, ou o Hive padrão)
  window.temaEscolhido = (cfg) => {
    const salvo = localStorage.getItem('hive.tema');
    return window.TEMAS[salvo] ? salvo : (window.TEMAS[cfg.visual] ? cfg.visual : 'hive');
  };

  // cores efetivas de um tema (o "hive" vem do config)
  window.coresDoTema = (id, cfg) => {
    const t = window.TEMAS[id] || window.TEMAS.hive;
    if (t.ui) return t;
    return {
      nome: t.nome,
      ui: { destaque: cfg.corDestaque, fundo: cfg.fundoJanela, lateral: '#0a0c10', painel: '#15181f', texto: '#e6e1d6' },
      terminal: cfg.tema,
    };
  };

  // aplica na interface (variáveis CSS); o terminal é trocado pelo renderer em cada sessão aberta
  window.aplicarCoresUi = (ui) => {
    const r = document.documentElement.style;
    r.setProperty('--destaque', ui.destaque);
    r.setProperty('--fundo', ui.fundo);
    r.setProperty('--lateral', ui.lateral);
    r.setProperty('--painel', ui.painel);
    r.setProperty('--texto', ui.texto);
  };
})();
