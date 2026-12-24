(async () => {
  const cfg = await window.term.config();
  const $ = (id) => document.getElementById(id);

  document.title = cfg.nome;
  $('nome').textContent = cfg.nome;
  // tema visual (Hive, Dracula, Nord…): interface + terminal; a escolha fica salva neste PC
  let temaId = window.temaEscolhido(cfg);
  let tema = window.coresDoTema(temaId, cfg);
  window.aplicarCoresUi(tema.ui);

  const abertas = new Map(); // id -> { info, xterm, fit, painel, fim }
  let ativa = null;          // sessão com foco
  let historico = [];
  let ativasPc = [];         // registro do Claude: todas as sessões rodando no PC

  // ---------- painéis (tela dividida) ----------
  let layout = 1;
  let slots = [null];        // id da sessão em cada painel
  let slotFoco = 0;

  const NOME_AGENTE = { claude: 'Claude', codex: 'Codex', web: 'Claude Desktop', remoto: 'Remote Control' };
  const ehTerminal = (s) => s && !s.web && !s.pagina;
  const nomePasta = (p) => (p ? p.split(/[\\/]/).filter(Boolean).pop() : '');
  const tempo = (ms) => {
    const s = (Date.now() - ms) / 1000;
    if (s < 60) return 'agora';
    if (s < 3600) return `${Math.floor(s / 60)} min`;
    if (s < 86400) return `${Math.floor(s / 3600)} h`;
    return `${Math.floor(s / 86400)} d`;
  };
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function textoCompleto(xterm) {
    const buf = xterm.buffer.active;
    const linhas = [];
    for (let i = 0; i < buf.length; i++) linhas.push(buf.getLine(i)?.translateToString(true) ?? '');
    return linhas.join('\n').replace(/\n+$/, '');
  }

  // aviso rápido no canto
  const aviso = document.createElement('div');
  aviso.id = 'aviso';
  document.body.appendChild(aviso);
  let avisoTimer;
  function piscar(msg) {
    aviso.textContent = msg;
    aviso.classList.add('on');
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => aviso.classList.remove('on'), 1600);
  }

  let apelidos = {};

  // menu do botão direito
  function menuContexto(x, y, itens) {
    document.querySelectorAll('.menu-ctx').forEach((m) => m.remove());
    const menu = document.createElement('div');
    menu.className = 'menu-ctx';
    for (const it of itens) {
      if (it.sep) { const s = document.createElement('div'); s.className = 'sep'; menu.appendChild(s); continue; }
      if (it.rot && !it.acao) { const s = document.createElement('div'); s.className = 'rot'; s.textContent = it.rot; menu.appendChild(s); continue; }
      const b = document.createElement('button');
      b.textContent = it.rotulo;
      if (it.perigo) b.classList.add('perigo');
      if (it.marcado) b.classList.add('marcado');
      if (it.amostra) { const a = document.createElement('i'); a.className = 'amostra'; a.style.background = it.amostra; b.prepend(a); }
      if (it.aoPassar) { b.onmouseenter = it.aoPassar; }
      b.onclick = () => { menu.remove(); it.acao(); };
      menu.appendChild(b);
    }
    document.body.appendChild(menu);
    menu.style.left = `${Math.min(x, innerWidth - menu.offsetWidth - 6)}px`;
    menu.style.top = `${Math.min(y, innerHeight - menu.offsetHeight - 6)}px`;
    setTimeout(() => document.addEventListener('mousedown', function fora(e) {
      if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('mousedown', fora); }
    }), 0);
  }

  // caixinha pra digitar o novo nome
  function pedirNome(x, y, atual, aoSalvar) {
    document.querySelectorAll('.renomear').forEach((m) => m.remove());
    const box = document.createElement('div');
    box.className = 'renomear';
    box.innerHTML = '<input maxlength="80"><small>Enter salva · Esc cancela</small>';
    const inp = box.querySelector('input');
    inp.value = atual || '';
    document.body.appendChild(box);
    box.style.left = `${Math.min(x, innerWidth - box.offsetWidth - 6)}px`;
    box.style.top = `${Math.min(y, innerHeight - box.offsetHeight - 6)}px`;
    inp.focus(); inp.select();
    const fechar = () => box.remove();
    inp.onkeydown = (e) => {
      if (e.key === 'Enter') { aoSalvar(inp.value); fechar(); }
      if (e.key === 'Escape') fechar();
    };
    inp.onblur = fechar;
  }

  async function renomearSessao(sessionId, x, y, atual) {
    if (!sessionId) { piscar('Espere a sessão iniciar pra renomear'); return; }
    pedirNome(x, y, atual, async (nome) => {
      await window.term.renomear(sessionId, nome);
      apelidos = await window.term.apelidos();
      await carregarHistorico();
      desenharAbertas(); desenharSlots();
      piscar('Renomeada');
    });
  }

  async function apagarSessao(sessionId, titulo) {
    const r = await window.term.apagar(sessionId, titulo);
    if (r) {
      projetos = await window.term.projetos();
      await atualizarAtivas();
      await carregarHistorico();
      if (r === true) piscar('Movida pra Lixeira');
    }
  }

  // ---------- projetos ----------
  let projetos = [];          // [{ id, nome, sessoes: [sessionId], aberto }]
  const projetoDe = (sid) => projetos.find((p) => p.sessoes.includes(sid));
  async function salvarProjetos() {
    await window.term.salvarProjetos(projetos);
    desenharProjetos(); desenharRecentes();
  }

  // dados de uma conversa pra mostrar (rodando agora ou do histórico)
  function infoConversa(sid) {
    const a = ativasPc.find((x) => x.sessionId === sid);
    const h = historico.find((x) => x.id === sid);
    if (a) {
      const tit = (a.nexusId && tituloDe(a.nexusId)) || apelidos[sid] || a.nome || h?.titulo || nomePasta(a.pasta);
      return { sid, titulo: tit, pasta: a.pasta, rodando: a, hist: h };
    }
    if (h) return { sid, titulo: h.titulo, pasta: h.pasta, rodando: null, hist: h };
    return null;
  }

  // itens "Mover pra projeto" / "Apagar" que entram em todo menu de sessão
  function itensSessao(sid, x, y, titulo) {
    if (!sid) return [];
    return [
      { rotulo: projetoDe(sid) ? 'Mover pra outro projeto…' : 'Mover pra projeto…', acao: () => menuMover(sid, x, y) },
      { sep: true },
      { rotulo: 'Apagar', perigo: true, acao: () => apagarSessao(sid, titulo) },
    ];
  }

  function menuMover(sid, x, y) {
    const atual = projetoDe(sid);
    menuContexto(x, y, [
      { rot: 'MOVER PARA' },
      ...projetos.map((p) => ({
        rotulo: `${p === atual ? '✓ ' : '▦ '}${p.nome}`,
        acao: async () => {
          for (const o of projetos) o.sessoes = o.sessoes.filter((s) => s !== sid);
          p.sessoes.push(sid); p.aberto = true;
          await salvarProjetos(); piscar(`Movida pra ${p.nome}`);
        },
      })),
      { rotulo: '＋ Novo projeto…', acao: () => abrirJanelaProjeto(null, [sid]) },
      ...(atual ? [{ sep: true }, {
        rotulo: `Tirar de ${atual.nome}`,
        acao: async () => { atual.sessoes = atual.sessoes.filter((s) => s !== sid); await salvarProjetos(); piscar('Tirada do projeto'); },
      }] : []),
    ]);
  }

  function abrirConversaDe(info) {
    const a = info.rodando;
    if (a?.nexusId) return mostrar(a.nexusId);
    if (a) return abrirConversa({ resumeId: info.sid, cwd: a.pasta, titulo: info.titulo });
    abrirConversa({ resumeId: info.sid, cwd: info.pasta, titulo: info.titulo });
  }

  let arrastandoProj = null;
  async function moverProjeto(p, passo) {
    const i = projetos.indexOf(p), j = i + passo;
    if (i < 0 || j < 0 || j >= projetos.length) return;
    [projetos[i], projetos[j]] = [projetos[j], projetos[i]];
    await salvarProjetos();
  }

  function desenharProjetos() {
    const el = $('projetos');
    el.innerHTML = '';
    if (!projetos.length) el.innerHTML = '<div class="vazio">Nenhum projeto. Clique no ＋ pra criar.</div>';
    for (const p of projetos) {
      const conversas = p.sessoes.map(infoConversa).filter(Boolean);
      const vivas = conversas.filter((c) => c.rodando).length;
      const cab = document.createElement('div');
      cab.className = 'projeto' + (p.aberto ? ' aberto' : '');
      const total = conversas.length + (p.desktop ? 1 : 0);
      cab.innerHTML = `<span class="pj-icone" title="Clique pra trocar o ícone"></span>
        <div class="pj-txt">
          <div class="pj-nome"></div>
          <div class="pj-qtd">${total} sess${total === 1 ? 'ão' : 'ões'}${vivas ? ` · <span class="on">${vivas} rodando</span>` : ''}</div>
        </div>
        <span class="pj-seta">${p.aberto ? '▾' : '▸'}</span>`;
      cab.querySelector('.pj-nome').textContent = p.nome;
      const ic = cab.querySelector('.pj-icone');
      if (p.icone) { const img = document.createElement('img'); img.src = p.icone; ic.appendChild(img); }
      else ic.textContent = (p.nome.trim()[0] || '?').toUpperCase();
      ic.onclick = (e) => { e.stopPropagation(); trocarIcone(p); };
      cab.title = `${p.nome}\nBotão direito: renomear, escolher sessões, apagar`;
      cab.onclick = () => { p.aberto = !p.aberto; salvarProjetos(); };
      // arrastar pra mudar a ordem dos projetos
      cab.draggable = true;
      cab.ondragstart = (e) => { arrastandoProj = p; e.dataTransfer.effectAllowed = 'move'; cab.classList.add('arrastando'); };
      cab.ondragend = () => { arrastandoProj = null; document.querySelectorAll('.projeto').forEach((x) => x.classList.remove('arrastando', 'soltar-cima', 'soltar-baixo')); };
      cab.ondragover = (e) => {
        if (!arrastandoProj || arrastandoProj === p) return;
        e.preventDefault();
        const r = cab.getBoundingClientRect();
        const cima = e.clientY < r.top + r.height / 2;
        cab.classList.toggle('soltar-cima', cima);
        cab.classList.toggle('soltar-baixo', !cima);
      };
      cab.ondragleave = () => cab.classList.remove('soltar-cima', 'soltar-baixo');
      cab.ondrop = async (e) => {
        e.preventDefault();
        const de = arrastandoProj;
        if (!de || de === p) return;
        const r = cab.getBoundingClientRect();
        const cima = e.clientY < r.top + r.height / 2;
        projetos = projetos.filter((o) => o !== de);
        projetos.splice(projetos.indexOf(p) + (cima ? 0 : 1), 0, de);
        arrastandoProj = null;
        await salvarProjetos();
      };
      cab.oncontextmenu = (e) => {
        e.preventDefault();
        menuContexto(e.clientX, e.clientY, [
          { rotulo: 'Editar (nome e sessões)…', acao: () => abrirJanelaProjeto(p) },
          { rotulo: 'Nova sessão dentro do projeto', acao: () => novaNoProjeto(p) },
          ...(projetos.indexOf(p) > 0 ? [{ rotulo: '↑ Mover pra cima', acao: () => moverProjeto(p, -1) }] : []),
          ...(projetos.indexOf(p) < projetos.length - 1 ? [{ rotulo: '↓ Mover pra baixo', acao: () => moverProjeto(p, 1) }] : []),
          { rotulo: p.icone ? 'Trocar ícone…' : 'Escolher ícone…', acao: () => trocarIcone(p) },
          ...(p.icone ? [{ rotulo: 'Remover ícone', acao: async () => { delete p.icone; await salvarProjetos(); } }] : []),
          p.desktop
            ? { rotulo: 'Abrir Claude Desktop', acao: abrirDesktop }
            : { rotulo: 'Adicionar Claude Desktop', acao: async () => { p.desktop = true; p.aberto = true; await salvarProjetos(); } },
          { sep: true },
          { rotulo: 'Apagar projeto', perigo: true, acao: () => apagarProjeto(p) },
        ]);
      };
      el.appendChild(cab);
      if (!p.aberto) continue;

      const lista = document.createElement('div');
      lista.className = 'pj-lista';
      if (p.desktop) {
        const web = [...abertas.values()].find((s) => s.web);
        lista.appendChild(cartao({
          titulo: '✳ Claude Desktop',
          pasta: 'app do Claude',
          ...(web ? statusDesktop() : { status: 'ativa' }),
          origem: web ? 'aberto aqui' : 'sessões do notebook',
          ativo: web && web.info.id === ativa,
          onClick: abrirDesktop,
          onMenu: (x, y) => menuContexto(x, y, [
            { rotulo: 'Abrir', acao: abrirDesktop },
            { rotulo: 'Tirar do projeto', acao: async () => { p.desktop = false; await salvarProjetos(); } },
          ]),
        }));
      }
      for (const c of conversas) {
        const a = c.rodando;
        const card = cartao({
          titulo: c.titulo,
          pasta: c.pasta,
          status: a ? a.status : 'idle',
          origem: a ? (ORIGEM[a.origem] || a.origem) : `${tempo(c.hist?.quando || Date.now())} · ${nomePasta(c.pasta)}`,
          rc: a?.remoteControl,
          concluiu: !!(a && (concluidas.has(c.sid) || finalizou.get(c.sid))),
          ativo: a?.nexusId && a.nexusId === ativa,
          onClick: () => abrirConversaDe(c),
          onMenu: (x, y) => menuContexto(x, y, [
            { rotulo: 'Abrir', acao: () => abrirConversaDe(c) },
            ...(!a ? [{ rotulo: 'Retomar com Remote Control', acao: () => abrirConversa({ resumeId: c.sid, cwd: c.pasta, titulo: c.titulo, remoteControl: true }) }] : []),
            { rotulo: 'Renomear', acao: () => renomearSessao(c.sid, x, y, c.titulo) },
            ...itensSessao(c.sid, x, y, c.titulo),
          ]),
        });
        if (!a) { card.classList.add('offline'); card.querySelector('.card-meta').textContent = `${tempo(c.hist?.quando || Date.now())} · ${nomePasta(c.pasta)}`; }
        lista.appendChild(card);
      }
      if (!conversas.length && !p.desktop) {
        lista.innerHTML = '<div class="vazio">Vazio. Botão direito no projeto → Editar, ou botão direito numa sessão → Mover pra projeto.</div>';
      }
      el.appendChild(lista);
    }
  }

  // ícone do projeto: escolhe uma imagem e guarda reduzida (quadrado 96px, recortado no centro)
  async function trocarIcone(p) {
    const url = await window.term.escolherImagem();
    if (!url) return;
    const img = new Image();
    img.onload = async () => {
      const L = 96, c = document.createElement('canvas');
      c.width = c.height = L;
      const lado = Math.min(img.naturalWidth || L, img.naturalHeight || L);
      const sx = ((img.naturalWidth || L) - lado) / 2, sy = ((img.naturalHeight || L) - lado) / 2;
      c.getContext('2d').drawImage(img, sx, sy, lado, lado, 0, 0, L, L);
      p.icone = c.toDataURL('image/png');
      await salvarProjetos();
      piscar('Ícone do projeto atualizado');
    };
    img.onerror = () => piscar('Não consegui abrir essa imagem');
    img.src = url;
  }

  // nova sessão que já nasce dentro do projeto (entra quando o Claude registrar a conversa)
  async function novaNoProjeto(p) {
    const s = await novaSessao();
    const id = s.info.id;
    const t = setInterval(async () => {
      if (!abertas.has(id)) return clearInterval(t);
      const r = ativasPc.find((a) => a.nexusId === id);
      if (!r?.sessionId) return;
      clearInterval(t);
      for (const o of projetos) o.sessoes = o.sessoes.filter((x) => x !== r.sessionId);
      p.sessoes.push(r.sessionId); p.aberto = true;
      await salvarProjetos();
    }, 1500);
  }

  async function apagarProjeto(p) {
    const ok = await window.term.confirmar(`Apagar o projeto "${p.nome}"?`, 'Só o projeto some. As sessões que estavam nele continuam salvas e voltam pra lista de Recentes.', 'Apagar projeto');
    if (!ok) return;
    projetos = projetos.filter((o) => o !== p);
    await salvarProjetos(); desenharMaquina();
    piscar('Projeto apagado');
  }

  // janela pra criar/editar projeto: nome + quais sessões ficam dentro
  function abrirJanelaProjeto(proj, marcadasIniciais = []) {
    document.querySelectorAll('.fundo-modal').forEach((m) => m.remove());
    const marcadas = new Set(proj ? proj.sessoes : marcadasIniciais);
    let comDesktop = !!proj?.desktop; // Claude Desktop (claude.ai/code) dentro do projeto

    // candidatas: tudo que está rodando + histórico (sem repetir)
    const vistos = new Set();
    const candidatas = [];
    for (const sid of [...ativasPc.map((a) => a.sessionId), ...historico.map((h) => h.id), ...marcadas]) {
      if (!sid || vistos.has(sid)) continue;
      vistos.add(sid);
      const c = infoConversa(sid);
      if (c) candidatas.push(c);
    }

    const fundo = document.createElement('div');
    fundo.className = 'fundo-modal';
    fundo.innerHTML = `
      <div class="modal">
        <div class="modal-topo">
          <label>NOME DO PROJETO</label>
          <input type="text" class="m-nome" maxlength="60" placeholder="ex.: Azyon Tech">
          <label style="margin-top:4px">SESSÕES DENTRO DELE</label>
          <input type="text" class="m-busca" placeholder="Buscar sessão…">
        </div>
        <div class="modal-lista"></div>
        <div class="modal-rodape">
          <small class="m-qtd"></small>
          <button class="m-cancelar">Cancelar</button>
          <button class="ok m-salvar">${proj ? 'Salvar' : 'Criar projeto'}</button>
        </div>
      </div>`;
    document.body.appendChild(fundo);
    const q = (s) => fundo.querySelector(s);
    const nomeInp = q('.m-nome');
    nomeInp.value = proj?.nome || '';
    const contar = () => { q('.m-qtd').textContent = `${marcadas.size} sessão${marcadas.size === 1 ? '' : 'ões'} selecionada${marcadas.size === 1 ? '' : 's'}`; };

    function desenharOpcoes() {
      const termo = q('.m-busca').value.trim().toLowerCase();
      const el = q('.modal-lista');
      el.innerHTML = '';
      // primeira opção, fixa: o Claude Desktop (claude.ai/code), com as sessões do notebook
      if (!termo || 'claude desktop claude.ai'.includes(termo)) {
        const d = document.createElement('label');
        d.className = 'op op-desktop';
        d.innerHTML = `
          <input type="checkbox">
          <div class="txt">
            <div class="titulo"><span style="color:var(--destaque)">✳</span> Claude Desktop</div>
            <div class="meta">o app de verdade, encaixado aqui · ferramentas, arquivos, Chrome</div>
          </div>`;
        const cbd = d.querySelector('input');
        cbd.checked = comDesktop;
        cbd.onchange = () => { comDesktop = cbd.checked; };
        el.appendChild(d);
      }
      for (const c of candidatas) {
        if (termo && !c.titulo.toLowerCase().includes(termo) && !(c.pasta || '').toLowerCase().includes(termo)) continue;
        const outro = projetoDe(c.sid);
        const linha = document.createElement('label');
        linha.className = 'op';
        linha.innerHTML = `
          <input type="checkbox">
          <div class="txt">
            <div class="titulo"></div>
            <div class="meta"></div>
          </div>`;
        linha.querySelector('.titulo').textContent = c.titulo;
        const meta = [c.rodando ? `● ${ORIGEM[c.rodando.origem] || c.rodando.origem}` : tempo(c.hist?.quando || Date.now()), nomePasta(c.pasta)];
        linha.querySelector('.meta').innerHTML = meta.map(esc).join(' · ')
          + (outro && outro !== proj ? ` · <span class="em-outro">em ${esc(outro.nome)}</span>` : '');
        const cb = linha.querySelector('input');
        cb.checked = marcadas.has(c.sid);
        cb.onchange = () => { if (cb.checked) marcadas.add(c.sid); else marcadas.delete(c.sid); contar(); };
        el.appendChild(linha);
      }
      if (!el.children.length) el.innerHTML = '<div class="vazio">Nenhuma sessão encontrada.</div>';
    }

    const fechar = () => fundo.remove();
    async function salvar() {
      const nome = nomeInp.value.trim();
      if (!nome) { nomeInp.focus(); piscar('Dê um nome pro projeto'); return; }
      const p = proj || { id: `p${Date.now()}`, nome, sessoes: [], aberto: true };
      p.nome = nome;
      // uma sessão fica em um projeto só: sai dos outros
      for (const o of projetos) if (o !== p) o.sessoes = o.sessoes.filter((s) => !marcadas.has(s));
      p.sessoes = [...marcadas];
      p.desktop = comDesktop;
      p.aberto = true;
      if (!proj) projetos.unshift(p);
      fechar();
      await salvarProjetos();
      piscar(proj ? 'Projeto salvo' : 'Projeto criado');
    }

    q('.m-busca').oninput = desenharOpcoes;
    q('.m-cancelar').onclick = fechar;
    q('.m-salvar').onclick = salvar;
    fundo.onmousedown = (e) => { if (e.target === fundo) fechar(); };
    fundo.onkeydown = (e) => {
      if (e.key === 'Escape') fechar();
      if (e.key === 'Enter' && e.target === nomeInp) salvar();
    };
    desenharOpcoes(); contar();
    nomeInp.focus(); nomeInp.select();
  }

  // sessão aberta no Hive: fecha e depois apaga a conversa
  function apagarAberta(id) {
    const r = ativasPc.find((a) => a.nexusId === id);
    const titulo = tituloDe(id);
    fecharSessao(id);
    apagarSessao(r?.sessionId, titulo);
  }

  // se a conversa já está aberta aqui, só mostra ela (em vez de abrir outra cópia)
  function jaAberta(sessionId) {
    if (!sessionId) return null;
    for (const [id, s] of abertas) {
      if (!s.info.viva) continue;
      if (s.info.resumeId === sessionId) return id;
      if (ativasPc.some((a) => a.nexusId === id && a.sessionId === sessionId)) return id;
    }
    return null;
  }
  function abrirConversa(opts) {
    const id = jaAberta(opts.resumeId);
    if (id) { mostrar(id); return; }
    if (opts.fork) piscar('Abrindo com o histórico…');
    novaSessao(opts);
  }

  const NOME_ANTIGO = 'Claude Code em NEXUS CLI'; // nome fixo de antes: não é título de verdade
  function tituloDe(id) {
    const s = abertas.get(id);
    if (!s) return '';
    const r = ativasPc.find((a) => a.nexusId === id);
    const sid = r?.sessionId || (s.info.fork ? null : s.info.resumeId);
    if (sid && apelidos[sid]) return apelidos[sid];
    const padrao = /^(Sessão|Codex) \d+$/.test(s.info.titulo) || s.info.titulo === 'Sessão retomada' || s.info.titulo === NOME_ANTIGO;
    if (!padrao) return s.info.titulo;
    // nome dado pelo /rename > título do Claude ou gerado pelo Hive > "Nova sessão" (ainda sem conversa)
    return r?.nome || r?.titulo || (s.info.agente === 'codex' ? s.info.titulo : 'Nova sessão');
  }

  // monta a grade de painéis
  function desenharSlots() {
    const area = $('area');
    area.dataset.layout = layout;
    // guarda todos os terminais antes de redesenhar (o painel web não sai do lugar, senão recarrega)
    for (const s of abertas.values()) if (ehTerminal(s)) $('guardados').appendChild(s.painel);
    area.querySelectorAll('.slot').forEach((el) => el.remove());

    slots.forEach((id, i) => {
      const slot = document.createElement('div');
      slot.className = 'slot' + (i === slotFoco && layout > 1 ? ' foco' : '');
      const s = id && abertas.get(id);

      const topo = document.createElement('div');
      topo.className = 'slot-topo';
      if (s) {
        const outros = slots.filter((o) => o && o !== id && ehTerminal(abertas.get(o)));
        topo.innerHTML = `
          <span class="ag ag-${s.info.agente}">${NOME_AGENTE[s.info.agente] || s.info.agente}</span>
          <span class="slot-titulo">${esc(tituloDe(id))}</span>
          ${s.web ? '<button class="mini recarregar" title="Soltar: o Claude Desktop volta a ser uma janela separada">⇱ Soltar</button>' : ''}
          ${s.pagina ? '<button class="mini atualizar-pag" title="Recarregar a lista de sessões">⟳ Atualizar</button>' : ''}
          ${ehTerminal(s) && outros.length ? '<button class="mini enviar" title="Enviar o texto selecionado para outro painel">Enviar ▸</button>' : ''}
          <button class="mini fechar-slot" title="Fechar">✕</button>`;
        const corpo = document.createElement('div');
        corpo.className = 'slot-corpo';
        if (s.web) corpo.dataset.web = id;
        else if (s.pagina) corpo.dataset.pagina = id; // a página fica por cima, no lugar (mover recarregaria)
        else corpo.appendChild(s.painel);
        const atu = topo.querySelector('.atualizar-pag');
        if (atu) atu.onclick = (e) => { e.stopPropagation(); try { s.wv.reload(); } catch {} };
        const rec = topo.querySelector('.recarregar');
        if (rec) rec.onclick = (e) => { e.stopPropagation(); fecharSessao(id); };
        slot.appendChild(topo);
        slot.appendChild(corpo);
        topo.querySelector('.fechar-slot').onclick = (e) => { e.stopPropagation(); fecharSessao(id); };
        const env = topo.querySelector('.enviar');
        if (env) env.onclick = (e) => { e.stopPropagation(); menuEnviar(id, env); };
      } else {
        topo.innerHTML = '<span class="slot-titulo vazio-t">Painel vazio</span>';
        const vazio = document.createElement('div');
        vazio.className = 'slot-vazio';
        vazio.innerHTML = `
          <button data-ag="claude"><b>＋ Claude</b></button>
          <button data-ag="codex"><b>＋ Codex</b></button>
          <button data-ag="web"><b>＋ Claude Desktop</b></button>
          <button data-ag="remoto"><b>＋ Remote Control de outro PC</b></button>
          <small>ou clique numa sessão da lista</small>`;
        vazio.querySelectorAll('button').forEach((b) => (b.onclick = (e) => {
          e.stopPropagation(); slotFoco = i;
          if (b.dataset.ag === 'web') novoDesktop();
          else if (b.dataset.ag === 'remoto') novoRemoto();
          else novaSessao({ agente: b.dataset.ag });
        }));
        slot.appendChild(topo);
        slot.appendChild(vazio);
      }
      slot.addEventListener('mousedown', () => {
        if (slotFoco !== i) { slotFoco = i; if (id) ativa = id; marcarFoco(); }
      });
      area.appendChild(slot);
    });

    $('boasvindas').style.display = 'none';
    document.querySelectorAll('.lay').forEach((b) => b.classList.toggle('on', +b.dataset.n === layout));
    requestAnimationFrame(() => { ajustarTodos(); posicionarWeb(); });
    desenharAbertas(); atualizarTopo();
  }

  // põe a janela do Claude Desktop em cima do painel onde ela está (ou esconde, se não está na tela
  // ou se tem uma janela/menu do Hive aberto por cima, que ficaria escondido atrás do app)
  let ultimaPos = '';
  function posicionarWeb() {
    posicionarPaginas();
    for (const s of abertas.values()) {
      if (!s.web || !s.pronto) continue;
      const corpo = document.querySelector(`#area .slot-corpo[data-web="${s.info.id}"]`);
      const cobre = document.querySelector('.fundo-modal, .menu-enviar, .renomear');
      const menu = document.querySelector('.menu-ctx');
      let r = corpo?.getBoundingClientRect();
      if (r && menu) {
        const m = menu.getBoundingClientRect();
        if (m.right > r.left && m.left < r.right && m.bottom > r.top && m.top < r.bottom) r = null;
      }
      if (!corpo || cobre || !r || r.width < 20 || r.height < 20) {
        if (ultimaPos !== 'oculto') { window.term.desktop.esconder(); ultimaPos = 'oculto'; }
        continue;
      }
      const pos = `${r.left},${r.top},${r.width},${r.height}`;
      if (pos === ultimaPos) continue;
      ultimaPos = pos;
      window.term.desktop.posicionar({ x: r.left, y: r.top, w: r.width, h: r.height });
    }
  }

  function marcarFoco() {
    document.querySelectorAll('#area .slot').forEach((el, i) => el.classList.toggle('foco', i === slotFoco && layout > 1));
    const s = abertas.get(ativa);
    if (ehTerminal(s)) s.xterm.focus();
    desenharAbertas(); atualizarTopo();
  }

  function ajustarTodos() {
    for (const id of slots) {
      const s = id && abertas.get(id);
      if (!ehTerminal(s)) continue;
      try { s.fit.fit(); window.term.resize(id, s.xterm.cols, s.xterm.rows); } catch {}
    }
  }

  function mudarLayout(n) {
    if (workspacePronto && layout !== n) piscar(n === 1 ? '1 painel' : `${n} painéis`);
    layout = n;
    const visiveis = slots.filter(Boolean);
    // completa com outras sessões abertas do Hive que estejam fora da tela
    for (const id of abertas.keys()) if (visiveis.length < n && !visiveis.includes(id)) visiveis.push(id);
    slots = Array.from({ length: n }, (_, i) => visiveis[i] || null);
    if (slotFoco >= n) slotFoco = n - 1;
    desenharSlots();
  }

  // coloca a sessão num painel (o com foco, ou um vazio)
  function mostrar(id) {
    // olhou a sessão: tira a marca de "terminou"
    const reg = ativasPc.find((a) => a.nexusId === id);
    if (reg && concluidas.delete(reg.sessionId)) setTimeout(desenharAbertas, 0);
    const ja = slots.indexOf(id);
    if (ja >= 0) { slotFoco = ja; ativa = id; marcarFoco(); return; }
    // abre sempre no painel selecionado (o da moldura laranja); o que estava nele continua aberto em ABERTAS
    const alvo = Number.isInteger(painelAlvo) && painelAlvo < layout ? painelAlvo : slotFoco;
    painelAlvo = null;
    slots[alvo] = id;
    slotFoco = alvo;
    ativa = id;
    desenharSlots();
    requestAnimationFrame(() => abertas.get(id)?.xterm?.focus());
  }

  // ---------- Ctrl+A: seleciona a conversa inteira do terminal ----------
  function selecionarTudo(s) {
    if (!ehTerminal(s)) return;
    s.tudo = true;
    s.xterm.selectAll();
    s.painel.classList.add('tudo-sel');
    piscar('Tudo selecionado · Ctrl+C copia');
  }
  function largarTudo(s) {
    if (!s.tudo) return;
    s.tudo = false;
    s.painel.classList.remove('tudo-sel');
  }

  // ---------- Claude Desktop (o app de verdade, encaixado num painel) ----------
  // A janela do app é colocada dentro da do Hive pelo Windows; aqui só dizemos onde ela fica.
  // (o campo "web: true" reaproveita a lógica de painel que não é terminal)
  let desktopSeq = 0;
  async function novoDesktop() {
    const ja = [...abertas.values()].find((s) => s.web);
    if (ja) { mostrar(ja.info.id); return; }
    const id = `desktop${++desktopSeq}`;
    const painel = document.createElement('div'); // só um marcador; quem aparece é a janela do app
    const info = { id, agente: 'web', titulo: 'Claude Desktop', pasta: 'app do Claude', viva: true };
    abertas.set(id, { info, painel, web: true, pronto: false });
    mostrar(id);
    piscar('Abrindo o Claude Desktop…');
    const r = await window.term.desktop.encaixar();
    const s = abertas.get(id);
    if (!s) { window.term.desktop.soltar(); return; } // fechou o painel enquanto abria
    if (!r?.ok) { piscar(r?.erro || 'Não consegui encaixar o Claude Desktop'); fecharSessao(id); return; }
    s.pronto = true;
    posicionarWeb();
  }
  const abrirDesktop = () => novoDesktop();
  window.term.desktop.onSumiu(() => {
    // o app foi fechado por dentro: tira o painel
    const s = [...abertas.values()].find((x) => x.web);
    if (s) { s.pronto = false; fecharSessao(s.info.id); piscar('Claude Desktop foi fechado'); }
  });
  // menus e janelas do Hive ficariam por baixo do app: confere de tempos em tempos
  setInterval(() => posicionarWeb(), 400);

  // ---------- Remote Control de outro PC (claude.ai/code num painel, sem o Claude Desktop) ----------
  // As sessões de Remote Control continuam rodando no PC onde nasceram; aqui você só conversa com elas.
  // O login fica guardado no Hive (partição própria), a página não tem acesso ao Node.
  let remotoSeq = 0;
  const versaoChrome = (navigator.userAgent.match(/Chrome\/([\d.]+)/) || [])[1] || '130.0.0.0';
  // navegador "normal": com Electron no user agent o login do Google recusa
  const UA_NAVEGADOR = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${versaoChrome} Safari/537.36`;
  function novoRemoto() {
    const ja = [...abertas.values()].find((s) => s.pagina);
    if (ja) { mostrar(ja.info.id); return; }
    const id = `remoto${++remotoSeq}`;
    const painel = document.createElement('div');
    painel.className = 'painel-web';
    const wv = document.createElement('webview');
    wv.setAttribute('partition', 'persist:claudeai');
    wv.setAttribute('useragent', UA_NAVEGADOR);
    wv.setAttribute('allowpopups', '');
    wv.setAttribute('src', 'https://claude.ai/code');
    painel.appendChild(wv);
    document.body.appendChild(painel);
    const info = { id, agente: 'remoto', titulo: 'Remote Control', pasta: 'claude.ai/code', viva: true };
    abertas.set(id, { info, painel, pagina: true, wv });
    mostrar(id);
  }
  // a página fica numa camada fixa, desenhada em cima do painel onde ela está
  function posicionarPaginas() {
    const cobre = document.querySelector('.fundo-modal, .menu-enviar, .renomear');
    for (const s of abertas.values()) {
      if (!s.pagina) continue;
      const corpo = document.querySelector(`#area .slot-corpo[data-pagina="${s.info.id}"]`);
      const r = corpo?.getBoundingClientRect();
      if (!corpo || cobre || !r || r.width < 20 || r.height < 20) { s.painel.style.display = 'none'; continue; }
      Object.assign(s.painel.style, { display: 'block', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    }
  }
  window.addEventListener('resize', () => requestAnimationFrame(posicionarPaginas));

  // ---------- ponte entre painéis ----------
  function menuEnviar(deId, botao) {
    document.querySelectorAll('.menu-enviar').forEach((m) => m.remove());
    const origem = abertas.get(deId);
    const texto = origem.tudo ? textoCompleto(origem.xterm) : origem.xterm.getSelection();
    if (!texto.trim()) { piscar('Selecione o texto no painel primeiro'); return; }

    const menu = document.createElement('div');
    menu.className = 'menu-enviar';
    for (const id of slots.filter((o) => o && o !== deId && ehTerminal(abertas.get(o)))) {
      const s = abertas.get(id);
      const b = document.createElement('button');
      b.innerHTML = `<span class="ag ag-${s.info.agente}">${NOME_AGENTE[s.info.agente]}</span> ${esc(tituloDe(id))}`;
      b.onclick = () => { menu.remove(); enviarPara(deId, id, texto); };
      menu.appendChild(b);
    }
    const r = botao.getBoundingClientRect();
    menu.style.top = `${r.bottom + 4}px`;
    menu.style.left = `${Math.max(8, r.right - 260)}px`;
    document.body.appendChild(menu);
    setTimeout(() => document.addEventListener('mousedown', function fora(e) {
      if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('mousedown', fora); }
    }), 0);
  }

  function enviarPara(deId, paraId, texto) {
    const de = abertas.get(deId);
    const para = abertas.get(paraId);
    if (!para || !para.info.viva) return;
    const msg = window.t(`Mensagem do ${NOME_AGENTE[de.info.agente]} (outro agente rodando ao lado, no painel "${tituloDe(deId)}"):\n\n${texto.trim()}`);
    para.xterm.paste(msg);
    setTimeout(() => window.term.input(paraId, '\r'), 150);
    largarTudo(de);
    de.xterm.clearSelection();
    piscar(`Enviado para o ${NOME_AGENTE[para.info.agente]}`);
  }

  // ---------- criar / fechar sessão ----------
  let painelAlvo = null; // painel escolhido na hora do clique (a sessão demora um pouco pra abrir)
  async function novaSessao(opts = {}) {
    const meuPainel = slotFoco;
    const painel = document.createElement('div');
    painel.className = 'painel';
    const host = document.createElement('div');
    host.className = 'host';
    const fim = document.createElement('div');
    fim.className = 'fim';
    fim.innerHTML = '<div>Sessão encerrada.</div><button>Fechar</button>';
    painel.appendChild(host);
    painel.appendChild(fim);
    // microfone da própria sessão, no canto de baixo, perto do campo de digitação
    const mic = document.createElement('button');
    mic.className = 'mic-pane';
    mic.title = 'Falar (ditado por voz do Windows). Fale e depois aperte Enter pra enviar.';
    mic.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
    painel.appendChild(mic);
    $('guardados').appendChild(painel);

    const xterm = new Terminal({
      fontFamily: cfg.fonte, fontSize: cfg.tamanhoFonte, lineHeight: 1.15,
      cursorBlink: true, cursorStyle: 'bar', allowProposedApi: true, scrollback: 10000, theme: tema.terminal,
      // avisa o xterm que do outro lado está o ConPTY do Windows: sem isso ele se perde quando o
      // Claude limpa e redesenha a tela (ex.: ao fechar o /usage com ESC)
      ...(cfg._buildWindows ? { windowsPty: { backend: 'conpty', buildNumber: cfg._buildWindows } } : {}),
    });
    const fit = new FitAddon.FitAddon();
    xterm.loadAddon(fit);
    xterm.loadAddon(new WebLinksAddon.WebLinksAddon());
    xterm.open(host);

    // conversa nova do Claude: letreiro em cima, some quando você manda a primeira mensagem
    const conversaNova = (opts.agente || 'claude') === 'claude' && !opts.resumeId && !opts.teleport;
    let letreiro = null;
    if (conversaNova) {
      letreiro = window.letreiro();
      painel.insertBefore(letreiro, host);
    }

    const info = await window.term.abrir({ ...opts, cols: 100, rows: 30 });
    const s = { info, xterm, fit, painel, fim, tudo: false };
    mic.onclick = async (e) => {
      e.stopPropagation();
      if (!info.viva) return;
      xterm.focus(); // o ditado digita onde está o foco
      mic.classList.add('on');
      setTimeout(() => mic.classList.remove('on'), 4000);
      await window.term.ditado();
      piscar('Pode falar · Enter envia');
    };
    abertas.set(info.id, s);
    if (letreiro) {
      xterm.onData((d) => {
        if (!letreiro || !d.includes('\r')) return;
        letreiro.remove();
        letreiro = null;
        requestAnimationFrame(() => { try { fit.fit(); window.term.resize(info.id, xterm.cols, xterm.rows); } catch {} });
      });
    }

    xterm.attachCustomKeyEventHandler((e) => {
      if (e.type !== 'keydown') return true;
      const k = e.key.toLowerCase();
      if (['control', 'shift', 'alt', 'meta'].includes(k)) return true;
      // Shift+Enter: quebra de linha em vez de enviar
      // (o Claude entende ESC+Enter como nova linha; o Codex entende Ctrl+J)
      if (k === 'enter' && e.shiftKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        largarTudo(s);
        window.term.input(info.id, info.agente === 'codex' ? '\n' : '\x1b\r');
        return false;
      }
      if (e.ctrlKey && !e.shiftKey && !e.altKey) {
        if (k === 'a') { e.preventDefault(); selecionarTudo(s); return false; }
        if (k === 'c' && (s.tudo || xterm.hasSelection())) {
          e.preventDefault();
          navigator.clipboard.writeText(s.tudo ? textoCompleto(xterm) : xterm.getSelection());
          largarTudo(s); xterm.clearSelection(); piscar('Copiado');
          return false;
        }
        if (k === 'v') {
          e.preventDefault(); largarTudo(s);
          navigator.clipboard.readText()
            .then((t) => (t ? xterm.paste(t) : window.term.input(info.id, '\x1bv')))
            .catch(() => window.term.input(info.id, '\x1bv'));
          return false;
        }
        if (['t', 'w', 'tab', '1', '2', '3', '4'].includes(k)) return false; // atalhos do app
      }
      largarTudo(s);
      return true;
    });
    // com "tudo selecionado", se o Claude redesenhar a tela e a seleção sumir, seleciona de novo
    xterm.onRender(() => { if (s.tudo && !xterm.hasSelection()) xterm.selectAll(); });
    host.addEventListener('mousedown', () => largarTudo(s));
    xterm.onData((d) => window.term.input(info.id, d));
    xterm.onTitleChange((t) => {
      const limpo = t.replace(/^[^\w\d]+/u, '').trim();
      if (limpo && !/^(claude( code)?|codex)$/i.test(limpo) && !/\.(exe|cmd)$/i.test(limpo) && !/^[a-z]:\\/i.test(limpo)) {
        info.titulo = limpo.slice(0, 70);
        const t2 = document.querySelectorAll('#area .slot')[slots.indexOf(info.id)]?.querySelector('.slot-titulo');
        if (t2) t2.textContent = tituloDe(info.id);
        desenharAbertas(); atualizarTopo();
      }
    });
    new ResizeObserver(() => {
      if (!painel.isConnected || painel.parentElement.id === 'guardados') return;
      try { fit.fit(); window.term.resize(info.id, xterm.cols, xterm.rows); } catch {}
    }).observe(host);
    fim.querySelector('button').onclick = () => fecharSessao(info.id);

    painelAlvo = meuPainel;
    mostrar(info.id);
    return s;
  }

  function fecharSessao(id) {
    const s = abertas.get(id);
    if (!s) return;
    if (ehTerminal(s)) { window.term.fechar(id); s.xterm.dispose(); }
    if (s.web) { window.term.desktop.soltar(); ultimaPos = ''; } // devolve o app como janela normal
    s.painel.remove();
    abertas.delete(id);
    const i = slots.indexOf(id);
    if (i >= 0) {
      // põe no lugar outra sessão aberta que esteja fora da tela, se houver
      const fora = [...abertas.keys()].find((o) => !slots.includes(o));
      slots[i] = fora || null;
    }
    if (ativa === id) ativa = slots[slotFoco] || slots.find(Boolean) || null;
    desenharSlots();
    setTimeout(carregarHistorico, 800);
  }

  function atualizarTopo() {
    const s = abertas.get(ativa);
    // a barra de cima fica limpa: título e pasta já aparecem no cabeçalho de cada painel
    $('sub').textContent = '';
    const rc = $('rcBtn');
    const claude = s && s.info.viva && s.info.agente === 'claude';
    rc.style.display = claude ? '' : 'none';
    rc.classList.toggle('ligado', !!(claude && s.info.remoteControl));
    rc.textContent = claude && s.info.remoteControl ? '● Remote Control ligado' : '◉ Remote Control';
  }

  // ---------- barra lateral ----------
  const STATUS = { busy: 'trabalhando', waiting: 'esperando você', idle: 'parada', starting: 'iniciando', ativa: 'ativa', morta: 'encerrada' };
  const ORIGEM = { nexus: 'hive', desktop: 'desktop', vscode: 'vs code', cli: 'terminal' };

  // mascote de pixel em cada card: mostra de relance o que o agente está fazendo
  // trabalhando = digitando no notebook (de óculos escuros, de fone ou normal, varia por sessão)
  // finalizado = óculos escuros pulando · esperando = acenando com "?" · parada = dormindo · encerrada = cinza
  function mascote(st, chave) {
    let h = 0;
    for (const ch of String(chave || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const estilo = ['oculos', 'fone', 'normal'][h % 3];
    const corpo = st === 'morta' ? '#5a6270' : '#e07a4f';
    const sombra = st === 'morta' ? '#454b55' : '#b85f3a';
    const olhoAberto = '<g class="m-olhos"><rect x="6.8" y="5.8" width="1.5" height="2.4" fill="#1a1d24"/><rect x="11.7" y="5.8" width="1.5" height="2.4" fill="#1a1d24"/></g>';
    const olhoFechado = '<rect x="6.5" y="7" width="2" height="0.8" fill="#1a1d24"/><rect x="11.5" y="7" width="2" height="0.8" fill="#1a1d24"/>';
    const olhoX = '<path d="M6.6 5.8l1.8 1.8M8.4 5.8l-1.8 1.8M11.6 5.8l1.8 1.8M13.4 5.8l-1.8 1.8" stroke="#1a1d24" stroke-width="0.6"/>';
    const oculos = '<rect x="5.5" y="5.5" width="4" height="2.5" fill="#0b0d12"/><rect x="10.5" y="5.5" width="4" height="2.5" fill="#0b0d12"/><rect x="9.5" y="6" width="1" height="0.8" fill="#0b0d12"/><rect x="6" y="5.9" width="1" height="0.6" fill="#ffffff" opacity=".7"/><rect x="11" y="5.9" width="1" height="0.6" fill="#ffffff" opacity=".7"/>';
    const fone = '<rect x="4" y="1.6" width="12" height="1" fill="#30363d"/><rect x="3" y="2" width="1.2" height="2" fill="#30363d"/><rect x="15.8" y="2" width="1.2" height="2" fill="#30363d"/><rect x="2.4" y="4" width="2" height="3" rx=".4" fill="#58a6ff"/><rect x="15.6" y="4" width="2" height="3" rx=".4" fill="#58a6ff"/>';
    const pernas = `<rect x="5" y="11" width="1.4" height="2" fill="${sombra}"/><rect x="7.6" y="11" width="1.4" height="2" fill="${sombra}"/><rect x="11" y="11" width="1.4" height="2" fill="${sombra}"/><rect x="13.6" y="11" width="1.4" height="2" fill="${sombra}"/>`;
    const tronco = `<rect x="4" y="3" width="12" height="8" fill="${corpo}"/><rect x="4" y="10" width="12" height="1" fill="${sombra}"/>`;
    let extra = '', olhos = olhoAberto, bracos = `<rect x="2" y="7" width="2" height="1.4" fill="${corpo}"/><rect x="16" y="7" width="2" height="1.4" fill="${corpo}"/>`;
    if (st === 'busy') {
      // notebook na frente e bracinhos batendo no teclado
      bracos = `<rect class="m-braco-a" x="3" y="9" width="2.4" height="1.4" fill="${corpo}"/><rect class="m-braco-b" x="14.6" y="9" width="2.4" height="1.4" fill="${corpo}"/>`;
      extra = '<rect x="5" y="9.6" width="10" height="3.6" rx=".4" fill="#30363d"/><rect x="5.6" y="10.2" width="8.8" height="2.4" fill="#0d1117"/>'
        + '<rect class="m-cod" x="6.2" y="10.8" width="3" height="0.5" fill="#7ee787"/><rect class="m-cod m-cod2" x="6.2" y="11.7" width="5" height="0.5" fill="#79c0ff"/>'
        + (estilo === 'oculos' ? oculos : estilo === 'fone' ? fone : '');
      if (estilo === 'oculos') olhos = '';
    } else if (st === 'feito') {
      olhos = '';
      extra = oculos + '<path class="m-brilho" d="M17.5 1.5l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z" fill="#f2cc60"/>';
      bracos = `<rect x="2" y="4.6" width="2" height="1.4" fill="${corpo}"/><rect x="16" y="4.6" width="2" height="1.4" fill="${corpo}"/>`;
    } else if (st === 'waiting') {
      bracos = `<rect x="2" y="7" width="2" height="1.4" fill="${corpo}"/><g class="m-aceno"><rect x="16" y="3.4" width="1.4" height="3.6" fill="${corpo}"/></g>`;
      extra = '<text class="m-pergunta" x="16.6" y="2.6" font-size="4" font-weight="700" font-family="monospace" fill="#ff9f43">?</text>';
    } else if (st === 'idle') {
      olhos = olhoFechado;
      extra = '<text class="m-z" x="15.5" y="3" font-size="3.2" font-weight="700" font-family="monospace" fill="#8b949e">z</text><text class="m-z m-z2" x="17.4" y="1.8" font-size="2.4" font-weight="700" font-family="monospace" fill="#8b949e">z</text>';
    } else if (st === 'morta') {
      olhos = olhoX;
    }
    // fase pelo relógio: o card é redesenhado a cada 2 s e a animação continua de onde estava
    return `<svg class="masc m-${st}" style="--fase:-${Date.now() % 2400}ms" viewBox="0 0 20 14" width="40" height="28" shape-rendering="crispEdges" aria-hidden="true"><g class="m-corpo">${pernas}${tronco}${bracos}${olhos}${extra}</g></svg>`;
  }

  function cartao({ titulo, pasta, status, origem, rc, ativo, visivel, concluiu, onClick, onFechar, onMenu }) {
    const d = document.createElement('div');
    // terminou (e você ainda não olhou) = verde · trabalhando = amarelo · parada = vermelho
    const st = concluiu && status !== 'busy' && status !== 'waiting' ? 'feito' : status;
    const ROTULO = { busy: 'TRABALHANDO', feito: 'FINALIZADO', idle: 'PARADA', waiting: 'ESPERANDO', starting: 'INICIANDO', ativa: 'ATIVA', morta: 'ENCERRADA' };
    d.className = `card st-${st}` + (ativo ? ' ativo' : '') + (origem !== 'nexus' && origem !== 'codex' && origem !== 'desktop' ? ' externa' : '');
    const meta = [ORIGEM[origem] || origem, nomePasta(pasta) && nomePasta(pasta) !== origem ? nomePasta(pasta) : '', visivel && layout > 1 ? 'na tela' : ''].filter(Boolean).join(' · ');
    d.innerHTML = `
      ${mascote(st, titulo + pasta)}
      <div class="card-txt">
        <div class="card-titulo">${esc(titulo)}</div>
        <div class="card-linha">
          <span class="pill"><i></i>${ROTULO[st] || esc(STATUS[st] || st)}</span>
          <span class="card-meta">${esc(meta)}</span>
        </div>
      </div>
      ${rc ? '<span class="rc" title="Remote Control ligado">◉</span>' : ''}
      ${onFechar ? '<button class="x" title="Fechar">✕</button>' : ''}`;
    d.title = `${titulo}\n${pasta || ''}${rc ? '\nRemote Control ligado' : ''}`;
    d.onclick = onClick;
    if (onMenu) d.oncontextmenu = (e) => { e.preventDefault(); onMenu(e.clientX, e.clientY); };
    if (onFechar) d.querySelector('.x').onclick = (e) => { e.stopPropagation(); onFechar(); };
    return d;
  }

  // status do Claude Desktop = soma das conversas dele que estão rodando:
  // alguma trabalhando → TRABALHANDO; pedindo algo → ESPERANDO; todas paradas com resposta dada → FINALIZADO
  function statusDesktop() {
    const doDesktop = ativasPc.filter((a) => a.origem === 'desktop');
    if (!doDesktop.length) return { status: 'ativa', concluiu: false };
    if (doDesktop.some((a) => a.status === 'busy')) return { status: 'busy', concluiu: false };
    if (doDesktop.some((a) => a.status === 'waiting')) return { status: 'waiting', concluiu: false };
    const algumaFinalizada = doDesktop.some((a) => finalizou.get(a.sessionId) || concluidas.has(a.sessionId));
    return { status: 'idle', concluiu: algumaFinalizada };
  }

  function desenharAbertas() {
    const el = $('abertas');
    const reg = new Map(ativasPc.filter((a) => a.nexusId).map((a) => [a.nexusId, a]));
    // só as abas abertas aqui no Hive (sessões do Desktop/VS Code ficam em Recentes)
    // primeiro as que estão na tela (na ordem dos painéis), depois as escondidas, num grupo separado
    const naTela = slots.filter((id) => id && abertas.has(id));
    const fora = [...abertas.keys()].filter((id) => !naTela.includes(id));
    $('qtdAbertas').textContent = abertas.size ? String(naTela.length) + (fora.length ? ` + ${fora.length}` : '') : '';
    $('qtdAbertas').title = fora.length ? `${naTela.length} na tela · ${fora.length} em segundo plano (abertas, mas fora da tela)` : '';
    el.innerHTML = '';

    for (const id of [...naTela, ...fora]) {
      const { info } = abertas.get(id);
      if (id === fora[0]) {
        const sep = document.createElement('div');
        sep.className = 'sub-secao';
        sep.textContent = 'Em segundo plano';
        sep.title = 'Continuam rodando, mas não estão em nenhum painel. Clique pra trazer pra tela.';
        el.appendChild(sep);
      }
      const r = reg.get(id);
      if (r && r.remoteControl) info.remoteControl = true;
      let status = !info.viva ? 'morta' : info.agente !== 'claude' ? 'ativa' : (r ? r.status : 'starting');
      let concluiu = !!(r && (concluidas.has(r.sessionId) || finalizou.get(r.sessionId)));
      if (info.agente === 'web') ({ status, concluiu } = statusDesktop());
      el.appendChild(cartao({
        titulo: tituloDe(id),
        pasta: info.pasta,
        status,
        origem: info.agente === 'claude' ? 'nexus' : info.agente === 'web' ? 'desktop' : info.agente === 'remoto' ? 'outro pc' : info.agente,
        rc: info.remoteControl,
        ativo: id === ativa,
        visivel: slots.includes(id),
        concluiu,
        onClick: () => mostrar(id),
        onFechar: () => fecharSessao(id),
        onMenu: (x, y) => menuContexto(x, y, [
          ...(info.agente === 'claude' ? [{ rotulo: 'Renomear', acao: () => renomearSessao(r?.sessionId, x, y, tituloDe(id)) }] : []),
          ...(info.agente === 'claude' && r?.sessionId ? [{ rotulo: projetoDe(r.sessionId) ? 'Mover pra outro projeto…' : 'Mover pra projeto…', acao: () => menuMover(r.sessionId, x, y) }] : []),
          { rotulo: 'Fechar sessão', acao: () => fecharSessao(id) },
          ...(info.agente === 'claude' ? [{ sep: true }, { rotulo: 'Fechar e apagar', perigo: true, acao: () => apagarAberta(id) }] : []),
        ]),
      }));
    }
    if (!el.children.length) el.innerHTML = '<div class="vazio">Nenhuma sessão aberta.</div>';
  }

  // ---------- máquina: só as sessões deste notebook com Remote Control ligado AGORA ----------
  let maquinaAberta = false;
  function desenharMaquina() {
    if (!$('maquinaBtn')) return; // painel da máquina removido da barra lateral
    const online = ativasPc.filter((a) => a.remoteControl);
    const offline = [];
    $('maquinaQtd').textContent = `${online.length} ligada${online.length === 1 ? '' : 's'}`;
    $('maquinaSeta').textContent = maquinaAberta ? '▾' : '▸';
    $('maquinaBtn').classList.toggle('aberta', maquinaAberta);
    const el = $('maquinaLista');
    el.hidden = !maquinaAberta;
    if (!maquinaAberta) return;
    el.innerHTML = '';

    for (const a of online) {
      const tit = (a.nexusId && tituloDe(a.nexusId)) || apelidos[a.sessionId] || a.nome || nomePasta(a.pasta);
      el.appendChild(cartao({
        titulo: tit,
        pasta: a.pasta,
        status: a.status,
        origem: ORIGEM[a.origem] || a.origem,
        rc: true,
        ativo: a.nexusId && a.nexusId === ativa,
        onClick: () => (a.nexusId
          ? mostrar(a.nexusId)
          : abrirConversa({ resumeId: a.sessionId, cwd: a.pasta, titulo: tit })),
        onMenu: (x, y) => menuContexto(x, y, [
          { rotulo: 'Abrir aqui', acao: () => (a.nexusId ? mostrar(a.nexusId) : abrirConversa({ resumeId: a.sessionId, cwd: a.pasta, titulo: tit })) },
          { rotulo: 'Renomear', acao: () => renomearSessao(a.sessionId, x, y, tit) },
          ...itensSessao(a.sessionId, x, y, tit),
        ]),
      }));
    }
    for (const h of offline) {
      const c = cartao({
        titulo: h.titulo,
        pasta: h.pasta,
        status: 'idle',
        origem: `desligada · ${tempo(h.quando)}`,
        rc: false,
        // retoma a conversa aqui já com o Remote Control ligado de novo
        onClick: () => { piscar('Retomando com Remote Control…'); abrirConversa({ resumeId: h.id, cwd: h.pasta, titulo: h.titulo, remoteControl: true }); },
        onMenu: (x, y) => menuContexto(x, y, [
          { rotulo: 'Retomar com Remote Control', acao: () => abrirConversa({ resumeId: h.id, cwd: h.pasta, titulo: h.titulo, remoteControl: true }) },
          { rotulo: 'Renomear', acao: () => renomearSessao(h.id, x, y, h.titulo) },
          { rotulo: 'Apagar', perigo: true, acao: () => apagarSessao(h.id, h.titulo) },
        ]),
      });
      c.classList.add('offline');
      c.querySelector('.card-meta').textContent = `desligada · ${tempo(h.quando)} · ${nomePasta(h.pasta)}`;
      el.appendChild(c);
    }
    if (!el.children.length) el.innerHTML = '<div class="vazio">Nenhuma sessão com Remote Control ligado neste notebook.</div>';
  }

  // só redesenha os projetos quando muda algo (senão o clique "pisca" a cada 2s)
  let assinaturaProj = '';
  async function atualizarAtivas() {
    try { ativasPc = await window.term.ativas(); } catch { ativasPc = []; }
    verificarConcluidas();
    desenharAbertas(); atualizarTopo(); desenharMaquina();
    const ass = JSON.stringify([ativa, ativasPc.map((a) => [a.sessionId, a.status, a.remoteControl, a.nexusId])]);
    if (ass !== assinaturaProj) { assinaturaProj = ass; desenharProjetos(); }
    guardarWorkspace();
  }

  // ---------- aviso quando uma sessão termina o trabalho ----------
  // Critério: o status do registro só diz "pode ter parado" (ele oscila no meio do trabalho, ex.: comando demorado).
  // Quem confirma é a conversa: a última mensagem tem que ser a resposta final do Claude. Cada resposta avisa 1 vez só.
  const concluidas = new Set();     // sessionIds que terminaram e você ainda não abriu
  const trabalhou = new Set();      // sessionIds que ficaram "busy" desde o último aviso
  const avisada = new Map();        // sessionId -> id da última resposta já avisada
  const esperaAvisada = new Set();  // sessionIds cujo "esperando você" já foi avisado
  const conhecidas = new Set();
  const finalizou = new Map();      // sessionId -> parada com a resposta final dada (fica verde)
  let verificando = false;
  async function verificarConcluidas() {
    if (verificando) return;
    verificando = true;
    try {
      // a mesma conversa pode estar registrada mais de uma vez (Hive + Desktop): junta num status só
      const peso = { busy: 3, waiting: 2, idle: 1 };
      const porSessao = new Map();
      for (const a of ativasPc) {
        if (!a.sessionId) continue;
        const atual = porSessao.get(a.sessionId);
        if (!atual || (peso[a.status] || 0) > (peso[atual.status] || 0) || (a.nexusId && !atual.nexusId && a.status === atual.status)) porSessao.set(a.sessionId, a);
      }
      for (const a of porSessao.values()) {
        const sid = a.sessionId;
        if (!conhecidas.has(sid)) {
          // primeira vez que vê a sessão: o que já estava respondido não gera aviso
          conhecidas.add(sid);
          const r0 = await window.term.respostaFinal(sid);
          avisada.set(sid, r0);
          finalizou.set(sid, !!r0 && a.status === 'idle');
          if (a.status === 'waiting') esperaAvisada.add(sid);
          continue;
        }
        if (a.status !== 'idle') finalizou.set(sid, false);
        if (a.status === 'busy') { trabalhou.add(sid); esperaAvisada.delete(sid); continue; }
        if (a.status === 'waiting') {
          if (esperaAvisada.has(sid)) continue;
          esperaAvisada.add(sid);
          avisar(a, true);
          continue;
        }
        esperaAvisada.delete(sid);
        // parada: "finalizado" (verde) se a última coisa da conversa é a resposta final do Claude
        const resp = await window.term.respostaFinal(sid);
        if (finalizou.get(sid) !== !!resp) { finalizou.set(sid, !!resp); desenharAbertas(); assinaturaProj = ''; }
        if (!trabalhou.has(sid)) continue;
        if (!resp || resp === avisada.get(sid)) continue; // ainda no meio do trabalho, ou já avisou essa resposta
        avisada.set(sid, resp);
        trabalhou.delete(sid);
        avisar(a, false);
      }
      for (const sid of [...conhecidas]) {
        if (!porSessao.has(sid)) { conhecidas.delete(sid); concluidas.delete(sid); trabalhou.delete(sid); avisada.delete(sid); esperaAvisada.delete(sid); }
      }
    } finally { verificando = false; }
  }
  function avisar(a, esperando) {
    const titulo = infoConversa(a.sessionId)?.titulo || nomePasta(a.pasta) || 'Sessão';
    if (document.hasFocus() && a.nexusId && a.nexusId === ativa) return; // você já está olhando pra ela
    concluidas.add(a.sessionId);
    desenharAbertas();
    piscar(esperando ? `● ${titulo}: esperando você` : `✓ ${titulo} terminou`);
    if (!document.hasFocus() || !(a.nexusId && slots.includes(a.nexusId))) {
      window.term.notificar(
        window.t(esperando ? `${titulo} está esperando você` : `${titulo} terminou`),
        window.t(esperando ? 'O Claude precisa de uma resposta ou permissão.' : `Pronto pra próxima.${a.pasta ? ` · ${nomePasta(a.pasta)}` : ''}`),
        a.sessionId,
      );
    }
  }
  // voltou pra janela: a sessão que está na frente deixa de contar como "não vista"
  window.addEventListener('focus', () => {
    const r = ativasPc.find((a) => a.nexusId === ativa);
    if (r && concluidas.delete(r.sessionId)) desenharAbertas();
  });
  window.term.onNotifClique((sid) => {
    const a = ativasPc.find((x) => x.sessionId === sid);
    if (a?.nexusId) mostrar(a.nexusId);
    else if (a) abrirConversa({ resumeId: a.sessionId, cwd: a.pasta, titulo: infoConversa(sid)?.titulo });
  });

  // ---------- uso do plano (rodapé da barra lateral) ----------
  let usoAtual = null;
  const NOME_PLANO = { pro: 'Pro', max: 'Max', team: 'Team', enterprise: 'Enterprise', free: 'Free' };
  const corUso = (p) => (p >= 90 ? '#f85149' : p >= 75 ? '#f2cc60' : '#3b82f6');
  function quandoReinicia(iso, semana) {
    if (!iso) return '';
    const d = new Date(iso);
    const hora = d.toLocaleTimeString(window.LOCALE, { hour: '2-digit', minute: '2-digit' });
    const dia = d.toLocaleDateString(window.LOCALE, { weekday: 'short' });
    if (!semana) return d.toDateString() === new Date().toDateString() ? `Redefine às ${hora}` : `Redefine ${dia} ${hora}`;
    return `Reinicia ${dia}, ${hora}`;
  }
  function limitesDe(dados) {
    const l = [];
    const add = (o, nome, semana) => { if (o) l.push({ nome, pct: o.utilization ?? 0, reset: quandoReinicia(o.resets_at, semana) }); };
    add(dados?.five_hour, 'Sessão (renova a cada 5h)', false);
    add(dados?.seven_day, 'Semanal · todos os modelos', true);
    add(dados?.seven_day_opus, 'Semanal · Opus', true);
    add(dados?.seven_day_sonnet, 'Semanal · Sonnet', true);
    return l;
  }
  function desenharUso() {
    const txt = $('usoTxt'), arco = $('usoArco');
    const ok = usoAtual && !usoAtual.erro;
    if (!ok) {
      txt.textContent = usoAtual?.erro ? 'Uso indisponível' : 'Uso do plano…';
      arco.style.strokeDashoffset = 47.12;
    } else {
      const [sessao, semana] = limitesDe(usoAtual.dados);
      const pct = Math.round(sessao?.pct ?? 0);
      arco.style.strokeDashoffset = 47.12 * (1 - Math.min(100, pct) / 100);
      arco.style.stroke = corUso(Math.max(pct, semana?.pct ?? 0));
      txt.textContent = `Sessão ${pct}%${semana ? ` · Semana ${Math.round(semana.pct)}%` : ''}`;
      $('usoBtn').title = `Sessão: quanto você já usou do limite que renova a cada 5 horas (${sessao?.reset || ''}).`
        + (semana ? `\nSemana: quanto já usou do limite semanal (${semana.reset}).` : '') + '\nClique pra detalhes.';
    }
    const pop = $('usoPop');
    if (pop.hidden) return;
    if (!ok) { pop.innerHTML = `<div class="erro">${esc(usoAtual?.erro || 'Carregando…')}</div>`; return; }
    const plano = NOME_PLANO[usoAtual.plano] || usoAtual.plano || '';
    pop.innerHTML = `<div class="cab"><span>Limites de uso do plano${plano ? ` · ${esc(plano)}` : ''}</span><a id="usoVerTudo">Ver tudo →</a></div>`
      + limitesDe(usoAtual.dados).map((l) => `
        <div class="lim">
          <div class="lim-l"><b>${esc(l.nome)}</b><strong style="color:${corUso(l.pct)}">${Math.round(l.pct)}%</strong></div>
          <div class="barra" style="--p:${Math.min(100, l.pct)}%;--c:${corUso(l.pct)}"></div>
          <div class="lim-r">${esc(l.reset)}</div>
        </div>`).join('')
      + (usoAtual.quando ? `<div class="lim-r" style="margin-top:10px">Atualizado ${tempo(usoAtual.quando) === 'agora' ? 'agora' : `há ${tempo(usoAtual.quando)}`}</div>` : '');
    $('usoVerTudo').onclick = () => window.term.abrirLink('https://claude.ai/settings/usage');
  }
  async function atualizarUso(forcar) {
    try { usoAtual = await window.term.uso(forcar); } catch { usoAtual = { erro: 'Falha ao consultar o uso.' }; }
    desenharUso();
  }
  $('usoBtn').onclick = (e) => {
    e.stopPropagation();
    const pop = $('usoPop');
    pop.hidden = !pop.hidden;
    $('usoBtn').classList.toggle('aberto', !pop.hidden);
    desenharUso();
    if (!pop.hidden) atualizarUso(true);
  };
  document.addEventListener('mousedown', (e) => {
    const pop = $('usoPop');
    if (!pop.hidden && !pop.contains(e.target) && !$('usoBtn').contains(e.target)) { pop.hidden = true; $('usoBtn').classList.remove('aberto'); }
  });
  atualizarUso();
  setInterval(() => atualizarUso(false), 60000); // lê o que a status line gravou; o servidor só é consultado de vez em quando

  // ---------- workspace: guarda o que está aberto, pra restaurar na próxima abertura ----------
  let workspacePronto = false; // só começa a gravar depois que você responde se quer restaurar
  let ultimoWorkspace = '';
  function guardarWorkspace() {
    if (!workspacePronto) return;
    const itens = [];
    // guarda só o que está na tela, na ordem dos painéis (as de segundo plano não voltam)
    for (const id of slots.filter((x) => x && abertas.has(x))) {
      const s = abertas.get(id);
      if (s.web) { itens.push({ agente: 'web', titulo: 'Claude Desktop' }); continue; }
      if (s.pagina) { itens.push({ agente: 'remoto', titulo: 'Remote Control' }); continue; }
      if (!s.info.viva) continue;
      const r = ativasPc.find((a) => a.nexusId === id);
      itens.push({
        agente: s.info.agente,
        sessionId: s.info.agente === 'claude' ? (r?.sessionId || (s.info.fork ? null : s.info.resumeId) || null) : null,
        cwd: s.info.pasta,
        titulo: tituloDe(id),
        remoteControl: !!s.info.remoteControl,
      });
    }
    const w = { layout, itens };
    const txt = JSON.stringify(w);
    if (txt === ultimoWorkspace) return;
    ultimoWorkspace = txt;
    window.term.salvarWorkspace(w);
  }

  function perguntarRestaurar(w) {
    return new Promise((ok) => {
      const fundo = document.createElement('div');
      fundo.className = 'fundo-modal';
      const lista = w.itens.map((i) => `<div class="op" style="cursor:default"><div class="txt">
        <div class="titulo">${i.agente === 'web' ? '✳ ' : i.agente === 'codex' ? '◆ ' : ''}${esc(i.titulo || 'Sessão')}</div>
        <div class="meta">${esc(i.agente === 'remoto' ? 'sessões de outros PCs (claude.ai)' : i.agente === 'web' ? 'app do Claude, encaixado' : `${NOME_AGENTE[i.agente] || i.agente} · ${nomePasta(i.cwd)}`)}${i.remoteControl ? ' · ◉ Remote Control' : ''}</div></div></div>`).join('');
      fundo.innerHTML = `
        <div class="modal" style="max-width:440px">
          <div class="modal-topo">
            <label>RESTAURAR WORKSPACE?</label>
            <div style="font-size:13px">Da última vez ficaram ${w.itens.length} sess${w.itens.length === 1 ? 'ão aberta' : 'ões abertas'}. Quer abrir tudo de novo, com as conversas?</div>
          </div>
          <div class="modal-lista">${lista}</div>
          <div class="modal-rodape">
            <small>Enter = sim · Esc = não</small>
            <button class="m-nao">Não</button>
            <button class="ok m-sim">Sim, restaurar</button>
          </div>
        </div>`;
      document.body.appendChild(fundo);
      const fim = (v) => { fundo.remove(); document.removeEventListener('keydown', tecla, true); ok(v); };
      const tecla = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); fim(true); }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fim(false); }
      };
      document.addEventListener('keydown', tecla, true);
      fundo.querySelector('.m-sim').onclick = () => fim(true);
      fundo.querySelector('.m-nao').onclick = () => fim(false);
      fundo.querySelector('.m-sim').focus();
    });
  }

  async function restaurarWorkspace(w) {
    // painéis suficientes pra todas (até 4): nenhuma sessão restaurada fica escondida atrás de outra
    const itens = w.itens.slice(0, 4);
    const lay = Math.min(4, Math.max(w.layout || 1, itens.length));
    if (lay > 1) mudarLayout(lay);
    let foco = 0;
    for (const i of itens) {
      if (lay > 1) slotFoco = Math.min(foco++, layout - 1);
      try {
        if (i.agente === 'web') await novoDesktop();
        else if (i.agente === 'remoto') novoRemoto();
        else if (i.agente === 'codex') await novaSessao({ agente: 'codex', cwd: i.cwd });
        else if (i.sessionId) await novaSessao({ resumeId: i.sessionId, cwd: i.cwd, titulo: i.titulo, remoteControl: i.remoteControl });
        else await novaSessao({ cwd: i.cwd, remoteControl: i.remoteControl });
      } catch (e) { console.error('restaurar', i, e); }
    }
    piscar('Workspace restaurado');
  }
  setInterval(atualizarAtivas, 2000);

  function desenharRecentes() {
    const el = $('recentes');
    const q = $('busca').value.trim().toLowerCase();
    const rodando = new Set(ativasPc.filter((a) => a.nexusId).map((a) => a.sessionId));
    const lista = historico.filter((h) => !rodando.has(h.id) && !projetoDe(h.id))
      .filter((h) => !q || h.titulo.toLowerCase().includes(q) || (h.pasta || '').toLowerCase().includes(q));
    if (!lista.length) { el.innerHTML = '<div class="vazio">Nada por aqui.</div>'; return; }
    el.innerHTML = '';
    for (const h of lista) {
      const d = document.createElement('div');
      d.className = 'item';
      d.title = `${h.titulo}\n${h.pasta || ''}\n\nClique pra retomar`;
      d.innerHTML = `
        <span class="status hist"></span>
        <div class="txt">
          <div class="titulo">${esc(h.titulo)}</div>
          <div class="meta"><span>${esc(nomePasta(h.pasta))}</span><span>·</span><span>${tempo(h.quando)}</span></div>
        </div>`;
      d.onclick = () => abrirConversa({ resumeId: h.id, cwd: h.pasta, titulo: h.titulo });
      d.oncontextmenu = (e) => {
        e.preventDefault();
        const x = e.clientX, y = e.clientY;
        menuContexto(x, y, [
          { rotulo: 'Abrir', acao: () => abrirConversa({ resumeId: h.id, cwd: h.pasta, titulo: h.titulo }) },
          { rotulo: 'Retomar com Remote Control', acao: () => abrirConversa({ resumeId: h.id, cwd: h.pasta, titulo: h.titulo, remoteControl: true }) },
          { rotulo: 'Renomear', acao: () => renomearSessao(h.id, x, y, h.titulo) },
          ...itensSessao(h.id, x, y, h.titulo),
        ]);
      };
      el.appendChild(d);
    }
  }

  async function carregarHistorico() {
    historico = await window.term.historico();
    desenharRecentes();
    desenharMaquina();
    desenharProjetos();
  }

  // ---------- eventos ----------
  window.term.onData(({ id, data }) => {
    const s = abertas.get(id);
    if (!s) return;
    s.xterm.write(data);
  });

  window.term.onExit(({ id }) => {
    const s = abertas.get(id);
    if (!s) return;
    s.info.viva = false;
    s.fim.style.display = 'flex';
    desenharAbertas(); atualizarTopo();
  });

  $('novaBtn').onclick = () => novaSessao();
  // o resto das opções de "nova" fica no botão direito do Nova sessão
  $('novaBtn').oncontextmenu = (e) => {
    e.preventDefault();
    menuContexto(e.clientX, e.clientY, [
      { rotulo: 'Novo Codex', acao: () => novaSessao({ agente: 'codex' }) },
      { rotulo: 'Nova com Remote Control', acao: () => novaSessao({ remoteControl: true }) },
      { rotulo: 'Abrir Claude Desktop', acao: abrirDesktop },
      { rotulo: 'Novo projeto…', acao: () => abrirJanelaProjeto(null) },
    ]);
  };
  $('micBtn').onclick = async () => {
    const s = abertas.get(ativa);
    if (!ehTerminal(s) || !s.info.viva) { piscar('Abra uma sessão primeiro'); return; }
    s.xterm.focus(); // o ditado digita onde está o foco
    await window.term.ditado();
    piscar('Pode falar · Enter envia');
  };
  // ---------- temas ----------
  function trocarTema(id, salvar = true) {
    temaId = id;
    tema = window.coresDoTema(id, cfg);
    window.aplicarCoresUi(tema.ui);
    for (const s of abertas.values()) if (s.xterm) s.xterm.options.theme = tema.terminal;
    if (salvar) {
      localStorage.setItem('hive.tema', id);
      piscar(`Tema: ${window.TEMAS[id].nome}`);
    }
  }
  $('temaBtn').onclick = (e) => {
    e.stopPropagation();
    const antes = temaId;
    let escolheu = false;
    const r = $('temaBtn').getBoundingClientRect();
    menuContexto(r.right - 220, r.bottom + 6, [
      { rot: 'TEMA' },
      ...Object.keys(window.TEMAS).map((id) => {
        const c = window.coresDoTema(id, cfg).ui;
        return {
          rotulo: window.TEMAS[id].nome, marcado: id === antes,
          amostra: `linear-gradient(135deg, ${c.fundo} 0 50%, ${c.destaque} 50% 100%)`,
          aoPassar: () => trocarTema(id, false), // prévia ao passar o mouse
          acao: () => { escolheu = true; trocarTema(id); },
        };
      }),
      { sep: true },
      { rot: 'IDIOMA' },
      ...[['en', 'English'], ['pt', 'Português']].map(([l, nome]) => ({
        rotulo: nome, marcado: window.IDIOMA === l,
        acao: () => { if (window.IDIOMA !== l) { guardarWorkspace(); window.term.idioma.definir(l); } },
      })),
      { sep: true },
      { rotulo: 'Ver o tutorial', acao: () => window.hiveTutorial(window.IDIOMA) },
    ]);
    // fechou sem escolher: volta pro tema de antes
    const menu = document.querySelector('.menu-ctx');
    new MutationObserver((_, obs) => {
      if (menu.isConnected) return;
      obs.disconnect();
      if (!escolheu) trocarTema(antes, false);
    }).observe(document.body, { childList: true });
  };
  $('pastaBtn').onclick = async () => { const p = await window.term.escolherPasta(); if (p) novaSessao({ cwd: p }); };
  $('nuvemBtn').onclick = () => novoRemoto();
  $('projetoMais').onclick = () => abrirJanelaProjeto(null);
  $('atualizarBtn').onclick = carregarHistorico;
  $('busca').oninput = desenharRecentes;
  document.querySelectorAll('.lay').forEach((b) => (b.onclick = () => mudarLayout(+b.dataset.n)));
  $('rcBtn').onclick = () => {
    const s = abertas.get(ativa);
    if (!s || !s.info.viva || s.info.remoteControl || s.info.agente !== 'claude') return;
    window.term.input(ativa, '/remote-control\r');
    s.info.remoteControl = true;
    desenharAbertas(); atualizarTopo();
  };
  document.querySelectorAll('.botoes button').forEach((b) => b.addEventListener('click', () => window.term.janela(b.dataset.acao)));

  document.addEventListener('keydown', (e) => {
    if (!e.ctrlKey) return;
    const k = e.key.toLowerCase();
    // Ctrl+A com o foco fora do terminal (barra lateral etc.): seleciona a conversa da sessão ativa
    if (k === 'a' && !e.shiftKey && !e.altKey && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !e.target.closest?.('.xterm')) {
      const s = abertas.get(ativa);
      if (ehTerminal(s)) { e.preventDefault(); selecionarTudo(s); s.xterm.focus(); }
      return;
    }
    if (k === 't') { e.preventDefault(); novaSessao(); }
    if (k === 'w' && ativa) { e.preventDefault(); fecharSessao(ativa); }
    if (['1', '2', '3', '4'].includes(k) && !e.shiftKey) { e.preventDefault(); mudarLayout(+k); }
    if (k === 'tab') {
      e.preventDefault();
      // com tela dividida, troca de painel; senão, troca de sessão
      if (layout > 1) {
        slotFoco = (slotFoco + (e.shiftKey ? -1 : 1) + layout) % layout;
        ativa = slots[slotFoco] || ativa;
        marcarFoco();
      } else if (abertas.size > 1) {
        const ids = [...abertas.keys()];
        mostrar(ids[(ids.indexOf(ativa) + (e.shiftKey ? -1 : 1) + ids.length) % ids.length]);
      }
    }
  }, true);

  window.addEventListener('resize', () => requestAnimationFrame(() => { ajustarTodos(); posicionarWeb(); }));
  new ResizeObserver(() => posicionarWeb()).observe($('area'));
  setInterval(desenharRecentes, 60000);

  apelidos = await window.term.apelidos();
  projetos = await window.term.projetos();
  for (const p of projetos) p.aberto = false; // ao abrir o Hive, projetos começam fechados
  desenharSlots();
  await atualizarAtivas();
  await carregarHistorico();
  // primeira abertura: logo animado + escolha do idioma, antes de abrir qualquer sessão
  const idi = await window.term.idioma.info();
  if (!idi.escolhido) {
    const lang = await window.hiveBoasVindas(idi.atual);
    if (await window.term.idioma.definir(lang)) return; // recarrega no idioma escolhido (e o tutorial vem depois)
  }
  const ws = await window.term.workspace();
  // modo demo (HIVE_TESTE=demo, usado pra gerar os prints do README): restaura sem perguntar
  if (ws?.itens?.length && (cfg._teste === 'demo' || await perguntarRestaurar(ws))) await restaurarWorkspace(ws);
  else await novaSessao();
  workspacePronto = true;
  guardarWorkspace();
  // mini tutorial, uma vez só (dá pra rever pelo menu 🎨)
  if (!idi.tutorialVisto) { await window.hiveTutorial(window.IDIOMA); window.term.tutorialVisto(); }
  // só pra teste automático (variável HIVE_TESTE=web): abre o painel do claude.ai ao lado
  if (cfg._teste === 'web') { mudarLayout(2); slotFoco = 1; novoDesktop(); }
  if (cfg._teste === 'remoto') { mudarLayout(2); slotFoco = 1; novoRemoto(); }
})();
