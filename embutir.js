// Encaixa a janela do Claude Desktop (o app de verdade) dentro da janela do NEXUS, usando a API do Windows.
// A janela continua sendo do Claude Desktop (ferramentas, arquivos, MCP, Chrome): só passa a morar dentro da nossa.
const koffi = require('koffi');

const user32 = koffi.load('user32.dll');
const kernel32 = koffi.load('kernel32.dll');

const EnumWindowsProc = koffi.proto('bool __stdcall EnumWindowsProc(intptr_t hwnd, intptr_t lParam)');
const EnumWindows = user32.func('bool __stdcall EnumWindows(EnumWindowsProc *cb, intptr_t lParam)');
const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(intptr_t hwnd)');
const IsWindow = user32.func('bool __stdcall IsWindow(intptr_t hwnd)');
const GetWindowThreadProcessId = user32.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t hwnd, _Out_ uint32_t *pid)');
const GetWindowTextW = user32.func('int __stdcall GetWindowTextW(intptr_t hwnd, _Out_ uint16_t *buf, int max)');
const GetClassNameW = user32.func('int __stdcall GetClassNameW(intptr_t hwnd, _Out_ uint16_t *buf, int max)');
const GetParent = user32.func('intptr_t __stdcall GetParent(intptr_t hwnd)');
const SetParent = user32.func('intptr_t __stdcall SetParent(intptr_t child, intptr_t parent)');
const GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(intptr_t hwnd, int idx)');
const SetWindowLongPtrW = user32.func('intptr_t __stdcall SetWindowLongPtrW(intptr_t hwnd, int idx, intptr_t val)');
const SetWindowPos = user32.func('bool __stdcall SetWindowPos(intptr_t hwnd, intptr_t after, int x, int y, int w, int h, uint32_t flags)');
const ShowWindow = user32.func('bool __stdcall ShowWindow(intptr_t hwnd, int cmd)');
const SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(intptr_t hwnd)');
const SetFocus = user32.func('intptr_t __stdcall SetFocus(intptr_t hwnd)');
const RECT = koffi.struct('RECT', { left: 'int', top: 'int', right: 'int', bottom: 'int' });
const GetWindowRect = user32.func('bool __stdcall GetWindowRect(intptr_t hwnd, _Out_ RECT *r)');
const IsZoomed = user32.func('bool __stdcall IsZoomed(intptr_t hwnd)');
const IsIconic = user32.func('bool __stdcall IsIconic(intptr_t hwnd)');
const OpenProcess = kernel32.func('intptr_t __stdcall OpenProcess(uint32_t access, bool inherit, uint32_t pid)');
const CloseHandle = kernel32.func('bool __stdcall CloseHandle(intptr_t h)');
const QueryFullProcessImageNameW = kernel32.func('bool __stdcall QueryFullProcessImageNameW(intptr_t h, uint32_t flags, _Out_ uint16_t *buf, _Inout_ uint32_t *size)');

const GWL_STYLE = -16, GWL_EXSTYLE = -20;
const WS_CHILD = 0x40000000, WS_POPUP = 0x80000000, WS_CAPTION = 0x00C00000, WS_THICKFRAME = 0x00040000;
const WS_SYSMENU = 0x00080000, WS_MINIMIZEBOX = 0x00020000, WS_MAXIMIZEBOX = 0x00010000, WS_VISIBLE = 0x10000000;
const WS_EX_APPWINDOW = 0x00040000, WS_EX_TOOLWINDOW = 0x00000080;
const GWLP_HWNDPARENT = -8; // dono da janela (owner), não o pai
const SWP_NOZORDER = 0x4, SWP_NOACTIVATE = 0x10, SWP_FRAMECHANGED = 0x20, SWP_SHOWWINDOW = 0x40, SWP_NOSIZE = 0x1, SWP_NOMOVE = 0x2;
const SW_HIDE = 0, SW_SHOW = 5, SW_RESTORE = 9;

const txt = (buf, n) => String.fromCharCode(...buf.slice(0, n));

function caminhoDoProcesso(pid) {
  const h = OpenProcess(0x1000 /* PROCESS_QUERY_LIMITED_INFORMATION */, false, pid);
  if (!h) return '';
  try {
    const buf = new Uint16Array(1024);
    const tam = [1024];
    return QueryFullProcessImageNameW(h, 0, buf, tam) ? txt(buf, tam[0]) : '';
  } finally { CloseHandle(h); }
}

// é o app Claude Desktop? (não confundir com o claude.exe do Claude Code, que fica em .local\bin)
const ehDesktop = (exe) => /\\claude\.exe$/i.test(exe) && /\\WindowsApps\\Claude_|\\AnthropicClaude\\|\\Programs\\Claude\\/i.test(exe);

// acha a janela principal do Claude Desktop (a maior janela visível com título)
function acharJanela() {
  const achadas = [];
  const cache = new Map();
  const cb = koffi.register((hwnd) => {
    if (!IsWindowVisible(hwnd) || GetParent(hwnd)) return true;
    const pid = [0];
    GetWindowThreadProcessId(hwnd, pid);
    if (!cache.has(pid[0])) cache.set(pid[0], caminhoDoProcesso(pid[0]));
    if (!ehDesktop(cache.get(pid[0]))) return true;
    const cls = new Uint16Array(256);
    if (!txt(cls, GetClassNameW(hwnd, cls, 256)).startsWith('Chrome_WidgetWin')) return true;
    const t = new Uint16Array(512);
    const titulo = txt(t, GetWindowTextW(hwnd, t, 512));
    if (!titulo) return true;
    const r = {};
    GetWindowRect(hwnd, r);
    achadas.push({ hwnd, titulo, area: (r.right - r.left) * (r.bottom - r.top) });
    return true;
  }, koffi.pointer(EnumWindowsProc));
  try { EnumWindows(cb, 0); } finally { koffi.unregister(cb); }
  achadas.sort((a, b) => b.area - a.area);
  return achadas[0]?.hwnd || 0;
}

let atual = null; // { hwnd, estilo, estiloEx, rect }

function encaixar(hwnd, pai) {
  if (atual && atual.hwnd !== hwnd) soltar();
  if (IsIconic(hwnd) || IsZoomed(hwnd)) ShowWindow(hwnd, SW_RESTORE);
  const r = {};
  GetWindowRect(hwnd, r);
  const estilo = Number(GetWindowLongPtrW(hwnd, GWL_STYLE));
  const estiloEx = Number(GetWindowLongPtrW(hwnd, GWL_EXSTYLE));
  if (!atual) atual = { hwnd, estilo, estiloEx, rect: r };
  // Não vira janela FILHA (WS_CHILD): filha de outro processo não recebe teclado.
  // Vira janela "acompanhante" do NEXUS (owned popup): sem moldura, sempre na frente do NEXUS,
  // some junto quando ele minimiza, fora da barra de tarefas — e com teclado funcionando.
  const novo = ((estilo & ~(WS_CHILD | WS_CAPTION | WS_THICKFRAME | WS_SYSMENU | WS_MINIMIZEBOX | WS_MAXIMIZEBOX)) | WS_POPUP) >>> 0;
  SetWindowLongPtrW(hwnd, GWL_STYLE, novo | 0);
  SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ((estiloEx & ~WS_EX_APPWINDOW) | WS_EX_TOOLWINDOW) | 0);
  SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, pai);
  SetWindowPos(hwnd, 0, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);
  return true;
}

// x/y/w/h em pixels físicos da TELA
function posicionar(x, y, w, h) {
  if (!atual || !IsWindow(atual.hwnd)) return false;
  SetWindowPos(atual.hwnd, 0, Math.round(x), Math.round(y), Math.max(50, Math.round(w)), Math.max(50, Math.round(h)), SWP_NOZORDER | SWP_NOACTIVATE | SWP_SHOWWINDOW);
  return true;
}
function esconder() { if (atual && IsWindow(atual.hwnd)) ShowWindow(atual.hwnd, SW_HIDE); }
function focar() { if (atual && IsWindow(atual.hwnd)) { SetForegroundWindow(atual.hwnd); SetFocus(atual.hwnd); } }

// devolve a janela pro Windows do jeito que estava
function soltar() {
  if (!atual) return;
  const { hwnd, estilo, estiloEx, rect } = atual;
  atual = null;
  if (!IsWindow(hwnd)) return;
  if (Number(GetWindowLongPtrW(hwnd, GWL_STYLE)) & WS_CHILD) SetParent(hwnd, 0); // caso venha do encaixe antigo
  SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, 0);
  SetWindowLongPtrW(hwnd, GWL_STYLE, estilo | 0);
  SetWindowLongPtrW(hwnd, GWL_EXSTYLE, estiloEx | 0);
  SetWindowPos(hwnd, 0, rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top, SWP_NOZORDER | SWP_FRAMECHANGED | SWP_SHOWWINDOW);
  ShowWindow(hwnd, SW_SHOW);
  SetForegroundWindow(hwnd);
}

const encaixado = () => !!(atual && IsWindow(atual.hwnd));
const vivo = () => (atual ? IsWindow(atual.hwnd) : false);

module.exports = { acharJanela, encaixar, posicionar, esconder, focar, soltar, encaixado, vivo };
