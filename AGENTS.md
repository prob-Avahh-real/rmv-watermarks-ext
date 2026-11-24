# rmv-watermarks（实验扩展）

桌面浏览器扩展实验项目（Manifest V3 + Firefox 清单），自动识别并屏蔽网页视频播放器内的滚动字幕广告。

## 用途与 Target 判定

| 平台 | 需要? | 方式 |
|------|-------|------|
| 移动端 | 不适用 | 桌面 Chrome / Edge / Firefox WebExtension |
| 智能硬件 | 不适用 | 网页视频 DOM 过滤扩展，无穿戴硬件交互 |

## 命令

```bash
node --check content.js
node --check popup.js
python3 -m json.tool manifest.json > /dev/null
```

## Harness / Loop（助手）

- 遵循根 `/Users/skat/AGENTS.md`：**Harness Engineering** + **Loop Engineering**
- 实验期扩展：当前尚无自动化单测（诚实保留 `no test sensor` 缺口），后续演进先补 DOM 规则单测

## 验证环 / Done

```bash
node --check content.js && node --check popup.js
```

**Done 示例**：脚本语法与 `manifest.json` 合法，加载未打包扩展后可正常拦截滚动字幕节点。
