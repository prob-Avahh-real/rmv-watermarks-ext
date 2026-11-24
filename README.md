# 去除视频滚动广告字幕

一个浏览器扩展，自动检测并屏蔽视频播放时的滚动字幕广告。

## 功能

- 自动检测视频播放器内的滚动字幕广告
- 支持 CSS 动画、transform 动画和 marquee 标签
- 通过广告关键词智能识别
- 实时监听动态加载的内容

## 安装

### Chrome / Edge

1. 打开 `chrome://extensions/` 或 `edge://extensions/`
2. 开启"开发者模式"
3. 点击"加载已解压的扩展程序"
4. 选择本文件夹

### Firefox

1. 打开 `about:debugging#/runtime/this-firefox`
2. 点击"临时载入附加组件"
3. 选择 `manifest.json`

### Safari

需要使用 `safari-web-extension-converter` 转换后安装。

## 支持网站

- YouTube
- Bilibili (B站)
- 优酷
- 爱奇艺
- 腾讯视频
- 其他视频网站

## 检测策略

1. **滚动动画检测**：识别 CSS animation、transform、marquee 等滚动效果
2. **位置判断**：检测元素是否在视频播放器附近
3. **关键词匹配**：包含"广告"、"推广"、"限时优惠"等关键词

## 更新日志

### v1.0.0
- 初始版本
- 支持主流视频网站滚动字幕广告屏蔽
