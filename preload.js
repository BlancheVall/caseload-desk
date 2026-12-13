// The only bridge between the page and the main process.
const { contextBridge, ipcRenderer } = require('electron');

const CHANNELS = ['store:load', 'store:save', 'settings:set', 'dialog:folder', 'dialog:file', 'files:list', 'files:open', 'files:reveal',
  'files:copyIn', 'files:makeFolder', 'doc:text', 'data:export', 'data:reveal', 'ai:text', 'ai:extract',
  'activity:start', 'activity:stop', 'asr:load', 'asr:state', 'asr:transcribe', 'notify', 'data:move', 'data:local', 'lock:set', 'lock:check', 'lock:now', 'file:save', 'mail:open', 'cc:check', 'usage:get', 'usage:clear'];

contextBridge.exposeInMainWorld('api', {
  call: (channel, arg) => {
    if (!CHANNELS.includes(channel)) return Promise.reject(new Error('Unknown channel ' + channel));
    return ipcRenderer.invoke(channel, arg);
  },
  onActivity: cb => ipcRenderer.on('activity:line', (_e, line) => cb(line)),
  onClosing: cb => ipcRenderer.on('app:closing', () => Promise.resolve().then(cb).catch(() => {}).then(() => ipcRenderer.send('app:flushed')))
});
