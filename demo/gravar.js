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
