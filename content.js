(function() {
  'use strict';

  let removedCount = 0;

  // // 广告关键词
  // const AD_KEYWORDS = [
  //   '广告', '推广', '赞助', 'ad', 'advertisement', 'sponsored',
  //   'promotion', '点击', '购买', '立即', '限时', '优惠',
  //   '秒杀', '抢购', '热卖', '特价', '折扣', 'VIP', '会员',
  //   '开通', '订阅', '扫码', '二维码', '下载APP', '领券',
  //   '红包', '福利', '免费领', '0元购',
  //   // 赌博类关键词 (len.tv)
  //   '棋牌', '百家乐', '彩票', '博彩', '赌球', '赌场', '德州扑克',
  //   '麻将', '斗地主', '炸金花', '龙虎斗', '骰宝', '轮盘', '老虎机',
  //   '充值', '提现', '返水', '洗码', '代理', '推广员', '邀请码',
  //   '注册送', '首存', '彩金', '红利', '抽水', '保本', '稳赚',
  //   '真人娱乐', '捕鱼', '抢庄牛牛', '电子', '体育',
  //   // 赌博网站域名
  //   '43908.com', '43908', '官网', '网址'
  // ];

  // 视频网站选择器
  const VIDEO_SELECTORS = [
    'video',
    '.video-player',
    '.player-container',
    '[class*="player"]',
    '[id*="player"]',
    '.bilibili-player',
    '.youtube-player',
    '#movie_player',
    '.prism-player',
    // len.tv and similar sites
    '#player',
    '.video-container',
    '[class*="video"]',
    '#video',
    '.dplayer',
    '.plyr',
    '.jwplayer'
  ];

  // 检测元素是否有滚动动画
  function hasScrollAnimation(element) {
    const style = window.getComputedStyle(element);
    const animation = style.animationName || style.webkitAnimationName;
    const transform = style.transform || style.webkitTransform;
    
    // CSS动画
    if (animation && animation !== 'none') {
      const animText = animation.toLowerCase();
      if (animText.includes('scroll') || animText.includes('marquee') || 
          animText.includes('slide') || animText.includes('move')) {
        return true;
      }
    }
    
    // transform动画
    if (transform && (transform.includes('translate') || transform.includes('matrix'))) {
      return true;
    }
    
    // marquee标签
    if (element.tagName.toLowerCase() === 'marquee') {
      return true;
    }
    
    return false;
  }

  // 检测元素是否在视频播放器附近
  function isNearVideoPlayer(element) {
    const videoElements = document.querySelectorAll(VIDEO_SELECTORS.join(','));
    
    for (const video of videoElements) {
      const videoRect = video.getBoundingClientRect();
      const elemRect = element.getBoundingClientRect();
      
      // 检查是否在视频区域内或紧邻视频
      const distance = Math.abs(elemRect.top - videoRect.bottom);
      const isOverlapping = !(elemRect.right < videoRect.left || 
                              elemRect.left > videoRect.right ||
                              elemRect.bottom < videoRect.top || 
                              elemRect.top > videoRect.bottom);
      
      if (isOverlapping || distance < 100) {
        return true;
      }
    }
    
    return false;
  }

  // 检测元素内容是否包含广告关键词
  function hasAdKeywords(element) {
    const text = (element.textContent || '').toLowerCase();
    const html = (element.innerHTML || '').toLowerCase();
    
    return AD_KEYWORDS.some(keyword => 
      text.includes(keyword.toLowerCase()) ||
      html.includes(keyword.toLowerCase())
    );
  }

  // 纯视觉模式检测 - 基于行为和视觉特征，不依赖任何关键词
  function isVisualPatternAd(element, style) {
    if (!element || element.nodeType !== 1) return false;
    
    const rect = element.getBoundingClientRect();
    const text = element.textContent || '';
    const windowHeight = window.innerHeight;
    const windowWidth = window.innerWidth;
    
    // 1. 位置模式：顶部或底部的横向长条
    const isTopBanner = rect.top < 100 && rect.width > rect.height * 3; // 顶部 + 横向
    const isBottomBanner = (windowHeight - rect.bottom) < 100 && rect.width > rect.height * 3; // 底部 + 横向
    
    // 2. 动画检测：元素有滚动动画
    const hasScrollAnim = hasScrollAnimation(element);
    
    // 3. 层级检测：覆盖在视频之上
    const zIndex = parseInt(style.zIndex) || 0;
    const isOverlay = zIndex > 5 || style.position === 'absolute' || style.position === 'fixed';
    
    // 4. 内容模式：混合文字+数字（广告典型特征，非自然语言）
    const hasDigits = /\d{3,}/.test(text); // 3位以上数字
    const hasLetters = /[a-zA-Z]/.test(text); // 英文字母（通常是网址）
    const hasChinese = /[\u4e00-\u9fa5]/.test(text); // 中文字符
    
    // 5. 尺寸模式：细长条（字幕典型尺寸）
    const isNarrowStrip = rect.height < 50 && rect.width > 100 && rect.width < 800;
    
    // 6. 颜色模式：高对比度（白色/黄色/橙色在深色背景上）
    const isHighContrast = style.color && (
      style.color.includes('255') || 
      style.color.includes('yellow') || 
      style.color.includes('orange') ||
      style.color.includes('gold')
    );
    
    // 7. 透明度/背景（半透明浮层）
    const hasTransparency = style.opacity && style.opacity < 1;
    const hasBg = style.backgroundColor && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
    
    // === 判定规则（无需关键词） ===
    
    // 规则A：顶部滚动条 = 横向 + 滚动动画 + 覆盖层
    if (isTopBanner && hasScrollAnim && isOverlay && isNarrowStrip) {
      return true;
    }
    
    // 规则B：底部字幕 = 底部 + 细长条 + 高对比色
    if (isBottomBanner && isNarrowStrip && isHighContrast) {
      return true;
    }
    
    // 规则C：混合内容广告 = 中英混合 + 数字 + 覆盖层
    if (hasChinese && hasLetters && hasDigits && isOverlay && (isTopBanner || isBottomBanner)) {
      return true;
    }
    
    // 规则D：角落广告 = 在角落 + 绝对定位 + 有数字
    const isCorner = (rect.left < 50 || rect.right > windowWidth - 50) && 
                    (rect.top < 50 || rect.bottom > windowHeight - 50);
    if (isCorner && hasDigits && isOverlay) {
      return true;
    }
    
    // 规则E：视频内覆盖层 = 在视频区域 + 高z-index + 细长条 + 有内容
    if (isNearVideoPlayer(element) && isOverlay && isNarrowStrip && text.length > 5) {
      return true;
    }
    
    // 规则F：半透明悬浮广告 = 透明背景 + 覆盖层 + 中英数字混合
    if ((hasTransparency || hasBg) && isOverlay && hasChinese && hasLetters) {
      return true;
    }
    
    return false;
  }

  // 通用字幕广告检测（不依赖硬编码关键词）
  function isGenericSubtitleAd(element, style) {
    if (!element || element.nodeType !== 1) return false;
    
    // 保护：不删除视频元素本身
    const tagName = element.tagName.toLowerCase();
    if (tagName === 'video' || tagName === 'audio' || tagName === 'source' || tagName === 'track') {
      return false;
    }
    
    // 保护：不删除播放器容器（通常包含视频）
    const classAndIdCheck = (element.className || '') + ' ' + (element.id || '');
    if (/player|video|dplayer|plyr|jwplayer|media/i.test(classAndIdCheck)) {
      // 如果是大容器（宽高超过屏幕一半），认为是播放器本身
      const rect = element.getBoundingClientRect();
      if (rect.width > 300 && rect.height > 200) {
        return false;
      }
    }
    
    const text = element.textContent || '';
    const textLength = text.trim().length;
    
    // 太短或太长都不是字幕
    if (textLength === 0 || textLength > 150) return false;
    
    const rect = element.getBoundingClientRect();
    const windowHeight = window.innerHeight;
    const windowWidth = window.innerWidth;
    
    // 特征1：绝对/固定定位 + 在播放器区域内
    const isFloating = style.position === 'absolute' || style.position === 'fixed';
    const zIndex = parseInt(style.zIndex) || 0;
    const isHighLayer = zIndex > 10 || style.zIndex === 'auto';
    
    // 特征2：在屏幕底部或顶部区域（字幕常见位置）
    const isBottomArea = rect.top > (windowHeight * 0.7);
    const isTopArea = rect.top < (windowHeight * 0.25); // 顶部区域
    const isCenterHorizontal = rect.left > (windowWidth * 0.2) && rect.right < (windowWidth * 0.8);
    
    // 特征3：文字样式特征（字幕通常有对比色）
    const hasContrastColor = style.color && (
      style.color.includes('255') || // 白色/亮色
      style.color.includes('yellow') || 
      style.color.includes('gold') ||
      style.color.includes('orange')
    );
    const hasBackground = style.backgroundColor && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
    
    // 特征4：尺寸特征（字幕通常是单行短条）
    const isSubtitleSize = rect.height < 60 && rect.width > 80 && rect.width < 600;
    
    // 特征5：包含网址/链接特征
    const hasUrlPattern = /[a-zA-Z0-9]+\.(com|net|org|tv|cc)/.test(text);
    const hasNumbers = /\d{3,}/.test(text); // 3位以上数字（通常是域名或电话）
    
    // 特征6：类名/ID暗示
    const classAndId = (element.className || '') + ' ' + (element.id || '');
    const looksLikeSubtitle = /subtitle|caption|text|tip|overlay|layer/i.test(classAndId);
    
    // 综合判断：符合多个特征则认为是字幕广告
    let score = 0;
    if (isFloating && isHighLayer) score += 2;
    if (isBottomArea || isTopArea) score += 2; // 顶部或底部都加分
    if (isCenterHorizontal) score += 1;
    if (hasContrastColor) score += 1;
    if (isSubtitleSize) score += 1;
    if (hasUrlPattern || hasNumbers) score += 3;
    if (looksLikeSubtitle) score += 1;
    if (hasBackground) score += 1;
    
    // 检查是否在视频播放器附近（强特征）
    if (isNearVideoPlayer(element)) score += 3;
    
    // 分数 >= 5 且包含数字/网址（广告常见特征）
    if (score >= 5 && (hasUrlPattern || hasNumbers)) {
      return true;
    }
    
    // 分数 >= 7（强视觉特征，即使没有关键词）
    if (score >= 7) {
      return true;
    }
    
    return false;
  }
  
  // 检测是否为滚动广告
  function isScrollingAd(element) {
    if (!element || element.nodeType !== 1) return false;
    
    // 必须是可见元素
    const style = window.getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }
    
    // // 检查滚动动画
    // const hasScrolling = hasScrollAnimation(element);
    
    // // 有滚动动画且在视频附近
    // if (hasScrolling && isNearVideoPlayer(element)) {
    //   return true;
    // }
    
    // // 有滚动动画且包含广告关键词
    // if (hasScrolling && hasAdKeywords(element)) {
    //   return true;
    // }
    
    // // marquee标签（传统跑马灯）且在视频附近
    // if (element.tagName.toLowerCase() === 'marquee' && isNearVideoPlayer(element)) {
    //   return true;
    // }
    
    // // 顶部或底部滚动字幕（白色文字+黄色网址类型）
    // if (hasScrolling && isNearVideoPlayer(element)) {
    //   const text = element.textContent || '';
    //   const rect = element.getBoundingClientRect();
    //   const windowHeight = window.innerHeight;
      
    //   // 在视频顶部或底部区域
    //   const isInSubtitleArea = rect.top < (windowHeight * 0.25) || rect.top > (windowHeight * 0.75);
      
    //   // 包含网址或数字（广告特征）
    //   const hasUrlOrNumbers = /[a-zA-Z0-9]+\.(com|net|org|tv|cc)/.test(text) || /\d{4,}/.test(text);
      
    //   // 文字不太长（字幕特征）
    //   const isShortText = text.length > 10 && text.length < 120;
      
    //   if (isInSubtitleArea && hasUrlOrNumbers && isShortText) {
    //     return true;
    //   }
    // }
    
    // // 绝对定位的赌博广告字幕（len.tv 类型）
    // const position = style.position;
    // if ((position === 'absolute' || position === 'fixed' || position === 'sticky') && hasAdKeywords(element)) {
    //   // 检查是否在视频区域内或屏幕边缘
    //   const rect = element.getBoundingClientRect();
    //   const windowHeight = window.innerHeight;
    //   const windowWidth = window.innerWidth;
      
    //   // 屏幕边缘区域（四个角 + 上下）
    //   const isNearTop = rect.top < 100;
    //   const isNearBottom = (windowHeight - rect.bottom) < 150;
    //   const isNearLeft = rect.left < 100;
    //   const isNearRight = (windowWidth - rect.right) < 100;
      
    //   // 播放器区域检测
    //   const isInPlayer = isNearVideoPlayer(element);
      
    //   // 在播放器内或屏幕边缘
    //   if (isInPlayer || isNearTop || isNearBottom) {
    //     return true;
    //   }
      
    //   // 黄色/金色文字特征（赌博网站常用）
    //   const color = style.color;
    //   const isYellowGold = color.includes('255') && (color.includes('215') || color.includes('200') || color.includes('yellow'));
    //   if (isYellowGold && hasAdKeywords(element)) {
    //     return true;
    //   }
    // }
    
    // // 暴力检测模式 - 屏幕顶部/底部的绝对定位文字层（不依赖关键词）
    // // 复用之前声明的 position 变量
    // if (position === 'absolute' || position === 'fixed' || position === 'sticky') {
    //   const rect = element.getBoundingClientRect();
    //   const windowHeight = window.innerHeight;
    //   const windowWidth = window.innerWidth;
    //   const text = element.textContent || '';
      
    //   // 屏幕关键区域：顶部滚动条区域 + 四个角
    //   const isNearTop = rect.top < 150; // 顶部150px（视频内顶部滚动条）
    //   const isNearBottom = (windowHeight - rect.bottom) < 150; // 底部150px
    //   const isNearLeft = rect.left < 100; // 左边100px
    //   const isNearRight = (windowWidth - rect.right) < 100; // 右边100px
      
    //   // 四个角：左上、右上、左下、右下
    //   const isTopLeft = isNearTop && isNearLeft;
    //   const isTopRight = isNearTop && isNearRight;
    //   const isBottomLeft = isNearBottom && isNearLeft;
    //   const isBottomRight = isNearBottom && isNearRight;
    //   const isCorner = isTopLeft || isTopRight || isBottomLeft || isBottomRight;
      
    //   // 顶部区域（横向长条，常见于滚动字幕）
    //   const isTopBanner = isNearTop && rect.width > 150;
      
    //   // 在屏幕关键区域
    //   const isInCriticalArea = isNearTop || isNearBottom || isCorner || isTopBanner;
      
    //   // 包含网址或数字（强广告特征）
    //   const hasUrl = /[a-zA-Z0-9]+\.(com|net|org|tv|cc|cn)/i.test(text);
    //   const hasLongNumbers = /\d{3,}/.test(text); // 3位以上数字
      
    //   // 文字长度适中（字幕特征）
    //   const isSubtitleLength = text.length > 5 && text.length < 150;
      
    //   // 样式特征：有z-index（覆盖层）、对比色、半透明背景
    //   const zIndex = parseInt(style.zIndex) || 0;
    //   const hasZIndex = style.zIndex !== 'auto' && zIndex > 0;
    //   const isContrastColor = style.color && (
    //     style.color.includes('255') || style.color.includes('yellow') || 
    //     style.color.includes('orange') || style.color.includes('gold') ||
    //     style.color.includes('red') || style.color.includes('lime')
    //   );
    //   const hasBackground = style.backgroundColor && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
    //   const isTransparent = style.opacity && style.opacity !== '1';
      
    //   // 是否在视频播放器附近
    //   const isInPlayer = isNearVideoPlayer(element);
      
    //   // 超宽松判定A：在视频内 + 顶部 + 有网址/数字 = 直接隐藏
    //   if (isInPlayer && isNearTop && (hasUrl || hasLongNumbers) && isSubtitleLength) {
    //     console.log('[暴力检测] 视频顶部字幕:', text.slice(0, 30));
    //     return true;
    //   }
      
    //   // 超宽松判定B：在视频内 + 任何位置 + 黄色/金色文字 + 有网址 = 隐藏
    //   if (isInPlayer && isContrastColor && (hasUrl || hasLongNumbers) && isSubtitleLength) {
    //     console.log('[暴力检测] 视频内黄色字幕:', text.slice(0, 30));
    //     return true;
    //   }
      
    //   // 强力判定C：顶部滚动条（横向长条+网址/数字）
    //   if (isTopBanner && (hasUrl || hasLongNumbers) && isSubtitleLength) {
    //     console.log('[暴力检测] 顶部横幅:', text.slice(0, 30));
    //     return true;
    //   }
      
    //   // 强力判定D：四个角的广告
    //   if (isCorner && (hasUrl || hasLongNumbers) && isSubtitleLength && (hasZIndex || isContrastColor || isTransparent)) {
    //     console.log('[暴力检测] 角落广告:', text.slice(0, 30));
    //     return true;
    //   }
      
    //   // 强力判定E：顶部/底部区域 + 网址/数字 + 样式特征
    //   if (isInCriticalArea && (hasUrl || hasLongNumbers) && isSubtitleLength && (hasZIndex || isContrastColor || hasBackground || isTransparent)) {
    //     console.log('[暴力检测] 关键区域广告:', text.slice(0, 30));
    //     return true;
    //   }
    // }
    
    // // 通用字幕广告检测（不依赖关键词）
    // if (isGenericSubtitleAd(element, style)) {
    //   return true;
    // }

    // 通过几何位置、视觉样式、内容结构和行为特征检测通用字幕广告  
    if (isVisualPatternAd(element, style)) {
      return true;
    }
    
    return false;
  }

  // 移除滚动广告
  function removeScrollingAds() {
    const elements = document.querySelectorAll('*');
    
    elements.forEach(element => {
      // 额外保护：跳过视频元素和播放器容器
      const tagName = element.tagName.toLowerCase();
      if (tagName === 'video' || tagName === 'audio' || tagName === 'source') {
        return;
      }
      
      // 检查元素尺寸，大容器通常是播放器本身
      const rect = element.getBoundingClientRect();
      if (rect.width > 400 && rect.height > 300) {
        return; // 可能是播放器容器，跳过
      }
      
      if (isScrollingAd(element) && !element.hasAttribute('data-ad-removed')) {
        element.style.cssText = 'display: none !important; visibility: hidden !important;';
        element.setAttribute('data-ad-removed', 'true');
        removedCount++;
        console.log('[去除滚动广告] 已移除:', element);
      }
    });
  }

  // MutationObserver 监听动态内容
  function observeMutations() {
    const observer = new MutationObserver((mutations) => {
      let shouldCheck = false;
      
      mutations.forEach(mutation => {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach(node => {
            if (node.nodeType === 1) {
              shouldCheck = true;
            }
          });
        }
        if (mutation.type === 'attributes') {
          if (mutation.attributeName === 'style' || mutation.attributeName === 'class') {
            shouldCheck = true;
          }
        }
      });
      
      if (shouldCheck) {
        removeScrollingAds();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class']
    });
  }

  // 消息监听 - 供popup获取统计
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === 'getStats') {
        sendResponse({removedCount: removedCount});
      }
      return true;
    });
  }

  // 初始化
  function init() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        removeScrollingAds();
        observeMutations();
      });
    } else {
      removeScrollingAds();
      observeMutations();
    }
    
    // 定期检查（处理某些延迟加载）- 提高频率更快捕获
    setInterval(removeScrollingAds, 500);
    
    // 额外的视频播放检测 - 播放开始后加强检查
    document.addEventListener('play', (e) => {
      if (e.target.tagName === 'VIDEO') {
        // 视频开始播放后，密集检查字幕
        let checkCount = 0;
        const intensiveCheck = setInterval(() => {
          removeScrollingAds();
          checkCount++;
          if (checkCount > 20) clearInterval(intensiveCheck); // 10秒后停止密集检查
        }, 500);
      }
    }, true);
  }

  init();
})();
