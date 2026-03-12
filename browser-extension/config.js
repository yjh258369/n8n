// 配置页面脚本

const DEFAULT_CONFIG = {
  n8nWebhookUrl: 'https://n8n.medwork.biz/webhook/content-capture',
  apiKey: ''
};

// 加载配置
async function loadConfig() {
  const result = await chrome.storage.local.get('config');
  const config = { ...DEFAULT_CONFIG, ...result.config };
  document.getElementById('webhookUrl').value = config.n8nWebhookUrl || '';
  document.getElementById('apiKey').value = config.apiKey || '';
}

// 保存配置
async function saveConfig() {
  const webhookUrl = document.getElementById('webhookUrl').value.trim();
  const apiKey = document.getElementById('apiKey').value.trim();

  if (!webhookUrl) {
    showStatus('请输入Webhook URL', 'error');
    return;
  }

  await chrome.storage.local.set({
    config: {
      n8nWebhookUrl: webhookUrl,
      apiKey: apiKey
    }
  });

  showStatus('✅ 配置已保存', 'success');
}

// 测试连接
async function testConnection() {
  const webhookUrl = document.getElementById('webhookUrl').value.trim();
  const apiKey = document.getElementById('apiKey').value.trim();

  if (!webhookUrl) {
    showStatus('请先输入Webhook URL', 'error');
    return;
  }

  showStatus('正在测试连接...', 'loading');

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey && { 'Authorization': `Bearer ${apiKey}` })
      },
      body: JSON.stringify({ test: true, timestamp: Date.now() })
    });

    if (response.ok) {
      showStatus('✅ 连接成功！n8n工作流正常', 'success');
    } else {
      showStatus(`⚠️ 服务器响应: ${response.status}`, 'error');
    }
  } catch (error) {
    showStatus(`❌ 连接失败: ${error.message}`, 'error');
  }
}

// 显示状态
function showStatus(message, type) {
  const status = document.getElementById('status');
  status.textContent = message;
  status.className = `status show ${type}`;
}

// 事件绑定
document.getElementById('save').addEventListener('click', saveConfig);
document.getElementById('test').addEventListener('click', testConnection);

// 初始化
loadConfig();
