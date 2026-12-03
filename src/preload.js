const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('eclipse', Object.freeze({
  auth: Object.freeze({
    register: (credentials) => ipcRenderer.invoke('auth:register', credentials),
    login: (credentials) => ipcRenderer.invoke('auth:login', credentials),
    discordLogin: () => ipcRenderer.invoke('auth:discord-login'),
    linkDiscord: () => ipcRenderer.invoke('auth:discord-link'),
    getCurrentUser: () => ipcRenderer.invoke('auth:current-user'),
    logout: () => ipcRenderer.invoke('auth:logout'),
  }),
}));

