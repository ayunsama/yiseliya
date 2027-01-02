// 伊瑟利亚 4.0 · IseriaCore核心底座 — 统一远端加载器
// 源路径: github.com/ayunsama/iseria-ui@main/v4/core/iseria-core.bundle.js
const _key = "iseria_v40_core";
const _mirrors = [
  'https://cdn.jsdelivr.net/gh/ayunsama/iseria-ui@main/v4/core/iseria-core.bundle.js',
  'https://fastly.jsdelivr.net/gh/ayunsama/iseria-ui@main/v4/core/iseria-core.bundle.js',
  'https://testingcf.jsdelivr.net/gh/ayunsama/iseria-ui@main/v4/core/iseria-core.bundle.js',
];
async function _run(_code, _src) {
  let _burl = null;
  try {
    _burl = URL.createObjectURL(new Blob([_code], { type: 'text/javascript' }));
    await import(_burl);
    return true;
  } catch (_be) {
    console.warn('[伊瑟利亚4.0] IseriaCore核心底座 ' + _src + ' Blob执行失败, 回退全局:', _be);
    try { (0, eval)(_code); return true; } catch (_e2) { console.error('[伊瑟利亚4.0] IseriaCore核心底座 执行异常:', _e2); return false; }
  } finally {
    if (_burl) { try { URL.revokeObjectURL(_burl); } catch (_re) {} }
  }
}
let _cached = null;
try { _cached = localStorage.getItem(_key); } catch (_e) {}
let _booted = false;
if (_cached) {
  _booted = await _run(_cached, '本地缓存');
  if (!_booted) try { localStorage.removeItem(_key); } catch (_e) {}
}
if (!_booted) {
  let _err;
  for (const _url of _mirrors) {
    try {
      const _r = await fetch(_url + '?t=' + Date.now(), { cache: 'no-store' });
      if (!_r.ok) throw new Error('HTTP ' + _r.status);
      const _code = await _r.text();
      try { localStorage.setItem(_key, _code); } catch (_le) {}
      _booted = await _run(_code, 'CDN');
      if (_booted) break;
    } catch (_e) { _err = _e; }
  }
  if (!_booted && typeof toastr !== 'undefined') {
    toastr.error('IseriaCore核心底座 加载失败：' + (_err?.message || _err), '伊瑟利亚 4.0');
  }
} else {
  (async () => {
    for (const _url of _mirrors) {
      try {
        const _r = await fetch(_url + '?t=' + Date.now(), { cache: 'no-store' });
        if (!_r.ok) continue;
        const _code = await _r.text();
        if (_code && _code !== _cached) {
          try { localStorage.setItem(_key, _code); } catch (_le) {}
          if (typeof toastr !== 'undefined') toastr.info('IseriaCore核心底座 有新版本，刷新页面后生效', '伊瑟利亚 4.0');
        }
        return;
      } catch (_e) {}
    }
  })();
}
