// letreiro "CLAUDE CODE" em blocos, mostrado em cima de cada conversa nova do Claude
// (fica fora do terminal: o ConPTY do Windows apagaria qualquer texto escrito por fora)
window.letreiro = (() => {
  const L = {
    C: [' ██████╗', '██╔════╝', '██║     ', '██║     ', '╚██████╗', ' ╚═════╝'],
    L: ['██╗     ', '██║     ', '██║     ', '██║     ', '███████╗', '╚══════╝'],
    A: [' █████╗ ', '██╔══██╗', '███████║', '██╔══██║', '██║  ██║', '╚═╝  ╚═╝'],
    U: ['██╗   ██╗', '██║   ██║', '██║   ██║', '██║   ██║', '╚██████╔╝', ' ╚═════╝ '],
    D: ['██████╗ ', '██╔══██╗', '██║  ██║', '██║  ██║', '██████╔╝', '╚═════╝ '],
    E: ['███████╗', '██╔════╝', '█████╗  ', '██╔══╝  ', '███████╗', '╚══════╝'],
    O: [' ██████╗ ', '██╔═══██╗', '██║   ██║', '██║   ██║', '╚██████╔╝', ' ╚═════╝ '],
  };

  function palavra(txt) {
    const linhas = [];
    for (let i = 0; i < 6; i++) {
      let l = '';
      for (const ch of txt) l += L[ch][i] + ' ';
      // bloco cheio na cor principal, contorno na cor de sombra
      linhas.push(l.replace(/█+/g, '<b>$&</b>').replace(/[╗║╝═╔╚]+/g, '<i>$&</i>'));
    }
    return linhas.join('\n');
  }

  return () => {
    const el = document.createElement('pre');
    el.className = 'letreiro';
    el.innerHTML = `${palavra('CLAUDE')}\n${palavra('CODE')}`;
    return el;
  };
})();
