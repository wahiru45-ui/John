// 예상 못 한 오류는 창을 띄우지 않고 넘어가요 (주문지 공유가 멈추지 않게)
process.on('uncaughtException', e => { try { console.error(e); } catch {} });
const { app, BrowserWindow, ipcMain, dialog, session, shell } = require('electron');
const path = require('path');
const pkg = require('./package.json');

const POS = Number(pkg.matbapPos) || 0;
const URL = 'https://wahiru45-ui.github.io/John/relay.html?app=' + POS;
const TITLE = POS ? `맛있는밥집 주방 ${POS}번 포스` : '맛있는밥집 주방';
const BANNER = pkg.matbapBanner === true || pkg.matbapBanner === 'true';
const SITE = 'https://wahiru45-ui.github.io/John/';
let banner = null, ordersWin = null, bannerBig = true;

let win = null;
let wanted = null;      // 자동으로 고를 COM 이름
let lastPicked = null;  // 마지막으로 고른 COM 이름

// 오래된 포스기(윈도우7)는 그래픽 기능 때문에 화면이 하얗게 나올 수 있어서 끔
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('disable-gpu-compositing');
// 오래된 포스기에서 화면(렌더러)이 켜지자마자 꺼지는 문제: 보안 격리·코드 무결성 검사를 끔
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-features', 'RendererCodeIntegrity');
app.commandLine.appendSwitch('disable-software-rasterizer');

// ===== 그래도 화면이 계속 꺼지면 크롬 창으로 대신 열기 =====
const fs = require('fs');
const { spawn } = require('child_process');
const flagFile = () => path.join(app.getPath('userData'), 'use-chrome.txt');
function findChrome() {
  const la = process.env.LOCALAPPDATA || '', pf = process.env.ProgramFiles || 'C:\\Program Files', pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  return [pf + '\\Google\\Chrome\\Application\\chrome.exe', pf86 + '\\Google\\Chrome\\Application\\chrome.exe', la + '\\Google\\Chrome\\Application\\chrome.exe']
    .find(p => { try { return fs.existsSync(p); } catch { return false; } });
}
let usedChrome = false;
function openWithChrome(reason) {
  if (usedChrome) return; usedChrome = true;
  try { fs.writeFileSync(flagFile(), String(reason || 'crash')); } catch {}
  const ch = findChrome();
  if (!ch) { dialog.showErrorBox(TITLE, '화면을 열 수 없고 크롬도 찾지 못했어요. 크롬에서 주방 주문지 공유를 열어 주세요.'); app.quit(); return; }
  const fl = ['--autoplay-policy=no-user-gesture-required'];
  spawn(ch, ['--app=' + URL, '--start-maximized', ...fl], { detached: true, stdio: 'ignore' }).unref();
  if (BANNER) setTimeout(() => spawn(ch, ['--app=https://wahiru45-ui.github.io/John/banner.html', '--window-size=300,110', '--window-position=720,0', ...fl], { detached: true, stdio: 'ignore' }).unref(), 4000);
  setTimeout(() => app.quit(), 6000);
}
let crashes = [];
function noteCrash() {
  crashes = crashes.filter(t => Date.now() - t < 90000); crashes.push(Date.now());
  if (crashes.length >= 2) openWithChrome('crash');
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (usedChrome) return;
    if (!win || win.isDestroyed()) { app.relaunch(); app.exit(0); return; }
    if (win.isMinimized()) win.restore();
    win.show(); win.focus();
  });
  app.whenReady().then(start);
}

const comNo = p => parseInt(String(p.portName || '').replace(/\D/g, ''), 10) || 999;

function start() {
  try { if (fs.existsSync(flagFile())) { app.setLoginItemSettings({ openAtLogin: true }); openWithChrome('flag'); return; } } catch {}
  try { app.setAppUserModelId('kr.matbap.kitchen' + POS); } catch {}
  // 윈도우를 켜면 자동으로 실행
  try { app.setLoginItemSettings({ openAtLogin: true }); } catch {}

  const ses = session.defaultSession;
  ses.clearCache().catch(() => {});
  ses.setPermissionCheckHandler(() => true);
  ses.setPermissionRequestHandler((wc, perm, cb) => cb(true));
  ses.setDevicePermissionHandler(d => d.deviceType === 'serial');

  ses.on('select-serial-port', async (event, portList, wc, callback) => {
    event.preventDefault();
    if (wanted) {
      const w = wanted.toUpperCase();
      wanted = null;
      const p = portList.find(x => String(x.portName || '').toUpperCase() === w);
      lastPicked = p ? p.portName : null;
      callback(p ? p.portId : '');
      return;
    }
    if (!portList.length) {
      await dialog.showMessageBox(win, { type: 'warning', title: TITLE, message: '연결된 COM 포트가 없어요.', buttons: ['확인'] });
      callback('');
      return;
    }
    const list = [...portList].sort((a, b) => comNo(a) - comNo(b));
    const r = await dialog.showMessageBox(win, {
      type: 'question', title: '포트 고르기', message: '어느 포트를 쓸까요?',
      buttons: [...list.map(p => p.portName + (p.displayName ? '  ·  ' + p.displayName : '')), '취소'],
      cancelId: list.length, noLink: true
    });
    if (r.response >= list.length) { callback(''); return; }
    lastPicked = list[r.response].portName;
    callback(list[r.response].portId);
  });

  win = new BrowserWindow({
    width: 1100, height: 800, title: TITLE, autoHideMenuBar: true, backgroundColor: '#f6f1e8',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: false, nodeIntegration: false,
      backgroundThrottling: false,
      additionalArguments: ['--matbap-pos=' + POS]
    }
  });
  win.maximize();
  // 주문지 공유 창을 닫으면 배너·접수 창까지 프로그램 전체를 끔 (뒤에 남아서 오류 나지 않게)
  win.on('closed', () => { win = null; if (!usedChrome) app.quit(); });
  win.on('page-title-updated', e => e.preventDefault());

  // 바깥 링크는 크롬으로
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });

  // 작동 중에 창을 닫으려 하면 한 번 물어봄
  win.webContents.on('will-prevent-unload', e => {
    const r = dialog.showMessageBoxSync(win, {
      type: 'question', title: TITLE, buttons: ['끄기', '계속 켜 두기'], defaultId: 1, cancelId: 1,
      message: '주문지 공유가 작동 중이에요. 정말 끌까요?\n끄면 다른 포스 주문지가 이 프린터로 안 나와요.'
    });
    if (r === 0) e.preventDefault();
  });

  // 인터넷이 끊겨 못 열면 10초 뒤 다시
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return;
    win.webContents.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
      `<body style="font-family:'Malgun Gothic';background:#f6f1e8;text-align:center;padding-top:120px">
       <h2>인터넷 연결을 기다리는 중이에요</h2><p>10초마다 다시 연결해요.</p></body>`));
    setTimeout(() => win && !win.isDestroyed() && win.loadURL(URL), 10000);
  });

  // F5: 새로고침
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F5') { win.webContents.reloadIgnoringCache(); e.preventDefault(); }
  });

  // 화면이 멈추거나 죽으면 다시 열기
  // 40초 안에 주문지 공유 화면이 안 열리면 크롬으로
  let loadedOk = false;
  win.webContents.on('did-finish-load', () => { if (win.webContents.getURL().startsWith(URL.split('?')[0])) loadedOk = true; });
  setTimeout(() => { if (!loadedOk) openWithChrome('timeout'); }, 40000);
  win.webContents.on('render-process-gone', () => { noteCrash(); if (!usedChrome) setTimeout(() => win && !win.isDestroyed() && win.loadURL(URL), 3000); });
  win.on('unresponsive', () => setTimeout(() => win && !win.isDestroyed() && win.webContents.reloadIgnoringCache(), 5000));

  if (BANNER) setTimeout(makeBanner, 4000);

  // 불러오는 동안 안내 화면
  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
    `<body style="font-family:'Malgun Gothic';background:#f6f1e8;text-align:center;padding-top:120px">
     <h2>${TITLE}</h2><p>주문지 공유 화면을 불러오는 중이에요…</p></body>`)).then(() => win.loadURL(URL)).catch(() => win.loadURL(URL));
}

// ===== 화면 구석 주문 배너 (항상 위) =====
const webPrefs = () => ({
  preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false, nodeIntegration: false,
  backgroundThrottling: false, additionalArguments: ['--matbap-pos=' + POS]
});
function makeBanner() {
  if (banner && !banner.isDestroyed()) return;
  const { screen } = require('electron');
  const wa = screen.getPrimaryDisplay().workArea;
  banner = new BrowserWindow({
    width: 260, height: 70, x: wa.x + wa.width - 270, y: wa.y + 10,
    frame: false, resizable: false, alwaysOnTop: true, skipTaskbar: true, minimizable: false, maximizable: false,
    title: '맛있는밥집 주문', backgroundColor: '#1f1a15', webPreferences: webPrefs()
  });
  banner.setAlwaysOnTop(true, 'screen-saver');
  banner.loadURL(SITE + 'banner.html');
  banner.webContents.on('did-fail-load', (e, code, d, u, isMain) => { if (isMain && code !== -3) setTimeout(() => banner && !banner.isDestroyed() && banner.loadURL(SITE + 'banner.html'), 10000); });
  banner.webContents.on('render-process-gone', () => setTimeout(() => banner && !banner.isDestroyed() && banner.loadURL(SITE + 'banner.html'), 3000));
  banner.on('closed', () => { banner = null; });
}
function openOrders() {
  if (ordersWin && !ordersWin.isDestroyed()) { if (ordersWin.isMinimized()) ordersWin.restore(); ordersWin.show(); ordersWin.focus(); return; }
  ordersWin = new BrowserWindow({ width: 1100, height: 800, title: '배달·포장 주문 접수', autoHideMenuBar: true, backgroundColor: '#f6f1e8', webPreferences: webPrefs() });
  ordersWin.maximize();
  ordersWin.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  ordersWin.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'F5') { ordersWin.webContents.reloadIgnoringCache(); e.preventDefault(); } });
  ordersWin.loadURL(SITE + 'orders.html');
  ordersWin.on('closed', () => { ordersWin = null; });
}
ipcMain.on('open-orders', () => openOrders());
ipcMain.on('banner-small', () => {
  if (!banner) return;
  bannerBig = !bannerBig;
  const [x, y] = banner.getPosition();
  banner.setSize(bannerBig ? 260 : 120, bannerBig ? 70 : 40);
  banner.setPosition(x, y);
});
ipcMain.on('banner-state', (e, n) => {
  if (!banner) return;
  if (n > 0 && !bannerBig) { bannerBig = true; banner.setSize(260, 70); }   // 새 주문이 오면 다시 크게
  banner.showInactive();
  banner.setAlwaysOnTop(true, 'screen-saver');
});

// 화면이 COM 이름으로 포트를 달라고 하면: 사용자 클릭 없이 바로 그 포트를 골라 줌
ipcMain.handle('pick', async (e, com) => {
  wanted = String(com || '');
  try {
    return await e.sender.executeJavaScript(
      'navigator.serial.requestPort().then(p => { window.__picked = p; return true; }, () => false)', true);
  } catch {
    return false;
  } finally {
    wanted = null;
  }
});
ipcMain.handle('last-picked', () => lastPicked);

// prompt() 대신 쓰는 작은 입력창
ipcMain.on('prompt', (event, msg, def) => {
  const pw = new BrowserWindow({
    parent: win, modal: true, width: 440, height: 220, resizable: false, minimizable: false,
    maximizable: false, autoHideMenuBar: true, title: TITLE,
    webPreferences: { nodeIntegration: true, contextIsolation: false }
  });
  let answered = false;
  const finish = v => {
    if (answered) return;
    answered = true;
    event.returnValue = v;
    ipcMain.removeListener('prompt-answer', onAnswer);
    if (!pw.isDestroyed()) pw.close();
  };
  const onAnswer = (e2, v) => { if (e2.sender === pw.webContents) finish(v); };
  ipcMain.on('prompt-answer', onAnswer);
  pw.on('closed', () => finish(null));
  pw.loadFile(path.join(__dirname, 'prompt.html'), { query: { m: msg || '', d: def || '' } });
});

app.on('window-all-closed', () => app.quit());
