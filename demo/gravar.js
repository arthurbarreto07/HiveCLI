// Só no modo demo com HIVE_GRAVAR: tira os prints e os quadros do GIF da própria janela.
const fs = require('fs');
const path = require('path');

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function gravar(win, pasta) {
  fs.mkdirSync(pasta, { recursive: true });
  const { app } = require('electron');
  await new Promise((r) => win.webContents.once('did-finish-load', r));
  win.setContentSize(1600, 920);
  win.center();
  const print = async (nome) => fs.writeFileSync(path.join(pasta, nome), (await win.webContents.capturePage()).toPNG());

  // vídeo a 30 fps (offscreen): HIVE_FILMAR=boas-vindas|sessoes, salva em HIVE_FILMAR_ARQ
  if (process.env.HIVE_FILMAR) {
    const js = (c) => win.webContents.executeJavaScript(c).catch(() => {});
    const arq = process.env.HIVE_FILMAR_ARQ;
    if (process.env.HIVE_FILMAR === 'temas') {
      // sessões já trabalhando; abre o menu de temas e passa o mouse por cada um (prévia ao vivo)
      await dormir(15000);
      await js(`document.getElementById('usoPop').hidden = true; document.getElementById('temaBtn').click()`);
      await dormir(400);
      const parar = require('./filmar')(win, arq);
      await dormir(700);
      const n = await js(`document.querySelectorAll('.menu-ctx button').length`);
      for (let i = 1; i < Math.min(10, n); i++) {
        await js(`document.querySelectorAll('.menu-ctx button')[${i}].dispatchEvent(new MouseEvent('mouseenter'))`);
        await dormir(620);
      }
      await js(`document.querySelectorAll('.menu-ctx button')[0].dispatchEvent(new MouseEvent('mouseenter'))`);
      await dormir(700);
      await parar();
    } else if (process.env.HIVE_FILMAR === 'boas-vindas') {
      js(`window.hiveBoasVindas('en')`);
      await dormir(120);
      const parar = require('./filmar')(win, arq);
      await dormir(6500);
      await parar();
    } else {
      const parar = require('./filmar')(win, arq);
      await dormir(Number(process.env.HIVE_FILMAR_SEG || 17) * 1000);
      await parar();
    }
    app.quit(); return;
  }

  // só as telas novas (boas-vindas, tutorial, Remote Control): HIVE_GRAVAR_NOVOS=1
  if (process.env.HIVE_GRAVAR_NOVOS) { await novos(win, pasta, print); app.quit(); return; }

  // quadros do GIF: o começo, com as sessões digitando e mudando de status
  await dormir(1500);
  // (pula quadros vazios: se a janela ainda não desenhou, a captura volta em branco e quebra o GIF)
  for (let i = 0, tentativas = 0; i < 150 && tentativas < 400; tentativas++) {
    const t = Date.now();
    const img = await win.webContents.capturePage();
    if (!img.isEmpty()) fs.writeFileSync(path.join(pasta, `q${String(i++).padStart(4, '0')}.png`), img.toPNG());
    await dormir(Math.max(0, 100 - (Date.now() - t)));
  }
  await dormir(3000);
  await print('tela.png');

  // projeto aberto
  await win.webContents.executeJavaScript(`document.querySelector('.projeto')?.click()`).catch(() => {});
  await dormir(1000);
  await print('tela-projetos.png');
  // popover de uso
  await win.webContents.executeJavaScript(`(() => {
    const pop = document.getElementById('usoPop');
    if (pop && pop.hidden) document.getElementById('usoBtn')?.click();
  })()`).catch(() => {});
  await dormir(1000);
  await print('tela-uso.png');
  // menu de temas aberto, com prévia do Dracula (só pra conferência; não vai pro README)
  if (process.env.HIVE_GRAVAR_MENU) {
    await win.webContents.executeJavaScript(`document.getElementById('usoPop').hidden = true; document.getElementById('temaBtn').click();
      setTimeout(() => document.querySelectorAll('.menu-ctx button')[1]?.dispatchEvent(new MouseEvent('mouseenter')), 300);`).catch(() => {});
    await dormir(1200);
    await print('menu-tema.png');
  }
  app.quit();
};

async function novos(win, pasta, print) {
  const js = (c) => win.webContents.executeJavaScript(c).catch(() => {});
  await dormir(3500);
  // tela de boas-vindas: quadros da animação do logo (vira boas-vindas.gif) e o print final
  js(`window.hiveBoasVindas('en')`);
  for (let i = 0, t0 = Date.now(); Date.now() - t0 < 4200; ) {
    const t = Date.now();
    const img = await win.webContents.capturePage();
    if (!img.isEmpty()) fs.writeFileSync(path.join(pasta, `b${String(i++).padStart(4, '0')}.png`), img.toPNG());
    await dormir(Math.max(0, 70 - (Date.now() - t)));
  }
  await dormir(800);
  await print('boas-vindas.png');
  await js(`document.querySelector('.ob-ops button[data-l="en"]').click()`);
  await dormir(900);
  // tutorial: passo das sessões (3º)
  js(`window.hiveTutorial(window.IDIOMA)`);
  await dormir(900);
  for (let k = 0; k < 2; k++) { await js(`document.querySelector('.ob-prox').click()`); await dormir(700); }
  await print('tutorial.png');
  await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  await dormir(600);
  // Remote Control de outro PC: painel com o claude.ai/code
  await js(`document.getElementById('nuvemBtn').click()`);
  await dormir(9000);
  await print('remoto.png');
}
