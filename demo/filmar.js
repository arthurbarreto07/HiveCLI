// Filma uma janela do Electron a 30 fps sem depender da tela: a janela precisa ser criada com
// webPreferences.offscreen = true. Cada quadro pintado vai direto pro ffmpeg (funciona até com
// o PC bloqueado). Devolve uma função que para a gravação; parar.desde() = segundos gravados.
const { spawn } = require('child_process');

module.exports = function filmar(win, arquivo, fps = 30) {
  const wc = win.webContents;
  wc.setFrameRate(fps);
  const [w, h] = win.getContentSize();
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-',
    '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', arquivo],
  { stdio: ['pipe', 'ignore', 'inherit'] });

  let ultimo = null;
  const aoPintar = (_e, _sujo, img) => {
    const s = img.getSize();
    if (s.width === w && s.height === h) ultimo = img.toBitmap();
  };
  wc.on('paint', aoPintar);
  wc.invalidate();

  const inicio = Date.now();
  let escritos = 0, rodando = true;
  const relogio = setInterval(() => {
    if (!rodando || !ultimo) return;
    // escreve quantos quadros o tempo pede (repete o último se a página não pintou nada novo)
    const devidos = Math.floor(((Date.now() - inicio) / 1000) * fps);
    while (escritos < devidos) { ff.stdin.write(ultimo); escritos++; }
  }, 1000 / fps / 2);

  const parar = () => new Promise((ok) => {
    rodando = false; clearInterval(relogio); wc.removeListener('paint', aoPintar);
    ff.on('exit', ok); ff.stdin.end();
  });
  parar.desde = () => escritos / fps;
  return parar;
};
