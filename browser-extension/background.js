// 后台服务脚本

chrome.runtime.onInstalled.addListener(() => {
  console.log('[文案采集] 扩展已安装');

  // 初始化默认配置
  chrome.storage.local.get('config', (result) => {
    if (!result.config) {
      chrome.storage.local.set({
        config: {
          n8nWebhookUrl: 'http://your-server:5678/webhook/content-capture',
          apiKey: ''
        }
      });
    }
  });
});

// 监听来自content script的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'showToast') {
    // 可以在这里处理通知
    console.log('[文案采集]', request.message);
  }
  return true;
});
