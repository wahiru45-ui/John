const { app, BrowserWindow, ipcMain, dialog, session, shell } = require('electron');
const path = require('path');
const pkg = require('./package.json');

const POS = Number(pkg.matbapPos) || 0;
const URL = 'https://wahiru45-ui.github.io/John/relay.html?app=' + POS;
const TITLE = POS ? `맛있는밥집 주방 ${POS}번 포스` : '맛있는밥집 주방';

let win = null;
let wanted = null;      // 자동으로 고를 COM 이름
let lastPicked = null;  // 마지막으로 고른 COM 이름

// 오래된 포스기(윈도우7)는 그래픽 기능 때문에 화면이 하얗게 나올 수 있어서 끔
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('disable-gpu-compositing');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show(); win.focus();
  });
  app.whenReady().then(start);
}

const comNo = p => parseInt(String(p.portName || '').replace(/\D/g, ''), 10) || 999;

function start() {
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
    setTimeout(() => win && win.loadURL(URL), 10000);
  });

  // F5: 새로고침
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F5') { win.webContents.reloadIgnoringCache(); e.preventDefault(); }
  });

  // 화면이 멈추거나 죽으면 다시 열기
  win.webContents.on('render-process-gone', () => setTimeout(() => win && win.loadURL(URL), 3000));
  win.on('unresponsive', () => setTimeout(() => win && win.webContents.reloadIgnoringCache(), 5000));

  // 불러오는 동안 안내 화면
  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
    `<body style="font-family:'Malgun Gothic';background:#f6f1e8;text-align:center;padding-top:120px">
     <h2>${TITLE}</h2><p>주문지 공유 화면을 불러오는 중이에요…</p></body>`)).then(() => win.loadURL(URL)).catch(() => win.loadURL(URL));
}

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
