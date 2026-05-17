// 渲染进程脚本
const { ipcRenderer, shell } = require('electron');

document.addEventListener('DOMContentLoaded', () => {
  // 获取DOM元素
  const screenshotBtn = document.getElementById('screenshot-btn');
  
  // 绑定截图按钮事件
  screenshotBtn.addEventListener('click', () => {
    // 触发截图功能
    ipcRenderer.send('trigger-screenshot');
  });
  
  // 监听主进程的截图请求
  ipcRenderer.on('start-screenshot', () => {
    // 这里可以添加额外的逻辑
    console.log('开始截图流程');
  });
  
  // 加载最近的截图
  loadRecentScreenshots();
});

// 加载最近的截图
function loadRecentScreenshots() {
  // 这里应该从存储中获取最近的截图列表
  // 暂时使用模拟数据
  const screenshotGrid = document.getElementById('screenshot-grid');
  screenshotGrid.innerHTML = ''; // 清空现有内容
  
  // 模拟最近截图数据
  const mockScreenshots = [
    // 在实际实现中，这里会从本地存储或文件系统加载截图
  ];
  
  if (mockScreenshots.length === 0) {
    const placeholder = document.createElement('div');
    placeholder.className = 'screenshot-item';
    placeholder.textContent = '暂无截图';
    screenshotGrid.appendChild(placeholder);
  } else {
    mockScreenshots.forEach(screenshot => {
      const item = document.createElement('div');
      item.className = 'screenshot-item';
      
      const img = document.createElement('img');
      img.src = screenshot.thumbnailPath;
      img.alt = '截图预览';
      
      item.appendChild(img);
      screenshotGrid.appendChild(item);
    });
  }
}

// 打开外部链接
function openExternalLink(url) {
  shell.openExternal(url);
}