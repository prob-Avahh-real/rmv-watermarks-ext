// 弹窗脚本

document.addEventListener('DOMContentLoaded', () => {
  // 获取当前标签页统计
  chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
    if (!tabs[0]) return;
    
    const tabId = tabs[0].id;
    const countElement = document.getElementById('removed-count');
    
    // 重试机制：尝试多次发送消息
    let attempts = 0;
    const maxAttempts = 3;
    
    function tryGetStats() {
      attempts++;
      
      chrome.tabs.sendMessage(tabId, {action: 'getStats'}, (response) => {
        if (chrome.runtime.lastError) {
          // 连接失败，可能是内容脚本还没加载
          if (attempts < maxAttempts) {
            setTimeout(tryGetStats, 100); // 100ms后重试
          } else {
            countElement.textContent = '-';
          }
          return;
        }
        
        if (response && response.removedCount !== undefined) {
          countElement.textContent = response.removedCount;
        }
      });
    }
    
    tryGetStats();
  });
});
