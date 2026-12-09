// 렌더러(화면)에서 쓸 수 있는 기능만 골라서 노출
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  loadData: () => ipcRenderer.invoke('data:load'),
  saveData: (categories) => ipcRenderer.invoke('data:save', categories),
  saveCapture: (rect, name) => ipcRenderer.invoke('capture:save', { rect, name }),
  onEditItems: (callback) => ipcRenderer.on('menu:editItems', () => callback()),
  onToast: (callback) => ipcRenderer.on('app:toast', (_e, msg) => callback(msg)),
});
