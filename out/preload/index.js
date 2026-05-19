"use strict";
const electron = require("electron");
const api = {
  // Settings
  getSettings: () => electron.ipcRenderer.invoke("settings:getAll"),
  setSettings: (settings) => electron.ipcRenderer.invoke("settings:set", settings),
  // Screenshot
  onScreenshotCapture: (callback) => {
    electron.ipcRenderer.on("screenshot:capture", (_event, dataUrl, displays, windowBounds) => {
      callback(dataUrl, displays, windowBounds);
    });
  },
  completeScreenshot: (dataUrl) => electron.ipcRenderer.invoke("screenshot:complete", dataUrl),
  cancelScreenshot: () => {
    electron.ipcRenderer.send("screenshot:cancel");
  },
  closeOverlay: () => electron.ipcRenderer.invoke("screenshot:closeOverlay"),
  // Listeners cleanup
  removeAllListeners: (channel) => {
    electron.ipcRenderer.removeAllListeners(channel);
  }
};
electron.contextBridge.exposeInMainWorld("electronAPI", api);
