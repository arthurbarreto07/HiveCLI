// Primeira abertura do Hive: logo animado "> HIVE CLI" (o mesmo do instalador), escolha de idioma
// e um mini tutorial que destaca as partes da tela. Tudo aqui é só interface; quem salva é o renderer.
(() => {
  // ---------- logo em pixels (mesmas letras do install.ps1) ----------
  const GLIFOS = {
    '>': ['#..', '.#.', '..#', '.#.', '#..'],
    H: ['#..#', '#..#', '####', '#..#', '#..#'],
    I: ['###', '.#.', '.#.', '.#.', '###'],
    V: ['#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
    E: ['####', '#...', '###.', '#...', '####'],
    C: ['.###', '#...', '#...', '#...', '.###'],
    L: ['#...', '#...', '#...', '#...', '####'],
    ' ': ['.', '.', '.', '.', '.'],
  };
  const linhas = ['', '', '', '', ''];
  [...'> HIVE CLI'].forEach((ch, i) => GLIFOS[ch].forEach((g, r) => { linhas[r] += (i ? '.' : '') + g; }));
  const W = linhas[0].length;
  const aceso = (r, c) => r >= 0 && r < 5 && c >= 0 && c < W && linhas[r][c] === '#';

  function montarLogo() {
    const el = document.createElement('div');
    el.className = 'ob-logo';
    el.style.gridTemplateColumns = `repeat(${W + 1}, var(--px))`;
    const celulas = [];
    for (let r = 0; r <= 5; r++) {
      for (let c = 0; c <= W; c++) {
        const d = document.createElement('i');
        const tipo = aceso(r, c) ? 'on' : aceso(r - 1, c - 1) ? 'sombra' : '';
        if (tipo) d.dataset.t = tipo;
        if (tipo === 'on') { const t = c / W; d.style.setProperty('--cor', `rgb(255, ${Math.round(92 + 92 * t)}, ${Math.round(38 + 54 * t)})`); }
        d.dataset.c = c;
        el.appendChild(d);
        celulas.push(d);
      }
    }
    // varredura da esquerda pra direita, depois um brilho passando
    const animar = async () => {
      const espera = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let k = 0; k <= W; k++) { celulas.forEach((d) => { if (+d.dataset.c === k) d.classList.add('ve'); }); await espera(18); }
      for (let p = -3; p <= W + 3; p++) {
        celulas.forEach((d) => {
          const dist = Math.abs(+d.dataset.c - p);
          d.classList.toggle('b1', d.dataset.t === 'on' && dist <= 1);
          d.classList.toggle('b2', d.dataset.t === 'on' && dist === 2);
        });
        await espera(14);
      }
      celulas.forEach((d) => d.classList.remove('b1', 'b2'));
    };
    return { el, animar };
  }

  async function digitar(el, texto, ms = 16) {
    for (const ch of texto) { el.textContent += ch; await new Promise((r) => setTimeout(r, ms)); }
  }

  // ---------- tela de boas-vindas: logo + idioma ----------
  window.hiveBoasVindas = (sugerido) => new Promise(async (ok) => {
    const tela = document.createElement('div');
    tela.className = 'ob-tela';
    tela.setAttribute('translate', 'no');
    const logo = montarLogo();
    tela.innerHTML = `<div class="ob-centro">
        <div class="ob-logo-caixa"></div>
        <div class="ob-frase"><b>Hive CLI</b><span class="ob-sep">·</span><span class="ob-digita"></span></div>
        <div class="ob-autor">made by <b>Arthur Barreto</b> · github.com/arthurbarreto07</div>
        <div class="ob-idioma">
          <div class="ob-rot">Choose your language · Escolha seu idioma</div>
          <div class="ob-ops">
            <button data-l="en"><b>English</b><small>Interface and Claude's answers in English</small></button>
            <button data-l="pt"><b>Português</b><small>Interface e respostas do Claude em português</small></button>
          </div>
          <small class="ob-dica">You can change it later in the 🎨 menu · Dá pra trocar depois no menu 🎨</small>
        </div>
      </div>`;
    tela.querySelector('.ob-logo-caixa').appendChild(logo.el);
    document.body.appendChild(tela);
    requestAnimationFrame(() => tela.classList.add('aberta'));

    await new Promise((r) => setTimeout(r, 250));
    await logo.animar();
    await digitar(tela.querySelector('.ob-digita'), 'the command center for Claude Code');
    tela.querySelector('.ob-autor').classList.add('ve');
    await new Promise((r) => setTimeout(r, 250));
    tela.querySelector('.ob-idioma').classList.add('ve');

    const botoes = [...tela.querySelectorAll('.ob-ops button')];
    const fim = (l) => {
      document.removeEventListener('keydown', tecla, true);
      tela.classList.add('saindo');
      setTimeout(() => { tela.remove(); ok(l); }, 260);
    };
    const tecla = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.key)) {
        e.preventDefault();
        botoes[(botoes.indexOf(document.activeElement) + 1) % botoes.length].focus();
      }
      if (e.key === 'Enter') { e.preventDefault(); fim(document.activeElement?.dataset?.l || sugerido); }
    };
    document.addEventListener('keydown', tecla, true);
    botoes.forEach((b) => (b.onclick = () => fim(b.dataset.l)));
    (botoes.find((b) => b.dataset.l === sugerido) || botoes[0]).focus();
  });

  // ---------- mini tutorial: destaca cada parte da tela ----------
  const PASSOS = {
    pt: [
      { alvo: '#novaBtn', titulo: 'Comece uma sessão', texto: 'Cada sessão é um Claude Code de verdade. <kbd>Ctrl+T</kbd> abre uma nova; o botão direito tem Codex e Claude Desktop.' },
      { alvo: '.layouts', titulo: 'Até 4 lado a lado', texto: 'Divida a tela em 1, 2, 3 ou 4 painéis (<kbd>Ctrl+1</kbd> a <kbd>Ctrl+4</kbd>) e deixe vários agentes trabalhando ao mesmo tempo.' },
      { alvo: '#abertas', titulo: 'Status de cada uma', texto: '<span class="ob-am">Amarelo</span> trabalhando, <span class="ob-vd">verde</span> finalizado, <span class="ob-lj">laranja</span> esperando você. O Hive só te avisa quando precisa.' },
      { alvo: '#projetosTitulo', titulo: 'Projetos e histórico', texto: 'Agrupe as sessões por projeto e encontre qualquer conversa antiga em <b>Recentes</b>.' },
      { alvo: '#nuvemBtn', titulo: 'Remote Control', texto: 'Converse com as sessões que rodam nos seus outros PCs, sem precisar do Claude Desktop.' },
      { alvo: '#temaBtn', titulo: 'Do seu jeito', texto: '10 temas (Dracula, Nord, Tokyo Night…) e o idioma ficam aqui. Bom trabalho! 🐝' },
    ],
    en: [
      { alvo: '#novaBtn', titulo: 'Start a session', texto: 'Each session is a real Claude Code. <kbd>Ctrl+T</kbd> opens a new one; right-click for Codex and Claude Desktop.' },
      { alvo: '.layouts', titulo: 'Up to 4 side by side', texto: 'Split the screen into 1, 2, 3 or 4 panes (<kbd>Ctrl+1</kbd> to <kbd>Ctrl+4</kbd>) and keep several agents working at once.' },
      { alvo: '#abertas', titulo: 'Live status', texto: '<span class="ob-am">Yellow</span> working, <span class="ob-vd">green</span> done, <span class="ob-lj">orange</span> waiting on you. Hive only pings you when it matters.' },
      { alvo: '#projetosTitulo', titulo: 'Projects and history', texto: 'Group sessions by project and find any past conversation in <b>Recent</b>.' },
      { alvo: '#nuvemBtn', titulo: 'Remote Control', texto: 'Chat with the sessions running on your other PCs, no Claude Desktop needed.' },
      { alvo: '#temaBtn', titulo: 'Make it yours', texto: '10 themes (Dracula, Nord, Tokyo Night…) and the language live here. Happy hacking! 🐝' },
    ],
  };

  window.hiveTutorial = (lang) => new Promise((ok) => {
    const en = lang === 'en';
    const passos = PASSOS[en ? 'en' : 'pt'].filter((p) => document.querySelector(p.alvo));
    if (!passos.length) { ok(); return; }
    const camada = document.createElement('div');
    camada.className = 'ob-tut';
    camada.setAttribute('translate', 'no');
    camada.innerHTML = '<div class="ob-foco"></div><div class="ob-card"></div>';
    document.body.appendChild(camada);
    const foco = camada.querySelector('.ob-foco');
    const card = camada.querySelector('.ob-card');
    let i = 0;

    const desenhar = () => {
      const p = passos[i];
      const alvo = document.querySelector(p.alvo);
      const r = alvo.getBoundingClientRect();
      const m = 6;
      Object.assign(foco.style, { left: `${r.left - m}px`, top: `${r.top - m}px`, width: `${r.width + 2 * m}px`, height: `${r.height + 2 * m}px` });
      const ultimo = i === passos.length - 1;
      card.innerHTML = `
        <div class="ob-passo">${i + 1} / ${passos.length}</div>
        <div class="ob-titulo">${p.titulo}</div>
        <div class="ob-texto">${p.texto}</div>
        <div class="ob-botoes">
          ${ultimo ? '' : `<button class="ob-pular">${en ? 'Skip' : 'Pular'}</button>`}
          ${i ? `<button class="ob-voltar">${en ? 'Back' : 'Voltar'}</button>` : ''}
          <button class="ob-prox">${ultimo ? (en ? "Let's go" : 'Começar') : (en ? 'Next' : 'Próximo')}</button>
        </div>`;
      // card ao lado do destaque, sem sair da janela
      const cw = 300, ch = card.offsetHeight || 170, gap = 14;
      let x = r.right + gap, y = r.top;
      if (x + cw > innerWidth - 10) { x = Math.max(10, Math.min(r.left, innerWidth - cw - 10)); y = r.bottom + gap; }
      if (y + ch > innerHeight - 10) y = Math.max(10, r.top - ch - gap);
      Object.assign(card.style, { left: `${x}px`, top: `${y}px` });
      card.querySelector('.ob-prox').onclick = () => (ultimo ? fim() : (i++, desenhar()));
      card.querySelector('.ob-voltar')?.addEventListener('click', () => { i--; desenhar(); });
      card.querySelector('.ob-pular')?.addEventListener('click', fim);
      card.querySelector('.ob-prox').focus();
    };
    const tecla = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fim(); }
      if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); card.querySelector('.ob-prox').click(); }
      if (e.key === 'ArrowLeft' && i) { e.preventDefault(); e.stopPropagation(); i--; desenhar(); }
    };
    const aoMudar = () => desenhar();
    function fim() {
      document.removeEventListener('keydown', tecla, true);
      removeEventListener('resize', aoMudar);
      camada.classList.add('saindo');
      setTimeout(() => { camada.remove(); ok(); }, 220);
    }
    document.addEventListener('keydown', tecla, true);
    addEventListener('resize', aoMudar);
    requestAnimationFrame(() => { camada.classList.add('aberta'); desenhar(); });
  });
})();
