// 截图工具状态
let isSelecting = false;
let startX, startY, endX, endY;
let currentTool = 'select'; // 默认选择工具
let history = []; // 操作历史
let historyIndex = -1;

// DOM元素
const container = document.getElementById('container');
const overlay = document.getElementById('overlay');
const selectionBox = document.getElementById('selection-box');
const sizeIndicator = document.getElementById('size-indicator');
const toolbar = document.getElementById('toolbar');

// 工具按钮
const rectToolBtn = document.getElementById('rect-tool');
const circleToolBtn = document.getElementById('circle-tool');
const arrowToolBtn = document.getElementById('arrow-tool');
const textToolBtn = document.getElementById('text-tool');
const penToolBtn = document.getElementById('pen-tool');
const blurToolBtn = document.getElementById('blur-tool');
const undoBtn = document.getElementById('undo-btn');
const redoBtn = document.getElementById('redo-btn');
const cancelBtn = document.getElementById('cancel-btn');
const doneBtn = document.getElementById('done-btn');

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  initEventListeners();
  initToolbar();
});

function initEventListeners() {
  // 鼠标按下事件 - 开始选择区域
  container.addEventListener('mousedown', handleMouseDown);
  
  // 鼠标移动事件 - 更新选择区域
  container.addEventListener('mousemove', handleMouseMove);
  
  // 鼠标释放事件 - 完成选择
  container.addEventListener('mouseup', handleMouseUp);
  
  // 取消按钮
  cancelBtn.addEventListener('click', () => {
    window.close();
  });
  
  // 完成按钮
  doneBtn.addEventListener('click', captureAndComplete);
}

function initToolbar() {
  // 工具选择事件监听
  rectToolBtn.addEventListener('click', () => setActiveTool('rect'));
  circleToolBtn.addEventListener('click', () => setActiveTool('circle'));
  arrowToolBtn.addEventListener('click', () => setActiveTool('arrow'));
  textToolBtn.addEventListener('click', () => setActiveTool('text'));
  penToolBtn.addEventListener('click', () => setActiveTool('pen'));
  blurToolBtn.addEventListener('click', () => setActiveTool('blur'));
  
  // 撤销重做功能
  undoBtn.addEventListener('click', undoAction);
  redoBtn.addEventListener('click', redoAction);
}

function setActiveTool(tool) {
  currentTool = tool;
  
  // 更新按钮状态
  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.classList.remove('active');
  });
  
  switch(tool) {
    case 'rect':
      rectToolBtn.classList.add('active');
      break;
    case 'circle':
      circleToolBtn.classList.add('active');
      break;
    case 'arrow':
      arrowToolBtn.classList.add('active');
      break;
    case 'text':
      textToolBtn.classList.add('active');
      break;
    case 'pen':
      penToolBtn.classList.add('active');
      break;
    case 'blur':
      blurToolBtn.classList.add('active');
      break;
  }
}

function handleMouseDown(e) {
  if (currentTool === 'select') {
    isSelecting = true;
    startX = e.clientX;
    startY = e.clientY;
    
    selectionBox.style.display = 'block';
    selectionBox.style.left = startX + 'px';
    selectionBox.style.top = startY + 'px';
    selectionBox.style.width = '0px';
    selectionBox.style.height = '0px';
  }
}

function handleMouseMove(e) {
  if (isSelecting) {
    endX = e.clientX;
    endY = e.clientY;
    
    const width = Math.abs(endX - startX);
    const height = Math.abs(endY - startY);
    const left = Math.min(startX, endX);
    const top = Math.min(startY, endY);
    
    selectionBox.style.left = left + 'px';
    selectionBox.style.top = top + 'px';
    selectionBox.style.width = width + 'px';
    selectionBox.style.height = height + 'px';
    
    // 更新尺寸指示器
    sizeIndicator.textContent = `${Math.round(width)} × ${Math.round(height)}`;
  }
}

function handleMouseUp(e) {
  if (isSelecting) {
    isSelecting = false;
    
    // 如果选择区域太小，则隐藏选择框
    const width = parseInt(selectionBox.style.width);
    const height = parseInt(selectionBox.style.height);
    
    if (width < 10 || height < 10) {
      selectionBox.style.display = 'none';
      sizeIndicator.textContent = '0 × 0';
    }
  }
}

// 截取选定区域并完成截图
async function captureAndComplete() {
  if (!selectionBox.style.display || selectionBox.style.display === 'none') {
    alert('请先选择要截图的区域');
    return;
  }
  
  const x = parseInt(selectionBox.style.left);
  const y = parseInt(selectionBox.style.top);
  const width = parseInt(selectionBox.style.width);
  const height = parseInt(selectionBox.style.height);
  
  if (width < 10 || height < 10) {
    alert('选择的区域太小，请重新选择');
    return;
  }
  
  try {
    // 使用Electron的screen API截取屏幕
    const { desktopCapturer, ipcRenderer } = require('electron');
    
    // 获取所有可用的源
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 0, height: 0 } // 不需要缩略图
    });
    
    if (sources.length > 0) {
      const screenSource = sources[0]; // 主屏幕
      
      // 使用HTML5 Canvas截取指定区域
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      // 设置Canvas大小为截图区域
      canvas.width = width;
      canvas.height = height;
      
      // 获取当前屏幕内容（这里需要使用原生截图方式）
      // 因为在渲染进程中无法直接访问屏幕内容，我们需要通过主进程来完成截图
      ipcRenderer.send('screenshot-request', { x, y, width, height });
      
      // 监听截图完成事件
      ipcRenderer.on('screenshot-result', (event, dataUrl) => {
        // 发送截图完成事件到主进程
        ipcRenderer.send('screenshot-complete', dataUrl);
        
        // 关闭窗口
        window.close();
      });
    }
  } catch (error) {
    console.error('截图过程中出现错误:', error);
    alert('截图失败，请重试');
  }
}

// 撤销操作
function undoAction() {
  if (historyIndex >= 0) {
    historyIndex--;
    // 这里可以实现具体的撤销逻辑
    console.log('执行撤销操作');
  }
}

// 重做操作
function redoAction() {
  if (historyIndex < history.length - 1) {
    historyIndex++;
    // 这里可以实现具体的重做逻辑
    console.log('执行重做操作');
  }
}

// 键盘快捷键
document.addEventListener('keydown', (e) => {
  // ESC键取消截图
  if (e.key === 'Escape') {
    window.close();
  }
  
  // Ctrl/Cmd + Z 撤销
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
    e.preventDefault();
    if (e.shiftKey) {
      redoAction(); // Ctrl/Cmd + Shift + Z 重做
    } else {
      undoAction(); // Ctrl/Cmd + Z 撤销
    }
  }
});

// 阻止默认右键菜单
document.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});