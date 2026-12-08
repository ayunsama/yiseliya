// 伊瑟利亚 · 叙事减负自动化脚本 v2.3 — 远程加载器（版本化缓存 + 四镜像容灾）
// 真实代码: github.com/ayunsama/iseria-ui@5f0040a/scripts/叙事减负自动化脚本.js
// v2.3 升级: 新增 @heal 治疗自动化(支持多目标与0HP濒死复苏)、@dmg 归零精准区分我方「濒死昏迷/瞬间死亡」与敌方「已击破」
const _yzVer = '5f0040a';
const _yzKey = 'iseria_cache_叙事减负自动化脚本_' + _yzVer;
const _yzMirrors = [
  'https://cdn.jsdelivr.net/gh/ayunsama/iseria-ui@' + _yzVer + '/scripts/%E5%8F%99%E4%BA%8B%E5%87%8F%E8%B4%9F%E8%87%AA%E5%8A%A8%E5%8C%96%E8%84%9A%E6%9C%AC.js',
  'https://fastly.jsdelivr.net/gh/ayunsama/iseria-ui@' + _yzVer + '/scripts/%E5%8F%99%E4%BA%8B%E5%87%8F%E8%B4%9F%E8%87%AA%E5%8A%A8%E5%8C%96%E8%84%9A%E6%9C%AC.js',
  'https://testingcf.jsdelivr.net/gh/ayunsama/iseria-ui@' + _yzVer + '/scripts/%E5%8F%99%E4%BA%8B%E5%87%8F%E8%B4%9F%E8%87%AA%E5%8A%A8%E5%8C%96%E8%84%9A%E6%9C%AC.js',
  'https://raw.githubusercontent.com/ayunsama/iseria-ui/' + _yzVer + '/scripts/%E5%8F%99%E4%BA%8B%E5%87%8F%E8%B4%9F%E8%87%AA%E5%8A%A8%E5%8C%96%E8%84%9A%E6%9C%AC.js',
];
// 清理旧版缓存键，确保升级即刻生效
try { localStorage.removeItem('iseria_cache_叙事减负自动化脚本'); localStorage.removeItem('iseria_cache_叙事减负自动化脚本_edb8f8c'); } catch (_ce) {}
async function _yzRun(_code, _src) {
  try {
    const _burl = URL.createObjectURL(new Blob([_code], { type: 'text/javascript' }));
    await import(_burl);
    return true;
  } catch (_be) {
    console.warn('[伊瑟利亚外链脚本] ' + _src + ' Blob模块失败, 回退全局执行:', _be);
    try { (0, eval)(_code); return true; } catch (_e2) { return false; }
  }
}
let _yzCached = null;
try { _yzCached = localStorage.getItem(_yzKey); } catch (_e) {}
let _yzBooted = false;
if (_yzCached) {
  _yzBooted = await _yzRun(_yzCached, '本地缓存');
  if (_yzBooted) console.info('[伊瑟利亚外链脚本] 叙事减负自动化脚本 v2.3 缓存启动成功');
  else try { localStorage.removeItem(_yzKey); } catch (_e) {}
}
if (!_yzBooted) {
  let _yzErr;
  for (const _yzUrl of _yzMirrors) {
    try {
      const _r = await fetch(_yzUrl + '?t=' + Date.now(), { cache: 'no-store' });
      if (!_r.ok) throw new Error('HTTP ' + _r.status);
      const _code = await _r.text();
      try { localStorage.setItem(_yzKey, _code); } catch (_le) {}
      _yzBooted = await _yzRun(_code, 'CDN');
      if (_yzBooted) { console.info('[伊瑟利亚外链脚本] 叙事减负自动化脚本 v2.3 加载成功'); break; }
    } catch (_e) { _yzErr = _e; console.warn('[伊瑟利亚外链脚本] 镜像失败:', _yzUrl, _e); }
  }
  if (!_yzBooted && typeof toastr !== 'undefined') toastr.error('叙事减负自动化脚本 外链加载失败：' + (_yzErr?.message || _yzErr), '伊瑟利亚脚本');
}