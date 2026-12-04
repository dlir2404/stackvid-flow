/**
 * @file labels.js
 * @description The runner's log in words its owner understands.
 *
 * The log used to print Google's internal RPC ids ("ogiZ0b 200 OK (Full)", "nzlxg ...") and raw
 * error codes ("EXECUTE_NOT_AVAILABLE"). The person reading it owns the machine, not the code:
 * they want to know what was made, whether it worked, and what to do when it did not. The raw log
 * is still kept, behind "Chi tiết kỹ thuật".
 */

/* eslint-disable no-unused-vars */
const STACKVID_LABELS = (() => {
  const ACTIONS = {
    ogiZ0b: 'Tạo ảnh',
    eb1hJf: 'Tạo video',
    YhhmEf: 'Tạo video',
    nprQif: 'Tạo video',
    MZZa6b: 'Tạo video',
    jIps6: 'Sửa video',
    SPrCad: 'Làm nét ảnh',
    maseQ: 'Tải ảnh lên Flow',
    UPLOAD_VIDEO: 'Tải video lên Flow',
    jHPbke: 'Tạo project trên Flow',
    jwpduf: 'Hỏi tiến độ video',
    as29s: 'Lấy link ảnh/video',
    nzlxg: 'Kiểm tra credit Google',
    UpteDb: 'Đọc danh sách project',
    Zzl0ze: 'Đọc media của project',
    iVqlKd: 'Đăng ký video',
    ngNC2: 'Mở công cụ Flow',
    SYS: 'Kết nối',
    IDENT: 'Tài khoản Google',
    TAB: 'Tab Flow',
  };

  /** Things the runner does on its own every minute or while waiting: noise unless debugging. */
  const BACKGROUND = new Set(['jwpduf', 'as29s', 'nzlxg', 'UpteDb', 'Zzl0ze', 'ngNC2', 'iVqlKd']);

  const MAKES_IMAGE = new Set(['ogiZ0b']);
  const MAKES_VIDEO = new Set(['eb1hJf', 'YhhmEf', 'nprQif', 'MZZa6b', 'jIps6']);

  /** An error code as one sentence: what happened and, where there is one, what to do. */
  function explainError(raw) {
    const m = String(raw || '');
    if (/PRISTINE_NOT_CAPTURED|EXECUTE_NOT_AVAILABLE|GRECAPTCHA_NOT_AVAILABLE|CAPTCHA_GUARD_NOT_INITIALIZED|WIDGET_EXECUTE_TIMEOUT|render_threw|render_error|TOKEN_MINT|CAPTCHA_MINT_FAILED/i.test(m))
      return 'Tab Flow chưa sẵn sàng (đã tự tải lại một lần). Mở tab Flow, tải lại trang rồi thử lại.';
    if (/Receiving end does not exist|UNABLE_TO_ACQUIRE_FLOW_TAB/i.test(m))
      return 'Không thấy tab Flow. Mở flow.google.com và đăng nhập.';
    if (/NO_AT_CSRF_TOKEN_FOUND/i.test(m)) return 'Tab Flow chưa đăng nhập Google. Đăng nhập rồi tải lại tab.';
    if (/UNUSUAL_ACTIVITY|captcha/i.test(m)) return 'Google từ chối vì nghi hoạt động bất thường. Mở tab Flow, tự tạo thử một video bằng tay; nếu vẫn bị chặn thì đợi vài giờ.';
    if (/PROMINENT_PEOPLE/i.test(m)) return 'Google từ chối vì hình giống người nổi tiếng. Đổi khung hình của cảnh.';
    if (/UNSAFE|SAFETY|POLICY|FILTER/i.test(m)) return 'Google từ chối nội dung. Sửa mô tả của cảnh.';
    if (/RESOURCE_EXHAUSTED|quota|credit/i.test(m)) return 'Tài khoản Google hết credit hoặc chạm giới hạn.';
    if (/VIDEO_GENERATION_TIMED_OUT/i.test(m)) return 'Google làm video quá lâu và tự huỷ. Thử lại cảnh này; nếu lỗi lặp lại thì đổi khung hình hoặc mô tả.';
    if (/timeout|timed out/i.test(m)) return 'Google trả lời quá lâu. Việc này sẽ được thử lại.';
    if (/HTTP 5\d\d|502|503/i.test(m)) return 'Google đang lỗi tạm thời. Việc này sẽ được thử lại.';
    const code = m.match(/PUBLIC_ERROR_[A-Z_]+/);
    if (code) return `Google từ chối (${code[0].replace('PUBLIC_ERROR_', '').toLowerCase().replace(/_/g, ' ')}).`;
    return `Lỗi: ${m.slice(0, 120)}`;
  }

  /** One log entry as the person reads it: { action, text, tone, background }. */
  function describe(log) {
    const action = ACTIONS[log.type] || log.type;
    const background = BACKGROUND.has(log.type);
    if (log.message === 'VIDEO_QUEUED') return { action, text: 'đã gửi, đang chờ Google…', tone: 'running', background: false };
    if (/^VIDEO_POLL \d+$/.test(log.message || '')) return { action, text: `đang kiểm tra trạng thái video · lần ${log.message.split(' ')[1]}`, tone: 'running', background: false };
    if (log.message === 'VIDEO_DONE') return { action, text: 'xong', tone: 'ok', background: false };
    if (log.status === 'RUNNING') return { action, text: 'đang chạy…', tone: 'running', background };
    // A failed poll or link read is shown on its video's own line; the poll line itself stays hidden.
    if (log.status === 'FAILED') return { action, text: explainError(log.message), tone: 'failed', background };
    if (log.type === 'SYS') return { action, text: 'Đã kết nối với StackVid', tone: 'ok', background: false };
    if (log.type === 'IDENT') return { action, text: log.message.replace(/^Identified profile account:\s*/, ''), tone: 'ok', background: false };
    if (log.type === 'TAB') return { action, text: log.message, tone: log.status === 'SUCCESS' ? 'ok' : 'running', background: false };
    // A video request only starts the render; Google takes a minute or two to finish it.
    if (log.status === 'SUCCESS') return { action, text: 'xong', tone: 'ok', background };
    return { action, text: log.message, tone: '', background };
  }

  /** "Hôm nay: 12 ảnh, 5 video · 1 lỗi" from the day's counts the worker keeps. */
  function summary(day) {
    if (!day) return 'Chưa làm gì hôm nay.';
    const parts = [`${day.images || 0} ảnh`, `${day.videos || 0} video`];
    const tail = day.errors ? ` · ${day.errors} lỗi` : '';
    return `Hôm nay: ${parts.join(', ')}${tail}`;
  }

  function connection(state) {
    if (state === 'CONNECTED') return 'Đã kết nối';
    if (state === 'CONNECTING') return 'Đang kết nối…';
    return 'Mất kết nối';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /** The log list as HTML: human lines, background chatter hidden unless `showAll`. */
  function renderLogs(logs, { showAll = false, raw = false } = {}) {
    if (!logs || !logs.length) return '<div class="log-empty">Chưa có việc nào.</div>';
    const rows = logs
      .map((log) => {
        if (raw) {
          return `<div class="log-entry"><span class="log-time">${escapeHtml(log.time)}</span><span class="log-type">${escapeHtml(log.type)}</span><span class="log-msg ${escapeHtml(log.status || '')}">${escapeHtml(log.message)}</span></div>`;
        }
        const d = describe(log);
        if (d.background && !showAll) return '';
        return `<div class="log-entry"><span class="log-time">${escapeHtml(log.time)}</span><span class="log-action">${escapeHtml(d.action)}</span><span class="log-msg tone-${d.tone}">${escapeHtml(d.text)}</span></div>`;
      })
      .filter(Boolean)
      .join('');
    return rows || '<div class="log-empty">Chưa có ảnh hay video nào được tạo. Việc chạy nền đang ẩn.</div>';
  }

  return { ACTIONS, MAKES_IMAGE, MAKES_VIDEO, describe, explainError, summary, connection, renderLogs, escapeHtml };
})();
