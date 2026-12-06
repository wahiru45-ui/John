const { contextBridge, ipcRenderer } = require('electron');

const arg = process.argv.find(a => a.startsWith('--matbap-pos='));
const pos = arg ? Number(arg.split('=')[1]) || 0 : 0;

contextBridge.exposeInMainWorld('matbapApp', {
  pos,
  pick: com => ipcRenderer.invoke('pick', com),
  lastPicked: () => ipcRenderer.invoke('last-picked'),
  openOrders: () => ipcRenderer.send('open-orders'),
  bannerSmall: () => ipcRenderer.send('banner-small'),
  bannerState: n => ipcRenderer.send('banner-state', n)
});
// 프로그램 안에서는 prompt()가 없어서 대신 만든 입력창
contextBridge.exposeInMainWorld('matbapPrompt', (msg, def) => ipcRenderer.sendSync('prompt', msg, def));
