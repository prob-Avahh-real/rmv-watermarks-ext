// ==UserScript==
// @name         微信朋友圈滑动浏览
// @namespace    http://tampermonkey.net/
// @version      1.0.0
// @description  像刷视频号一样浏览朋友圈，划走不看但保持好友关系
// @author       You
// @match        https://wx.qq.com/*
// @match        https://web.wechat.com/*
// @match        https://web2.wechat.com/*
// @grant        GM_addStyle
// @run-at       document-end
// ==/UserScript==

(function() {
    'use strict';

    // ==================== 配置 ====================
    const CONFIG = {
        debug: false,
        swipeThreshold: 50,      // 滑动触发阈值（像素）
        animationDuration: 300,  // 动画时长（毫秒）
        cardGap: 20,             // 卡片间距
    };

    // ==================== 状态管理 ====================
    const state = {
        isActive: false,         // 滑动模式是否激活
        currentIndex: 0,         // 当前显示的朋友圈索引
        moments: [],             // 缓存的朋友圈数据
        skippedIds: new Set(),   // 本次会话中划走的动态ID
        container: null,         // 滑动容器
        originalList: null,      // 原始朋友圈列表
    };

    // ==================== CSS 样式 ====================
    const SWIPE_CSS = `
        .wms-overlay {
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            z-index: 999999;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }

        .wms-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 12px 20px;
            background: rgba(0,0,0,0.3);
            backdrop-filter: blur(10px);
            border-bottom: 1px solid rgba(255,255,255,0.1);
        }

        .wms-title {
            color: #fff;
            font-size: 16px;
            font-weight: 600;
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .wms-progress {
            color: rgba(255,255,255,0.6);
            font-size: 14px;
        }

        .wms-close-btn {
            background: rgba(255,255,255,0.1);
            border: none;
            color: #fff;
            padding: 8px 16px;
            border-radius: 20px;
            cursor: pointer;
            font-size: 14px;
            transition: all 0.3s ease;
        }

        .wms-close-btn:hover {
            background: rgba(255,255,255,0.2);
        }

        .wms-container {
            flex: 1;
            position: relative;
            overflow: hidden;
            touch-action: none;
        }

        .wms-cards-wrapper {
            position: absolute;
            width: 100%;
            height: 100%;
            transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .wms-card {
            position: absolute;
            width: 90%;
            max-width: 600px;
            left: 50%;
            transform: translateX(-50%);
            background: #fff;
            border-radius: 16px;
            box-shadow: 0 10px 40px rgba(0,0,0,0.3);
            overflow: hidden;
            transition: all 0.3s ease;
            opacity: 0.3;
            pointer-events: none;
        }

        .wms-card.active {
            opacity: 1;
            pointer-events: all;
            transform: translateX(-50%) scale(1);
        }

        .wms-card.prev {
            transform: translateX(-50%) translateY(-120%);
            opacity: 0;
        }

        .wms-card.next {
            transform: translateX(-50%) translateY(120%);
            opacity: 0;
        }

        .wms-card-header {
            display: flex;
            align-items: center;
            padding: 16px;
            border-bottom: 1px solid #f0f0f0;
        }

        .wms-avatar {
            width: 44px;
            height: 44px;
            border-radius: 50%;
            object-fit: cover;
            margin-right: 12px;
            background: #e0e0e0;
        }

        .wms-user-info {
            flex: 1;
        }

        .wms-nickname {
            font-size: 16px;
            font-weight: 600;
            color: #333;
        }

        .wms-time {
            font-size: 12px;
            color: #999;
            margin-top: 2px;
        }

        .wms-content {
            padding: 16px;
            font-size: 15px;
            line-height: 1.6;
            color: #333;
            max-height: 300px;
            overflow-y: auto;
        }

        .wms-media {
            padding: 0 16px 16px;
        }

        .wms-media img {
            max-width: 100%;
            border-radius: 8px;
        }

        .wms-card-footer {
            display: flex;
            align-items: center;
            padding: 12px 16px;
            border-top: 1px solid #f0f0f0;
            gap: 20px;
        }

        .wms-action-btn {
            display: flex;
            align-items: center;
            gap: 6px;
            color: #666;
            font-size: 14px;
            cursor: pointer;
            transition: color 0.2s;
        }

        .wms-action-btn:hover {
            color: #07c160;
        }

        .wms-skip-hint {
            position: fixed;
            bottom: 100px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(0,0,0,0.7);
            color: #fff;
            padding: 10px 20px;
            border-radius: 20px;
            font-size: 14px;
            opacity: 0;
            transition: opacity 0.3s;
            pointer-events: none;
        }

        .wms-skip-hint.show {
            opacity: 1;
        }

        .wms-floating-btn {
            position: fixed;
            bottom: 30px;
            right: 30px;
            width: 56px;
            height: 56px;
            border-radius: 50%;
            background: linear-gradient(135deg, #07c160 0%, #059e4c 100%);
            border: none;
            color: #fff;
            font-size: 24px;
            cursor: pointer;
            box-shadow: 0 4px 15px rgba(7, 193, 96, 0.4);
            transition: all 0.3s ease;
            z-index: 99999;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .wms-floating-btn:hover {
            transform: scale(1.1);
            box-shadow: 0 6px 20px rgba(7, 193, 96, 0.5);
        }

        .wms-floating-btn.active {
            background: linear-gradient(135deg, #ff6b6b 0%, #ee5a5a 100%);
            transform: rotate(45deg);
        }

        .wms-hint-overlay {
            position: fixed;
            bottom: 120px;
            right: 30px;
            background: rgba(0,0,0,0.8);
            color: #fff;
            padding: 12px 16px;
            border-radius: 8px;
            font-size: 13px;
            max-width: 200px;
            opacity: 0;
            transform: translateY(10px);
            transition: all 0.3s ease;
            z-index: 99998;
            pointer-events: none;
        }

        .wms-hint-overlay.show {
            opacity: 1;
            transform: translateY(0);
        }

        .wms-hint-overlay::after {
            content: '';
            position: absolute;
            bottom: -8px;
            right: 24px;
            border-left: 8px solid transparent;
            border-right: 8px solid transparent;
            border-top: 8px solid rgba(0,0,0,0.8);
        }

        @keyframes wms-slideInUp {
            from {
                transform: translateX(-50%) translateY(100%);
                opacity: 0;
            }
            to {
                transform: translateX(-50%) translateY(0);
                opacity: 1;
            }
        }

        @keyframes wms-fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
        }
    `;

    // ==================== 工具函数 ====================
    const log = (...args) => CONFIG.debug && console.log('[WMS]', ...args);

    function waitForElement(selector, timeout = 10000) {
        return new Promise((resolve, reject) => {
            const element = document.querySelector(selector);
            if (element) {
                resolve(element);
                return;
            }

            const observer = new MutationObserver(() => {
                const el = document.querySelector(selector);
                if (el) {
                    observer.disconnect();
                    resolve(el);
                }
            });

            observer.observe(document.body, { childList: true, subtree: true });

            setTimeout(() => {
                observer.disconnect();
                reject(new Error(`Timeout waiting for ${selector}`));
            }, timeout);
        });
    }

    function extractMomentData(element) {
        if (!element) return null;

        try {
            // 提取头像
            const avatarEl = element.querySelector('.avatar img, .msg-avatar img, img.avatar');
            const avatar = avatarEl?.src || '';

            // 提取昵称
            const nicknameEl = element.querySelector('.nickname, .msg-nickname, .username');
            const nickname = nicknameEl?.textContent?.trim() || '未知用户';

            // 提取内容
            const contentEl = element.querySelector('.content, .msg-content, .message-content');
            let content = '';
            if (contentEl) {
                content = contentEl.textContent?.trim() || '';
            }

            // 提取时间
            const timeEl = element.querySelector('.time, .msg-time, .timestamp');
            const time = timeEl?.textContent?.trim() || '';

            // 提取图片
            const images = Array.from(element.querySelectorAll('img'))
                .filter(img => !img.classList.contains('avatar'))
                .map(img => img.src)
                .filter(src => src && !src.includes('data:'));

            // 生成唯一ID
            const id = element.dataset.id || `moment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            element.dataset.id = id;

            return {
                id,
                avatar,
                nickname,
                content,
                time,
                images,
                originalElement: element
            };
        } catch (e) {
            log('提取数据失败:', e);
            return null;
        }
    }

    // ==================== 滑动模式核心逻辑 ====================
    class SwipeMode {
        constructor() {
            this.overlay = null;
            this.cardsWrapper = null;
            this.cards = [];
            this.touchStartY = 0;
            this.touchCurrentY = 0;
            this.isDragging = false;
        }

        init() {
            log('初始化滑动模式');
            this.collectMoments();
            this.createOverlay();
            this.bindEvents();
            this.renderCards();
            this.updateCardPositions();
        }

        collectMoments() {
            // 获取朋友圈列表中的各项
            const selectors = [
                '.moments-item',
                '.message-item',
                '.msg-item',
                '[data-moments]',
                '.moment-card'
            ];

            let elements = [];
            for (const selector of selectors) {
                elements = document.querySelectorAll(selector);
                if (elements.length > 0) {
                    log(`找到 ${elements.length} 条朋友圈 (${selector})`);
                    break;
                }
            }

            // 如果没找到特定类名，尝试从通用列表项中筛选
            if (elements.length === 0) {
                const listItems = document.querySelectorAll('li, .list-item');
                elements = Array.from(listItems).filter(el => {
                    // 筛选包含头像和内容的朋友圈项
                    return el.querySelector('img') && 
                           (el.textContent.length > 10 || el.querySelector('.content'));
                });
                log(`通用筛选找到 ${elements.length} 条`);
            }

            state.moments = Array.from(elements)
                .map(el => extractMomentData(el))
                .filter(data => data !== null);

            log(`成功提取 ${state.moments.length} 条朋友圈数据`);
        }

        createOverlay() {
            // 添加样式
            GM_addStyle(SWIPE_CSS);

            // 创建覆盖层
            this.overlay = document.createElement('div');
            this.overlay.className = 'wms-overlay';
            this.overlay.innerHTML = `
                <div class="wms-header">
                    <div class="wms-title">
                        <span>👆</span>
                        <span>滑动浏览</span>
                    </div>
                    <div class="wms-progress">
                        <span id="wms-current">1</span> / <span id="wms-total">${state.moments.length}</span>
                    </div>
                    <button class="wms-close-btn">退出</button>
                </div>
                <div class="wms-container" id="wms-container">
                    <div class="wms-cards-wrapper" id="wms-cards-wrapper"></div>
                </div>
                <div class="wms-skip-hint" id="wms-skip-hint">已划走，下次仍可见此好友</div>
            `;

            document.body.appendChild(this.overlay);
            this.cardsWrapper = this.overlay.querySelector('#wms-cards-wrapper');

            // 绑定关闭按钮
            this.overlay.querySelector('.wms-close-btn').addEventListener('click', () => {
                this.destroy();
            });
        }

        createCard(moment, index) {
            const card = document.createElement('div');
            card.className = 'wms-card';
            card.dataset.index = index;
            card.dataset.id = moment.id;

            const hasMedia = moment.images.length > 0;
            const mediaHtml = hasMedia
                ? `<div class="wms-media">${moment.images.slice(0, 3).map(src =>
                    `<img src="${src}" alt="朋友圈图片" onerror="this.style.display='none'">`
                ).join('')}</div>`
                : '';

            card.innerHTML = `
                <div class="wms-card-header">
                    <img class="wms-avatar" src="${moment.avatar}" alt="头像" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2244%22 height=%2244%22><rect width=%2244%22 height=%2244%22 fill=%22%23ddd%22/><text x=%2250%%22 y=%2250%%22 text-anchor=%22middle%22 dy=%22.3em%22 fill=%22%23999%22>?</text></svg>'">
                    <div class="wms-user-info">
                        <div class="wms-nickname">${moment.nickname}</div>
                        <div class="wms-time">${moment.time}</div>
                    </div>
                </div>
                <div class="wms-content">${moment.content || '<span style="color:#999">分享了一条内容</span>'}</div>
                ${mediaHtml}
                <div class="wms-card-footer">
                    <div class="wms-action-btn wms-like-btn">
                        <span>❤️</span>
                        <span>赞</span>
                    </div>
                    <div class="wms-action-btn wms-comment-btn">
                        <span>💬</span>
                        <span>评论</span>
                    </div>
                    <div class="wms-action-btn wms-skip-btn" style="margin-left:auto;color:#ff6b6b">
                        <span>⏭️</span>
                        <span>划走</span>
                    </div>
                </div>
            `;

            // 绑定按钮事件
            card.querySelector('.wms-like-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                this.likeMoment(moment);
            });

            card.querySelector('.wms-comment-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                this.commentMoment(moment);
            });

            card.querySelector('.wms-skip-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                this.skipCurrent();
            });

            return card;
        }

        renderCards() {
            this.cardsWrapper.innerHTML = '';
            this.cards = [];

            state.moments.forEach((moment, index) => {
                const card = this.createCard(moment, index);
                this.cardsWrapper.appendChild(card);
                this.cards.push(card);
            });

            log(`渲染了 ${this.cards.length} 张卡片`);
        }

        updateCardPositions() {
            const current = state.currentIndex;

            this.cards.forEach((card, index) => {
                card.classList.remove('active', 'prev', 'next');

                if (index === current) {
                    card.classList.add('active');
                    card.style.transform = 'translateX(-50%) translateY(0) scale(1)';
                    card.style.opacity = '1';
                    card.style.zIndex = '10';
                } else if (index < current) {
                    card.classList.add('prev');
                    card.style.transform = 'translateX(-50%) translateY(-120%) scale(0.8)';
                    card.style.opacity = '0';
                    card.style.zIndex = '1';
                } else {
                    card.classList.add('next');
                    const offset = index - current;
                    card.style.transform = `translateX(-50%) translateY(${offset * 110}%) scale(${1 - offset * 0.1})`;
                    card.style.opacity = offset > 2 ? '0' : `${0.6 - offset * 0.2}`;
                    card.style.zIndex = '5';
                }
            });

            // 更新进度
            const currentEl = document.getElementById('wms-current');
            if (currentEl) {
                currentEl.textContent = Math.min(current + 1, state.moments.length);
            }
        }

        bindEvents() {
            const container = this.overlay.querySelector('.wms-container');

            // 触摸/鼠标事件
            container.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
            container.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
            container.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: false });

            container.addEventListener('mousedown', this.handleMouseDown.bind(this));
            container.addEventListener('mousemove', this.handleMouseMove.bind(this));
            container.addEventListener('mouseup', this.handleMouseUp.bind(this));
            container.addEventListener('mouseleave', this.handleMouseUp.bind(this));

            // 滚轮事件
            container.addEventListener('wheel', this.handleWheel.bind(this), { passive: false });

            // 键盘事件
            document.addEventListener('keydown', this.handleKeydown.bind(this));

            // ESC 关闭
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    this.destroy();
                }
            });
        }

        handleTouchStart(e) {
            this.touchStartY = e.touches[0].clientY;
            this.isDragging = true;
        }

        handleMouseDown(e) {
            this.touchStartY = e.clientY;
            this.isDragging = true;
        }

        handleTouchMove(e) {
            if (!this.isDragging) return;
            e.preventDefault();
            this.touchCurrentY = e.touches[0].clientY;
            this.updateDragPosition();
        }

        handleMouseMove(e) {
            if (!this.isDragging) return;
            this.touchCurrentY = e.clientY;
            this.updateDragPosition();
        }

        updateDragPosition() {
            const deltaY = this.touchCurrentY - this.touchStartY;
            const currentCard = this.cards[state.currentIndex];
            if (currentCard) {
                currentCard.style.transform = `translateX(-50%) translateY(${deltaY}px)`;
            }
        }

        handleTouchEnd(e) {
            if (!this.isDragging) return;
            this.isDragging = false;
            const deltaY = (e.changedTouches?.[0]?.clientY || this.touchCurrentY) - this.touchStartY;
            this.handleSwipe(deltaY);
        }

        handleMouseUp(e) {
            if (!this.isDragging) return;
            this.isDragging = false;
            const deltaY = (e.clientY || this.touchCurrentY) - this.touchStartY;
            this.handleSwipe(deltaY);
        }

        handleSwipe(deltaY) {
            if (Math.abs(deltaY) > CONFIG.swipeThreshold) {
                if (deltaY > 0) {
                    this.prevCard();
                } else {
                    this.nextCard();
                }
            } else {
                // 回弹
                this.updateCardPositions();
            }
        }

        handleWheel(e) {
            e.preventDefault();
            if (e.deltaY > 0) {
                this.nextCard();
            } else {
                this.prevCard();
            }
        }

        handleKeydown(e) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === ' ') {
                e.preventDefault();
                this.nextCard();
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                e.preventDefault();
                this.prevCard();
            } else if (e.key === 's' || e.key === 'S') {
                this.skipCurrent();
            }
        }

        nextCard() {
            if (state.currentIndex < state.moments.length - 1) {
                state.currentIndex++;
                this.updateCardPositions();
            }
        }

        prevCard() {
            if (state.currentIndex > 0) {
                state.currentIndex--;
                this.updateCardPositions();
            }
        }

        skipCurrent() {
            const currentMoment = state.moments[state.currentIndex];
            if (!currentMoment) return;

            // 标记为已跳过（仅本次会话）
            state.skippedIds.add(currentMoment.id);
            log('跳过动态:', currentMoment.nickname, currentMoment.id);

            // 显示提示
            this.showSkipHint();

            // 切换到下一个
            if (state.currentIndex < state.moments.length - 1) {
                state.currentIndex++;
                this.updateCardPositions();
            }
        }

        showSkipHint() {
            const hint = document.getElementById('wms-skip-hint');
            if (hint) {
                hint.classList.add('show');
                setTimeout(() => {
                    hint.classList.remove('show');
                }, 2000);
            }
        }

        likeMoment(moment) {
            log('点赞:', moment.nickname);
            // 触发原有点赞按钮
            const likeBtn = moment.originalElement?.querySelector('.like-btn, .btn-like, [data-like]');
            if (likeBtn) {
                likeBtn.click();
            }
            alert(`已点赞 ${moment.nickname} 的朋友圈`);
        }

        commentMoment(moment) {
            log('评论:', moment.nickname);
            const comment = prompt(`评论 ${moment.nickname} 的朋友圈:`);
            if (comment) {
                // 触发原有评论按钮
                const commentBtn = moment.originalElement?.querySelector('.comment-btn, .btn-comment, [data-comment]');
                if (commentBtn) {
                    commentBtn.click();
                }
                alert(`已评论: ${comment}`);
            }
        }

        destroy() {
            log('退出滑动模式');
            if (this.overlay) {
                this.overlay.remove();
                this.overlay = null;
            }
            state.isActive = false;
        }
    }

    // ==================== 浮动按钮 ====================
    function createFloatingButton() {
        const btn = document.createElement('button');
        btn.className = 'wms-floating-btn';
        btn.innerHTML = '👆';
        btn.title = '点击开启滑动浏览模式';

        // 创建提示
        const hint = document.createElement('div');
        hint.className = 'wms-hint-overlay';
        hint.innerHTML = '开启滑动浏览模式<br>像刷视频号一样看朋友圈<br>按 S 键快速划走';

        document.body.appendChild(btn);
        document.body.appendChild(hint);

        // 显示提示（首次）
        setTimeout(() => {
            hint.classList.add('show');
            setTimeout(() => {
                hint.classList.remove('show');
            }, 5000);
        }, 2000);

        btn.addEventListener('click', () => {
            if (state.isActive) {
                state.swipeMode?.destroy();
                btn.classList.remove('active');
                btn.innerHTML = '👆';
            } else {
                state.isActive = true;
                state.swipeMode = new SwipeMode();
                state.swipeMode.init();
                btn.classList.add('active');
                btn.innerHTML = '✕';
            }
        });

        return btn;
    }

    // ==================== 初始化 ====================
    function init() {
        log('脚本加载');

        // 等待页面加载完成
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
            return;
        }

        // 检查是否在正确的页面
        const isWechatWeb = location.hostname.includes('wechat') || location.hostname.includes('wx.qq');
        if (!isWechatWeb) {
            log('非微信网页版，跳过');
            return;
        }

        // 创建浮动按钮
        createFloatingButton();

        log('初始化完成');
    }

    // 启动
    init();

    // 监听页面变化（单页应用路由变化）
    let lastUrl = location.href;
    new MutationObserver(() => {
        if (location.href !== lastUrl) {
            lastUrl = location.href;
            log('页面变化，重新初始化');
            setTimeout(init, 1000);
        }
    }).observe(document, { subtree: true, childList: true });

})();
