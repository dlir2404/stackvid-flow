/**
 * Update check against GitHub Releases: an unpacked extension does not update itself. Same scheme
 * as threet: at most one anonymous GET a day to api.github.com (jsDelivr when GitHub is
 * unreachable -- some networks send api.github.com to a host without CORS), the result kept in
 * chrome.storage.local under "svUpdate" for the popup to show. No user data is sent.
 */
const UPDATE_REPO = 'dlir2404/stackvid-flow';
const UPDATE_ASSET = 'stackvid-flow'; // release asset: <UPDATE_ASSET>-v<x.y.z>.zip
const UPDATE_RELEASES_API = `https://api.github.com/repos/${UPDATE_REPO}/releases/latest`;
const UPDATE_RELEASES_PAGE = `https://github.com/${UPDATE_REPO}/releases/latest`;
const UPDATE_FALLBACK_API = `https://data.jsdelivr.com/v1/packages/gh/${UPDATE_REPO}/resolved?specifier=latest`;
const UPDATE_CHECK_EVERY_MS = 24 * 60 * 60 * 1000;
const UPDATE_STORAGE_KEY = 'svUpdate';

/** >0 when a is newer than b (numeric x.y.z). */
function compareVersions(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

function releaseFromGitHub(json) {
  const tag = typeof json?.tag_name === 'string' ? json.tag_name : '';
  if (!/^v?\d+\.\d+\.\d+$/.test(tag)) return undefined;
  const version = tag.replace(/^v/, '');
  const zip = (json.assets || []).find((a) => a?.name === `${UPDATE_ASSET}-v${version}.zip`);
  return {
    version,
    url: json.html_url || UPDATE_RELEASES_PAGE,
    download: zip?.browser_download_url || json.html_url || UPDATE_RELEASES_PAGE,
    notes: String(json.body || '').replace(/\*\*Full Changelog\*\*:.*$/im, '').trim().slice(0, 1500),
    publishedAt: json.published_at,
  };
}

function releaseFromVersion(version) {
  const v = String(version).replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(v)) return undefined;
  const base = `https://github.com/${UPDATE_REPO}/releases`;
  return { version: v, url: `${base}/tag/v${v}`, download: `${base}/download/v${v}/${UPDATE_ASSET}-v${v}.zip`, notes: '' };
}

let updateCheckRunning = null;

/** Checks at most once a day (an hour after a failure); `force` checks now. Returns the stored state. */
function checkForUpdate(force) {
  updateCheckRunning =
    updateCheckRunning ||
    (async () => {
      try {
        const stored = (await chrome.storage.local.get(UPDATE_STORAGE_KEY))[UPDATE_STORAGE_KEY];
        const every = stored?.error && !stored?.latest ? UPDATE_CHECK_EVERY_MS / 24 : UPDATE_CHECK_EVERY_MS;
        if (!force && stored && Date.now() - stored.checkedAt < every) return stored;
        const next = { checkedAt: Date.now(), latest: stored?.latest };
        try {
          const r = await fetch(UPDATE_RELEASES_API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          next.latest = releaseFromGitHub(await r.json()) || stored?.latest;
        } catch (e) {
          try {
            const r = await fetch(UPDATE_FALLBACK_API, { cache: 'no-store' });
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            const j = await r.json();
            next.latest = (j.version && releaseFromVersion(j.version)) || stored?.latest;
            next.error = `github: ${e?.message || e} (used jsDelivr)`;
          } catch (e2) {
            next.error = `github: ${e?.message || e}; jsdelivr: ${e2?.message || e2}`;
          }
        }
        await chrome.storage.local.set({ [UPDATE_STORAGE_KEY]: next });
        return next;
      } finally {
        updateCheckRunning = null;
      }
    })();
  return updateCheckRunning;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== 'sv:checkUpdate') return false;
  checkForUpdate(Boolean(msg.force))
    .then((state) => sendResponse({ ok: true, state, current: chrome.runtime.getManifest().version }))
    .catch((e) => sendResponse({ ok: false, error: String(e?.message || e) }));
  return true;
});
chrome.runtime.onStartup.addListener(() => void checkForUpdate(false));
chrome.runtime.onInstalled.addListener(() => void checkForUpdate(true));
