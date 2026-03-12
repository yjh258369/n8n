// 配置管理
const DEFAULT_CONFIG = {
  n8nWebhookUrl: 'https://n8n.medwork.biz/webhook/content-capture',
  apiKey: ''
};

// 获取配置
async function getConfig() {
  const result = await chrome.storage.local.get('config');
  return { ...DEFAULT_CONFIG, ...result.config };
}

// 保存配置
async function saveConfig(config) {
  await chrome.storage.local.set({ config });
}

// 保存采集结果
async function saveResult(result) {
  await chrome.storage.local.set({ lastResult: result, lastResultTime: Date.now() });
}

// 获取采集结果
async function getResult() {
  const data = await chrome.storage.local.get(['lastResult', 'lastResultTime']);
  return data;
}

// 显示状态
function showStatus(message, type = 'loading') {
  const status = document.getElementById('status');
  status.textContent = message;
  status.className = `status show ${type}`;
}

// 显示进度
function showProgress(message) {
  document.getElementById('progress').textContent = message;
}

// 发送数据到 n8n
async function sendToN8n(result) {
  const config = await getConfig();
  if (!config.n8nWebhookUrl) {
    console.log('未配置 n8n webhook URL，跳过推送');
    return { success: false, error: '未配置' };
  }

  try {
    const response = await fetch(config.n8nWebhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(result)
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    console.log('n8n 推送成功:', data);
    return { success: true, data };
  } catch (error) {
    console.error('n8n 推送失败:', error);
    return { success: false, error: error.message };
  }
}

// 开始采集
async function startCapture() {
  const keywords = document.getElementById('keywords').value.trim();
  const douyin = document.getElementById('douyin').checked;
  const xiaohongshu = document.getElementById('xiaohongshu').checked;
  const limit = parseInt(document.getElementById('limit').value) || 10;

  if (!keywords) {
    showStatus('请输入搜索关键词', 'error');
    return;
  }

  if (!douyin && !xiaohongshu) {
    showStatus('请至少选择一个平台', 'error');
    return;
  }

  const btn = document.getElementById('startCapture');
  btn.disabled = true;
  showStatus('正在采集数据...', 'loading');

  try {
    // 获取当前活动标签页
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const platform = detectPlatform(tab.url);

    if (!platform) {
      showStatus('请在抖音或小红书页面使用此扩展', 'error');
      btn.disabled = false;
      return;
    }

    // 向内容脚本发送采集指令
    const keywordList = keywords.split(/[,，]/).map(k => k.trim()).filter(k => k);

    showProgress(`正在采集 ${platform === 'douyin' ? '抖音' : '小红书'} 数据...`);

    const response = await chrome.tabs.sendMessage(tab.id, {
      action: 'capture',
      data: {
        keywords: keywordList,
        platform: platform,
        limit: limit
      }
    });

    if (!response || !response.success) {
      throw new Error(response?.error || '采集失败，请刷新页面重试');
    }

    showProgress(`已采集 ${response.items.length} 条数据`);

    // 生成结果
    const result = {
      reportId: `report_${Date.now()}`,
      generatedAt: new Date().toISOString(),
      keyword: keywordList.join(','),
      statistics: {
        total: response.items.length,
        [platform]: response.items.length
      },
      items: response.items
    };

    // 保存结果
    await saveResult(result);

    // 推送到 n8n
    showProgress('正在推送到 n8n...');
    const n8nResult = await sendToN8n(result);

    if (n8nResult.success) {
      showStatus(`✅ 采集完成！共 ${response.items.length} 条，已推送到 n8n`, 'success');
    } else {
      showStatus(`✅ 采集完成！共 ${response.items.length} 条 (n8n推送: ${n8nResult.error || '未配置'})`, 'success');
    }
    showProgress('');

  } catch (error) {
    console.error('采集错误:', error);
    showStatus(`❌ ${error.message}`, 'error');
    showProgress('');
  } finally {
    btn.disabled = false;
  }
}

// 搜索并采集（新功能）
async function searchAndCapture() {
  const keywords = document.getElementById('keywords').value.trim();
  const douyin = document.getElementById('douyin').checked;
  const xiaohongshu = document.getElementById('xiaohongshu').checked;

  if (!keywords) {
    showStatus('请输入搜索关键词', 'error');
    return;
  }

  if (!douyin && !xiaohongshu) {
    showStatus('请至少选择一个平台', 'error');
    return;
  }

  const keyword = keywords.split(/[,，]/)[0].trim();
  const platform = douyin ? 'douyin' : 'xiaohongshu';

  // 抖音搜索URL：按点赞排序 + 半年内
  // publish_time=0: 不限, 1: 一天内, 7: 一周内, 182: 半年内
  // sort_type=0: 综合排序, 1: 最多点赞, 2: 最新发布
  const searchUrls = {
    douyin: `https://www.douyin.com/search/${encodeURIComponent(keyword)}?sort_type=1&publish_time=182`,
    xiaohongshu: `https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(keyword)}&sort=hot`
  };

  const searchUrl = searchUrls[platform];

  showStatus(`正在跳转到${platform === 'douyin' ? '抖音' : '小红书'}搜索页...`, 'loading');
  showProgress('跳转后请等待页面加载，然后点击"开始采集"');

  // 打开搜索页
  chrome.tabs.create({ url: searchUrl });
}

// 检测平台
function detectPlatform(url) {
  if (url.includes('douyin.com')) return 'douyin';
  if (url.includes('xiaohongshu.com')) return 'xiaohongshu';
  return null;
}

// 复制结果到剪贴板
async function copyResult() {
  const { lastResult } = await getResult();
  if (!lastResult) {
    showStatus('没有可复制的结果', 'error');
    return;
  }

  const text = JSON.stringify(lastResult, null, 2);
  await navigator.clipboard.writeText(text);
  showStatus('已复制到剪贴板', 'success');
}

// 下载JSON文件
async function downloadResult() {
  const { lastResult } = await getResult();
  if (!lastResult) {
    showStatus('没有可下载的结果', 'error');
    return;
  }

  const blob = new Blob([JSON.stringify(lastResult, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `capture_${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showStatus('文件已下载', 'success');
}

// 打开配置页面
function openConfig() {
  const url = chrome.runtime.getURL('config.html');
  chrome.tabs.create({ url });
}

// 事件绑定
document.getElementById('startCapture').addEventListener('click', startCapture);
document.getElementById('searchAndCapture').addEventListener('click', searchAndCapture);
document.getElementById('copyResult').addEventListener('click', copyResult);
document.getElementById('downloadResult').addEventListener('click', downloadResult);
document.getElementById('openConfig').addEventListener('click', (e) => {
  e.preventDefault();
  openConfig();
});

// 初始化时恢复关键词
chrome.storage.local.get('lastKeywords', (data) => {
  if (data.lastKeywords) {
    document.getElementById('keywords').value = data.lastKeywords;
  }
});

// 保存关键词
document.getElementById('keywords').addEventListener('change', (e) => {
  chrome.storage.local.set({ lastKeywords: e.target.value });
});
