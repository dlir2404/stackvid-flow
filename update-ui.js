/**
 * "A newer version is out" for the popup and the side panel. The background (update.js) checks
 * GitHub Releases at most once a day; this asks for the stored result and, when the release is
 * newer than the installed version, shows where to get it. Clicking the version badge checks now.
 */
(function () {
  const current = chrome.runtime.getManifest().version;
  const header = document.querySelector('.hud-header');
  if (!header) return;

  const box = document.createElement('div');
  box.className = 'sv-update';
  box.hidden = true;
  box.innerHTML = `
    <div class="sv-update-text"><strong>Có bản mới <span data-v></span></strong><span>Đang dùng v${current}. Tải zip, giải nén đè vào thư mục extension rồi bấm Reload ở chrome://extensions.</span></div>
    <a class="btn btn-primary sv-update-btn" target="_blank" rel="noopener">Tải bản mới</a>`;
  header.insertAdjacentElement('afterend', box);

  const newer = (a, b) => {
    const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
    const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
    return false;
  };
  function show(state) {
    const latest = state && state.latest;
    const isNewer = Boolean(latest && newer(latest.version, current));
    box.hidden = !isNewer;
    if (isNewer) {
      box.querySelector('[data-v]').textContent = `v${latest.version}`;
      box.querySelector('a').href = latest.download || latest.url;
    }
    return { isNewer, latest };
  }

  chrome.runtime.sendMessage({ type: 'sv:checkUpdate', force: false }, (res) => show(res && res.state));

  document.querySelectorAll('.version-badge').forEach((badge) => {
    badge.style.cursor = 'pointer';
    badge.title = 'Bấm để kiểm tra bản mới';
    badge.addEventListener('click', () => {
      const label = badge.textContent;
      badge.textContent = 'Đang kiểm tra…';
      chrome.runtime.sendMessage({ type: 'sv:checkUpdate', force: true }, (res) => {
        const { isNewer, latest } = show(res && res.state);
        badge.textContent = isNewer ? `Có v${latest.version}` : latest ? 'Mới nhất' : 'Lỗi kiểm tra';
        setTimeout(() => (badge.textContent = label), 2500);
      });
    });
  });
})();
