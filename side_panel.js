/**
 * @file side_panel.js
 * @description The runner's side panel: who it is, what it made today, and its recent work in plain words.
 *
 * (c) 2026 StackVid Automation. Clean-Room Implementation.
 */

document.addEventListener('DOMContentLoaded', () => {
  const L = STACKVID_LABELS;
  const elEmail = document.getElementById('side-account-email');
  const elConnDot = document.getElementById('side-conn-dot');
  const elConnStatus = document.getElementById('side-conn-status');
  const elToday = document.getElementById('side-today');
  const elLogsContainer = document.getElementById('side-logs-container');
  const elTestOutput = document.getElementById('test-output');
  const elShowAll = document.getElementById('side-show-all');
  const elShowRaw = document.getElementById('side-show-raw');

  const btnTestMint = document.getElementById('btn-test-mint');
  const btnReconnect = document.getElementById('btn-side-reconnect');
  const btnClear = document.getElementById('btn-side-clear');

  let lastLogs = [];

  function renderState(state) {
    if (!state) return;
    if (elEmail) {
      elEmail.textContent = state.accountEmail || 'Chưa thấy tab Flow đã đăng nhập';
      elEmail.style.color = state.accountEmail ? '#e4e4e7' : '#a1a1aa';
    }
    if (elConnDot && elConnStatus) {
      const conn = state.connectionState || 'DISCONNECTED';
      elConnStatus.textContent = L.connection(conn);
      elConnDot.className = 'dot';
      elConnDot.classList.add(conn === 'CONNECTED' ? 'dot-online' : conn === 'CONNECTING' ? 'dot-waiting' : 'dot-offline');
    }
    if (elToday) elToday.textContent = L.summary(state.today);
  }

  function renderLogs(logs) {
    lastLogs = logs || [];
    if (!elLogsContainer) return;
    elLogsContainer.innerHTML = L.renderLogs(lastLogs, { showAll: elShowAll?.checked, raw: elShowRaw?.checked });
  }

  elShowAll?.addEventListener('change', () => renderLogs(lastLogs));
  elShowRaw?.addEventListener('change', () => renderLogs(lastLogs));

  chrome.runtime.sendMessage({ action: 'GET_WORKER_STATUS' }, (resp) => {
    if (resp) {
      renderState(resp);
      renderLogs(resp.logs);
    }
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'STATE_UPDATE' && msg.state) renderState(msg.state);
    if (msg.type === 'LOGS_UPDATE' && msg.logs) renderLogs(msg.logs);
  });

  btnReconnect?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'RECONNECT' });
  });

  btnClear?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'CLEAR_LOGS' }, () => renderLogs([]));
  });

  btnTestMint?.addEventListener('click', async () => {
    btnTestMint.disabled = true;
    elTestOutput.textContent = 'Đang xin token trong tab Flow…';

    const tabs = await chrome.tabs.query({ url: ['https://flow.google.com/*', 'https://labs.google/*'] });
    if (!tabs.length) {
      elTestOutput.textContent = 'Không thấy tab Flow nào. Mở flow.google.com và đăng nhập.';
      btnTestMint.disabled = false;
      return;
    }

    chrome.tabs.sendMessage(
      tabs[0].id,
      { action: 'MINT_CAPTCHA', requestId: crypto.randomUUID(), payload: { captchaAction: 'VIDEO_GENERATION' } },
      (response) => {
        btnTestMint.disabled = false;
        if (chrome.runtime.lastError) {
          elTestOutput.textContent = L.explainError(chrome.runtime.lastError.message);
          return;
        }
        if (response?.error) {
          elTestOutput.textContent = `${L.explainError(response.error)}\n(${response.error})`;
        } else if (response?.token) {
          elTestOutput.textContent = `Xin token được (${response.method}, dài ${response.token.length} ký tự).`;
        } else {
          elTestOutput.textContent = 'Tab Flow không trả lời.';
        }
      }
    );
  });
});

// The badge reads the installed version, not a number typed into the HTML.
document.querySelectorAll('.version-badge').forEach((el) => {
  el.textContent = `${el.dataset.versionPrefix || 'v'}${chrome.runtime.getManifest().version}`;
});
