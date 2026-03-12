// 内容脚本 - 在抖音/小红书页面运行

(function() {
  'use strict';

  // 平台检测
  const PLATFORM = window.location.hostname.includes('douyin.com') ? 'douyin' :
                   window.location.hostname.includes('xiaohongshu.com') ? 'xiaohongshu' : null;

  if (!PLATFORM) return;

  // 检测是否是搜索页
  const isSearchPage = window.location.pathname.includes('/search');

  console.log(`[文案采集] 已加载 - 平台: ${PLATFORM}, 搜索页: ${isSearchPage}, URL: ${window.location.href}`);

  // 抖音数据采集
  async function captureDouyin(keywords, limit) {
    const items = [];

    // 根据页面类型选择不同的选择器
    let selectors;
    if (isSearchPage) {
      // 搜索结果页选择器 - 使用videoImage类
      selectors = [
        '.videoImage'
      ];
    } else {
      // 精选页/推荐页选择器
      selectors = [
        '.waterfall-videoCardContainer',
        '.discover-video-card-item',
        '[class*="videoCardContainer"]',
        '[class*="video-card"]'
      ];
    }

    let videoCards = [];
    for (const selector of selectors) {
      videoCards = document.querySelectorAll(selector);
      console.log(`[文案采集] 选择器 ${selector}: 找到 ${videoCards.length} 个元素`);
      if (videoCards.length > 0) break;
    }

    console.log(`[文案采集] 共找到 ${videoCards.length} 个视频卡片`);

    for (let i = 0; i < Math.min(videoCards.length, limit); i++) {
      const card = videoCards[i];
      try {
        // 提取标题
        let title = '';
        let viewCount = 0;
        let author = '';
        let publishTime = new Date().toISOString();

        if (isSearchPage) {
          // 搜索页：从父容器提取文本
          // 结构: .videoImage > 父级.flex.flex-col > 文本
          const container = card.parentElement; // .flex.flex-col
          const allText = container?.textContent || '';

          // 文本格式: "04:1148.9万如何降低尿酸...@作者 · 2025年5月30日"
          // 1. 去掉开头的时长 (mm:ss 格式)
          let text = allText.replace(/^\d{1,2}:\d{2}/, '');

          // 2. 提取播放量 (紧跟时长的数字+万)
          const viewMatch = text.match(/^(\d+(?:\.\d+)?[万w]?)/);
          if (viewMatch) {
            viewCount = parseChineseNumber(viewMatch[1]) || 0;
            text = text.slice(viewMatch[0].length);
          }

          // 3. 提取作者 (格式: @作者名)
          const authorMatch = text.match(/@([^\s·]+)/);
          if (authorMatch) {
            author = authorMatch[1];
          }

          // 4. 提取发布时间
          const dateMatch = text.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
          if (dateMatch) {
            publishTime = new Date(dateMatch[1], dateMatch[2] - 1, dateMatch[3]).toISOString();
          } else {
            const timeMatch = text.match(/·\s*(\d+天前|\d+小时前|\d+分钟前|\d+周前|\d+月前)/);
            if (timeMatch) {
              publishTime = parseRelativeTime(timeMatch[1]);
            }
          }

          // 5. 提取标题 (去掉时长、播放量，截取到@作者之前)
          title = text.split('@')[0].split('·')[0].trim();

        } else {
          // 推荐页：img的alt属性
          const img = card.querySelector('img[alt]');
          if (img && img.alt && img.alt.length > 5) {
            title = img.alt.trim();
          }

          // 方式2: 找标题/描述元素
          if (!title) {
            const titleSelectors = ['[class*="title"]', '[class*="desc"]', '[class*="text"]', 'h3', 'h4', 'p'];
            for (const sel of titleSelectors) {
              const el = card.querySelector(sel);
              if (el && el.textContent.trim().length > 5) {
                title = el.textContent.trim();
                break;
              }
            }
          }
        }

        // 提取链接
        let url = window.location.href;
        const cardHref = card.getAttribute('href');
        if (cardHref) {
          if (cardHref.startsWith('//')) {
            url = 'https:' + cardHref;
          } else if (cardHref.startsWith('http')) {
            url = cardHref;
          } else if (cardHref.startsWith('/')) {
            url = 'https://www.douyin.com' + cardHref;
          }
        }

        if (url === window.location.href) {
          const link = card.querySelector('a[href]');
          if (link) {
            const href = link.getAttribute('href');
            if (href) {
              if (href.startsWith('//')) {
                url = 'https:' + href;
              } else if (href.startsWith('http')) {
                url = href;
              } else if (href.startsWith('/')) {
                url = 'https://www.douyin.com' + href;
              }
            }
          }
        }

        // 非搜索页：从卡片文本提取作者和时间
        const allText = card.textContent;
        if (!isSearchPage) {
          const authorMatch2 = allText.match(/@([^\s·]+)/);
          if (authorMatch2) {
            author = authorMatch2[1];
          }

          const timeMatch = allText.match(/·\s*(\d+天前|\d+小时前|\d+分钟前|\d+周前|\d+月前|\d+日前|\d+天|\d+\s*天)/);
          if (timeMatch) {
            publishTime = parseRelativeTime(timeMatch[1]);
          }
        }

        // 提取点赞数 - 搜索页通常会显示
        let likeCount = 0;
        // 方式1: 找包含"赞"的文本
        const likeMatch = allText.match(/(\d+(?:\.\d+)?[万w]?)\s*赞/);
        if (likeMatch) {
          likeCount = parseChineseNumber(likeMatch[1]) || 0;
        }
        // 方式2: 找包含数字的span（搜索页可能直接显示数字）
        if (likeCount === 0) {
          const numSpans = card.querySelectorAll('span');
          for (const span of numSpans) {
            const text = span.textContent.trim();
            const num = parseChineseNumber(text);
            if (num && num > 100) {
              // 假设第一个大于100的数字是点赞数
              likeCount = num;
              break;
            }
          }
        }

        // 提取评论数
        let commentCount = 0;
        const commentMatch = allText.match(/(\d+(?:\.\d+)?[万w]?)\s*评/);
        if (commentMatch) {
          commentCount = parseChineseNumber(commentMatch[1]) || 0;
        }

        if (title) {
          items.push({
            id: `douyin_${Date.now()}_${i}`,
            platform: 'douyin',
            title: title.slice(0, 200),
            author: author,
            publishTime: publishTime,
            likeCount: likeCount,
            commentCount: commentCount,
            originalUrl: url,
            keyword: keywords[0]
          });
          console.log(`[文案采集] 成功采集 ${i + 1}: ${title.slice(0, 30)}... 点赞:${likeCount}`);
        } else {
          console.log(`[文案采集] 跳过无标题的卡片 ${i}`);
        }
      } catch (e) {
        console.error('[文案采集] 解析视频卡片失败:', e);
      }
    }

    console.log(`[文案采集] 抖音采集完成: ${items.length} 条`);
    return items;
  }

  // 解析相对时间
  function parseRelativeTime(text) {
    if (!text) return new Date().toISOString();
    const now = new Date();
    const match = text.match(/(\d+)\s*(天|小时|分钟|周|月|日)/);
    if (match) {
      const num = parseInt(match[1]);
      const unit = match[2];
      switch (unit) {
        case '分钟': now.setMinutes(now.getMinutes() - num); break;
        case '小时': now.setHours(now.getHours() - num); break;
        case '天':
        case '日': now.setDate(now.getDate() - num); break;
        case '周': now.setDate(now.getDate() - num * 7); break;
        case '月': now.setMonth(now.getMonth() - num); break;
      }
    }
    return now.toISOString();
  }

  // 小红书数据采集
  async function captureXiaohongshu(keywords, limit) {
    const items = [];

    const selectors = [
      'section a[href*="/explore/"]',
      'a[href*="/explore/"]',
      '.note-item',
      '[class*="NoteItem"]'
    ];

    let noteCards = [];
    for (const selector of selectors) {
      noteCards = document.querySelectorAll(selector);
      console.log(`[文案采集] 小红书选择器 ${selector}: 找到 ${noteCards.length} 个元素`);
      if (noteCards.length > 0) break;
    }

    for (let i = 0; i < Math.min(noteCards.length, limit); i++) {
      const card = noteCards[i];
      try {
        // 提取标题
        let title = '';
        const titleEl = card.querySelector('.title, [class*="title"]');
        if (titleEl) {
          title = titleEl.textContent.trim();
        }
        // 备选：从卡片整体文本提取
        if (!title) {
          const allText = card.textContent || '';
          // 取较长的文本作为标题
          const lines = allText.split('\n').filter(l => l.trim().length > 5);
          if (lines.length > 0) {
            title = lines[0].trim();
          }
        }

        // 提取链接
        const link = card.tagName === 'A' ? card : card.querySelector('a[href*="/explore/"]');
        const url = link ? link.href : window.location.href;

        // 提取作者
        let author = '';
        const authorEl = card.querySelector('[class*="author"], [class*="name"], .nickname');
        if (authorEl) {
          author = authorEl.textContent.trim();
        }
        if (!author) {
          const authorMatch = card.textContent.match(/@([^\s·\n]+)/);
          if (authorMatch) author = authorMatch[1];
        }

        // 提取点赞数
        let likeCount = 0;
        const allText = card.textContent || '';
        // 匹配数字+万或纯数字（点赞通常在标题下方）
        const likeMatch = allText.match(/(\d+(?:\.\d+)?[万w]?)\s*赞/);
        if (likeMatch) {
          likeCount = parseChineseNumber(likeMatch[1]) || 0;
        }
        // 备选：找心形图标旁边的数字
        if (likeCount === 0) {
          const spans = card.querySelectorAll('span');
          for (const span of spans) {
            const num = parseChineseNumber(span.textContent);
            if (num && num > 10 && num < 10000000) {
              likeCount = num;
              break;
            }
          }
        }

        if (title && title !== '相关搜索') {
          items.push({
            id: `xhs_${Date.now()}_${i}`,
            platform: 'xiaohongshu',
            title: title.slice(0, 200),
            author: author,
            publishTime: new Date().toISOString(),
            likeCount: likeCount,
            commentCount: 0,
            originalUrl: url,
            keyword: keywords[0]
          });
        }
      } catch (e) {
        console.error('[文案采集] 解析笔记卡片失败:', e);
      }
    }

    console.log(`[文案采集] 小红书采集完成: ${items.length} 条`);
    return items;
  }

  // 解析中文数字
  function parseChineseNumber(text) {
    if (!text) return null;
    const match = text.match(/([\d.]+)\s*([万w亿])?/i);
    if (match) {
      let num = parseFloat(match[1]);
      if (match[2]) {
        const unit = match[2].toLowerCase();
        if (unit === '万' || unit === 'w') num *= 10000;
        if (unit === '亿') num *= 100000000;
      }
      return Math.round(num);
    }
    return null;
  }

  // 滚动加载更多内容
  async function scrollToLoad() {
    const maxScrolls = 3;
    for (let i = 0; i < maxScrolls; i++) {
      window.scrollBy(0, window.innerHeight * 0.8);
      await new Promise(r => setTimeout(r, 600));
      console.log(`[文案采集] 滚动 ${i + 1}/${maxScrolls}`);
    }
  }

  // 监听来自popup的消息
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'capture') {
      const { keywords, limit } = request.data;
      console.log(`[文案采集] 收到采集请求: 关键词=${keywords}, 数量=${limit}`);

      (async () => {
        try {
          await scrollToLoad();

          const items = PLATFORM === 'douyin'
            ? await captureDouyin(keywords, limit)
            : await captureXiaohongshu(keywords, limit);

          console.log(`[文案采集] 采集结果:`, items);
          sendResponse({ success: true, items });
        } catch (error) {
          console.error('[文案采集] 采集失败:', error);
          sendResponse({ success: false, error: error.message });
        }
      })();

      return true;
    }
  });

})();
