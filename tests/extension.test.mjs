import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Chrome MV3 and Firefox MV2 manifests reference existing content scripts, popup, and icons', () => {
  const mv3 = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const mv2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest-firefox.json'), 'utf8'));

  assert.equal(mv3.manifest_version, 3);
  assert.equal(mv2.manifest_version, 2);
  assert.equal(mv3.action.default_popup, 'popup.html');
  assert.equal(mv2.browser_action.default_popup, 'popup.html');

  for (const rel of [
    'popup.html',
    'popup.js',
    'content.js',
    'styles.css',
    'icons/icon16.png',
    'icons/icon48.png',
    'icons/icon128.png',
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `missing extension asset ${rel}`);
  }
});

test('watermark/scrolling-banner detector flags floating scroll banners while protecting video elements', () => {
  const contentSrc = fs.readFileSync(path.join(ROOT, 'content.js'), 'utf8');
  // Expose internal detector functions before the closing IIFE invocation
  const instrumented = contentSrc.replace(
    /\}\)\(\);\s*$/,
    'globalThis.__detectors = { hasScrollAnimation, isVisualPatternAd, isGenericSubtitleAd };\n})();'
  );

  const mockVideo = {
    nodeType: 1,
    tagName: 'VIDEO',
    className: 'video-player',
    id: 'player',
    textContent: '',
    getBoundingClientRect: () => ({ top: 100, bottom: 500, left: 100, right: 900, width: 800, height: 400 }),
  };

  const sandbox = {
    window: {
      innerWidth: 1280,
      innerHeight: 720,
      getComputedStyle: (el) => el._style || {},
      addEventListener: () => {},
    },
    document: {
      readyState: 'complete',
      body: { nodeType: 1 },
      documentElement: { nodeType: 1 },
      querySelectorAll: () => [mockVideo],
      addEventListener: () => {},
    },
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    chrome: { runtime: { onMessage: { addListener: () => {} } } },
    setInterval: () => 1,
    setTimeout: () => 1,
    clearInterval: () => {},
    clearTimeout: () => {},
    console: { log: () => {}, warn: () => {} },
    parseInt,
    Math,
  };
  vm.createContext(sandbox);
  vm.runInContext(instrumented, sandbox, { filename: 'content.js' });

  const { hasScrollAnimation, isVisualPatternAd, isGenericSubtitleAd } = sandbox.__detectors;

  // 1. Protect actual <video> element from removal
  assert.equal(
    isGenericSubtitleAd(mockVideo, { position: 'absolute', zIndex: '999', color: 'rgb(255,255,0)' }),
    false
  );

  // 2. Marquee / CSS scroll animation detected
  const marqueeBanner = {
    nodeType: 1,
    tagName: 'DIV',
    className: 'ad-overlay',
    id: '',
    textContent: '限时活动访问 example999.com 领福利',
    _style: {
      animationName: 'marquee-scroll',
      position: 'absolute',
      zIndex: '20',
      color: 'rgb(255, 255, 0)',
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    getBoundingClientRect: () => ({ top: 20, bottom: 50, left: 200, right: 700, width: 500, height: 30 }),
  };
  assert.equal(hasScrollAnimation(marqueeBanner), true);
  assert.equal(isVisualPatternAd(marqueeBanner, marqueeBanner._style), true);
});
