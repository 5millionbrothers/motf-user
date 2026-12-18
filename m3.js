/* 모티프 모바일 v3 (2026-12-18)
   휴대폰 화면(699px 이하)에서만 동작합니다. PC 화면에는 아무것도 하지 않습니다.
   기존 버튼·폼·로직은 그대로 두고, 화면 틀(헤더·하단 탭·페이지 배치)을 v3 시안에 맞게 바꿉니다.
   새로 만든 버튼은 숨겨둔 기존 버튼을 그대로 누르는 방식이라 기능은 원래 코드가 처리합니다. */
(() => {
  if (window.__m3) return;
  window.__m3 = true;
  const mq = matchMedia('(max-width: 699px)');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SVG = {
    back: '<path d="m15 5-7 7 7 7"/>',
    right: '<path d="m9 5 7 7-7 7"/>',
    down: '<path d="m5 9 7 7 7-7"/>',
    cart: '<path d="M3 4h2l2.4 11h11l2-8H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
    share: '<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v7h14v-7"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    bed: '<path d="M3 18V7"/><path d="M3 14h18v4"/><path d="M21 14v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/>',
    pick: '<path d="M4 7h16l-1.5 12h-13z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M16 13h2"/><path d="M3 9h18"/>',
    game: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v5M4.5 12.5h5"/><circle cx="16" cy="11" r="1"/><circle cx="18" cy="14" r="1"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.6 3.6-5.5 6.5-5.5s5.5 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18.5 14.8c1.5.8 2.5 2.6 3 5.2"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    mark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  };
  const ic = (n, s = 20, w = 1.9) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[n]}</svg>`;
  window.m3 = { $, $$, esc, ic, mq };

  // 화면 종류: 탭 화면(헤더에 화면 이름) / 하위 화면(헤더에 뒤로가기 + 제목)
  const TAB = { home: '', stays: '숙소', market: '장보기', community: '커뮤니티', myMt: '내 MT', mypage: '마이페이지', events: 'MOriginal' };
  const SUB = {
    stayDetail: '', roomDetail: '', productDetail: '', storeDetail: '매장 정보', booking: '예약하기', cart: '장바구니', payment: '결제',
    paymentResult: '결제 결과', recreation: '레크레이션', activityDetail: '레크레이션', boardDetail: '게시판', postDetail: '게시글', chat: '채팅',
    myUsage: '이용 내역·포인트', myAccount: '계정', myGuide: '이용안내', review: '리뷰 쓰기', businessInfo: '사업자 정보', partnerInquiry: '신규입점문의',
    feedback: '유저 건의사항', terms: '이용약관', privacy: '개인정보 처리방침', refundPolicy: '환불 및 취소 규정', eventDetail: 'MOriginal', complete: '완료', organizations: '우리 단체', budgetPreview: '예산 파일',
  };
  // 자체 하단 버튼 바가 있는 화면은 하단 탭을 숨긴다
  const NO_TABBAR = ['stayDetail', 'roomDetail', 'productDetail', 'booking', 'cart', 'payment', 'chat', 'review'];
  const activeView = () => $('main > .view.active') || $$('main > .view').find((v) => !v.hidden && getComputedStyle(v).display !== 'none');

  function headerSetup(id) {
    const header = $('header.site-header'); if (!header) return;
    let back = $(':scope > .m3-back', header), title = $(':scope > .m3-title', header);
    if (!back) {
      back = document.createElement('button'); back.type = 'button'; back.className = 'm3-back'; back.setAttribute('aria-label', '뒤로'); back.innerHTML = ic('back', 22, 2);
      back.addEventListener('click', () => {
        const v = activeView();
        const b = v && $$(':scope > [data-history-back], :scope > .back-btn, :scope > .mp-back, :scope .mt-directory-back, :scope .mp-chat-back', v).find((x) => x.offsetParent !== null || x.classList.contains('m3-hide'));
        if (b) b.click(); else history.back();
      });
      header.prepend(back);
    }
    if (!title) { title = document.createElement('h1'); title.className = 'm3-title'; header.insertBefore(title, back.nextSibling); }
    let t = '';
    if (id in TAB) t = TAB[id];
    else if (id in SUB) t = SUB[id];
    if (id === 'boardDetail') t = $('#boardDetailHeader h1, #boardDetailHeader h2')?.textContent.trim() || '게시판';
    if (id === 'chat' && document.body.classList.contains('m3-chat-room')) t = $('#chat .chat-room-header strong, #chat .chat-room-header h2')?.textContent.trim() || '채팅';
    if (title.textContent !== t) title.textContent = t;
    // 머리 제목과 같은 본문 큰 제목은 한 번만 보이게
    const v = activeView();
    if (v && t) $$(':scope > .page-heading h1, :scope > .view-title h1, :scope > .page-heading > div > h1', v).forEach((h) => {
      const dup = h.textContent.trim() === t;
      if (h.classList.contains('m3-dup') !== dup) h.classList.toggle('m3-dup', dup);
    });
  }

  function route() {
    const on = mq.matches;
    document.body.classList.toggle('m3', on);
    if (!on) return;
    const v = activeView(); const id = v?.id || '';
    const body = document.body;
    const prev = body.dataset.m3Route;
    if (prev !== id) {
      if (prev) body.classList.remove('m3-r-' + prev);
      body.classList.add('m3-r-' + id);
      body.dataset.m3Route = id;
    }
    body.classList.toggle('m3-tab', id in TAB);
    body.classList.toggle('m3-sub', !(id in TAB));
    body.classList.toggle('m3-home', id === 'home');
    body.classList.toggle('m3-notab', NO_TABBAR.includes(id));
    body.classList.toggle('m3-chat-room', id === 'chat' && !!v?.classList.contains('mp-chat-room'));
    headerSetup(id);
  }

  // 페이지별 모듈이 등록하는 함수들 (m3-pages.js)
  const hooks = [];
  window.m3.on = (fn) => hooks.push(fn);
  let queued = false;
  function runAll() {
    queued = false;
    try { route(); } catch (e) { console.error('[m3]', e); }
    if (!mq.matches) return;
    const id = document.body.dataset.m3Route;
    hooks.forEach((fn) => { try { fn(id); } catch (e) { console.error('[m3]', e); } });
  }
  const soon = () => { if (queued) return; queued = true; requestAnimationFrame(runAll); };
  window.m3.soon = soon;
  function start() {
    runAll();
    new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    window.addEventListener('motf:routechange', soon);
    window.addEventListener('popstate', soon);
    window.addEventListener('motf:auth-ready', soon);
    mq.addEventListener('change', () => { if (!mq.matches) { try { window.m3.restore?.(); } catch (e) {} } soon(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
