# 文案采集助手 - 部署指南

## 📦 项目结构

```
n8nzhuaqu/
├── zhuaqu.md              # 需求文档
├── n8n-workflow.json      # n8n工作流配置
├── browser-extension/     # 浏览器扩展
│   ├── manifest.json      # 扩展配置
│   ├── popup.html/js      # 弹窗界面
│   ├── content.js/css     # 内容脚本
│   ├── background.js      # 后台服务
│   └── config.html/js     # 配置页面
└── docs/
    └── deployment.md      # 本文档
```

---

## 🚀 部署步骤

### 第一步：导入n8n工作流

1. 登录你的n8n云服务器后台
2. 点击右上角 **"Import from File"**
3. 选择 `n8n-workflow.json` 文件
4. 导入后，配置 **Claude API** 凭证：
   - 点击 "AI生成摘要" 节点
   - 在 Credentials 中添加你的 Claude API Key
5. **激活工作流**（点击右上角开关）
6. 复制 **Webhook URL**（格式：`http://服务器IP:5678/webhook/content-capture`）

### 第二步：安装浏览器扩展

#### Chrome / Edge 安装步骤：

1. 打开浏览器，访问扩展管理页面：
   - Chrome: `chrome://extensions/`
   - Edge: `edge://extensions/`

2. 开启右上角 **"开发者模式"**

3. 点击 **"加载已解压的扩展程序"**

4. 选择 `browser-extension` 文件夹

5. 扩展安装成功后，浏览器工具栏会出现图标

### 第三步：配置扩展

1. 点击浏览器工具栏中的扩展图标
2. 点击 **"配置n8n服务器地址"**
3. 填写：
   - **Webhook URL**: 第一步复制的n8n webhook地址
   - **API Key**: （可选）如果n8n需要认证
4. 点击 **"测试连接"** 确认配置正确
5. 保存配置

---

## 📖 使用方法

### 1. 打开目标网站

访问并登录：
- 抖音: https://www.douyin.com
- 小红书: https://www.xiaohongshu.com

### 2. 执行搜索

在网站内搜索你想要的关键词（如：美食探店）

### 3. 启动采集

1. 点击浏览器扩展图标
2. 输入关键词（多个用逗号分隔）
3. 选择平台（抖音/小红书）
4. 设置采集数量（默认10条）
5. 点击 **"开始采集"**

### 4. 获取结果

采集完成后，可以：
- 📋 **复制结果** - 复制JSON到剪贴板
- 💾 **下载JSON** - 下载为JSON文件

---

## ⚙️ 高级配置

### n8n工作流自定义

工作流包含以下节点，可根据需要修改：

| 节点 | 功能 | 可自定义项 |
|------|------|-----------|
| 接收采集数据 | Webhook入口 | 路径、认证方式 |
| 数据清洗排序 | 过滤和排序 | 排序规则、过滤条件 |
| AI生成摘要 | 调用Claude API | 模型选择、prompt模板 |
| 合并数据 | 数据组装 | 输出字段 |
| 生成报告 | 最终格式化 | 报告结构 |

### 替换AI服务

如果不使用Claude，可替换为：

**OpenAI:**
```json
{
  "url": "https://api.openai.com/v1/chat/completions",
  "body": {
    "model": "gpt-3.5-turbo",
    "messages": [{"role": "user", "content": "..."}]
  }
}
```

**本地Ollama:**
```json
{
  "url": "http://localhost:11434/api/generate",
  "body": {
    "model": "llama2",
    "prompt": "..."
  }
}
```

---

## 🔧 常见问题

### Q: 采集不到数据？

**可能原因：**
1. 未登录网站 - 请先登录抖音/小红书
2. DOM结构变化 - 平台更新后需要更新选择器
3. 滚动加载不足 - 增加等待时间或手动滚动

**解决方案：**
- 检查控制台日志（F12）查看错误信息
- 更新 `content.js` 中的CSS选择器

### Q: n8n连接失败？

**检查项：**
1. n8n服务是否正常运行
2. Webhook URL是否正确
3. 服务器防火墙是否开放5678端口
4. 是否需要HTTPS（生产环境建议配置）

### Q: AI处理报错？

**检查项：**
1. Claude API Key是否有效
2. API余额是否充足
3. 网络是否能访问Claude API

---

## 🔒 安全建议

1. **生产环境**：配置n8n的Webhook认证
2. **HTTPS**：为n8n配置SSL证书
3. **API Key**：不要在前端暴露敏感密钥
4. **访问控制**：限制n8n的访问IP

---

## 📞 技术支持

如有问题，请检查：
1. 浏览器控制台（F12）的错误日志
2. n8n工作流的执行记录
3. 网络请求的响应内容

---

## 📝 更新日志

### v1.0.0 (2026-03-12)
- 初始版本
- 支持抖音、小红书采集
- 集成Claude AI摘要生成
- JSON输出（剪贴板+文件下载）
