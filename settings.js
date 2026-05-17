// 设置页面脚本
const { ipcRenderer, remote } = require('electron');
const fs = require('fs');
const path = require('path');

document.addEventListener('DOMContentLoaded', () => {
  // 加载当前设置
  loadSettings();
  
  // 绑定事件监听器
  bindEventListeners();
});

function loadSettings() {
  // 默认设置
  const defaultSettings = {
    screenshotShortcut: 'CommandOrControl+Shift+S',
    pinShortcut: true,
    autoSave: true,
    copyToClipboard: true,
    filenameFormat: 'timestamp',
    startup: false,
    showNotifications: true
  };
  
  try {
    // 尝试从文件读取设置
    const settingsPath = path.join(require('os').homedir(), '.focus-snap-settings.json');
    if (fs.existsSync(settingsPath)) {
      const settingsData = fs.readFileSync(settingsPath, 'utf8');
      const loadedSettings = JSON.parse(settingsData);
      
      // 合并设置，确保所有字段都存在
      Object.assign(defaultSettings, loadedSettings);
    }
  } catch (error) {
    console.error('加载设置时出错:', error);
  }
  
  // 应用设置到UI
  document.getElementById('screenshot-shortcut').value = formatShortcutDisplay(defaultSettings.screenshotShortcut);
  document.getElementById('pin-shortcut').checked = defaultSettings.pinShortcut;
  document.getElementById('auto-save').checked = defaultSettings.autoSave;
  document.getElementById('copy-to-clipboard').checked = defaultSettings.copyToClipboard;
  document.getElementById('filename-format').value = defaultSettings.filenameFormat;
  document.getElementById('startup').checked = defaultSettings.startup;
  document.getElementById('show-notifications').checked = defaultSettings.showNotifications;
}

function bindEventListeners() {
  // 修改快捷键按钮
  document.getElementById('change-shortcut').addEventListener('click', () => {
    // 在实际应用中，这会打开一个快捷键录制界面
    alert('快捷键修改功能将在后续版本中实现');
  });
  
  // 保存设置按钮
  document.getElementById('save-settings').addEventListener('click', saveSettings);
}

function saveSettings() {
  const settings = {
    screenshotShortcut: parseShortcutValue(document.getElementById('screenshot-shortcut').value),
    pinShortcut: document.getElementById('pin-shortcut').checked,
    autoSave: document.getElementById('auto-save').checked,
    copyToClipboard: document.getElementById('copy-to-clipboard').checked,
    filenameFormat: document.getElementById('filename-format').value,
    startup: document.getElementById('startup').checked,
    showNotifications: document.getElementById('show-notifications').checked
  };
  
  try {
    const settingsPath = path.join(require('os').homedir(), '.focus-snap-settings.json');
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
    
    // 显示保存成功通知
    showNotification('设置已保存');
    
    // 通知主进程设置已更改
    ipcRenderer.send('settings-updated', settings);
  } catch (error) {
    console.error('保存设置时出错:', error);
    showNotification('保存失败', true);
  }
}

function formatShortcutDisplay(shortcut) {
  return shortcut
    .replace('CommandOrControl', 'Cmd/Ctrl')
    .replace('Plus', '+')
    .replace(/\+/g, ' + ');
}

function parseShortcutValue(displayValue) {
  return displayValue
    .replace('Cmd/Ctrl', 'CommandOrControl')
    .replace(/\s+\+\s+/g, '+');
}

function showNotification(message, isError = false) {
  const notification = document.getElementById('notification');
  notification.textContent = message;
  notification.style.display = 'block';
  notification.style.backgroundColor = isError ? '#dc3545' : '#28a745';
  
  setTimeout(() => {
    notification.style.display = 'none';
  }, 3000);
}

// 监听主进程的消息
ipcRenderer.on('apply-settings', (event, settings) => {
  // 应用来自主进程的设置
  Object.keys(settings).forEach(key => {
    const element = document.getElementById(key);
    if (element) {
      if (element.type === 'checkbox') {
        element.checked = settings[key];
      } else if (element.tagName === 'SELECT') {
        element.value = settings[key];
      } else {
        element.value = settings[key];
      }
    }
  });
});