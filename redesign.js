/* moTF 리디자인 보조 스크립트 (2026-12)
   - 기존 기능·이벤트는 건드리지 않고, 화면 구성만 시안에 맞게 다듬는다.
   - 1) 가독성 보정: 너무 작거나 연한 글자를 최소 기준까지 올린다.
   - 2) 헤더·홈·카드 등 시안 구성 요소를 덧붙인다(기존 버튼은 그대로 재사용). */
(function motfRedesign() {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ready = (fn) => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn();

  /* ---------- 1) 가독성 보정 ---------- */
  const MIN_FONT = 12.5;        // 이보다 작은 글자는 올림
  const MIN_CONTRAST = 4.6;     // WCAG AA 이상
  const SUB = [74, 80, 70];     // #4a5046
  const parse = (c) => { const m = c && c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  function backgroundOf(el) {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && !/gradient/.test(cs.backgroundImage)) return null; // 사진 위 글자는 손대지 않음
      const bg = parse(cs.backgroundColor);
      if (bg && bg.a > .6) return bg;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  }
  function hasOwnText(el) { for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return true; return false; }
  const SKIP = new Set(['SCRIPT', 'STYLE', 'svg', 'SVG', 'OPTION', 'IMG', 'INPUT', 'SELECT', 'TEXTAREA']);
  function fixReadability(root) {
    const els = root.nodeType === 1 ? [root, ...root.querySelectorAll('*')] : [];
    for (const el of els) {
      if (SKIP.has(el.tagName) || el.closest('[data-rd-keep],#homeLocalBanner,.home-promo,.stay-photo-layout,.motf-loading-overlay,.leaflet-container,.flatpickr-calendar')) continue;
      if (!hasOwnText(el) || el.dataset.rdFixed === '1') continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      el.dataset.rdFixed = '1';
      const size = parseFloat(cs.fontSize);
      if (size && size < MIN_FONT) { el.style.setProperty('font-size', MIN_FONT + 'px', 'important'); if (el.textContent.trim().length < 14) el.style.setProperty('white-space', 'nowrap'); }
      const fg = parse(cs.color); if (!fg || fg.a < .2) continue;
      if (lum(fg) > .8) continue; // 밝은 글자는 어두운 배경(사진 등)을 전제로 한 것이므로 그대로 둠
      const bg = backgroundOf(el); if (!bg) continue;
      const solidFg = fg.a < 1 ? { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) } : fg;
      if (contrast(solidFg, bg) >= MIN_CONTRAST) continue;
      const dark = lum(bg) < .35;
      if (dark) el.style.setProperty('color', '#ffffff', 'important');
      else {
        // 초록 계열 글자는 진한 올리브, 나머지는 진한 회색으로
        const greenish = solidFg.g > solidFg.r + 8 && solidFg.g > solidFg.b + 4;
        const target = greenish ? [58, 74, 47] : SUB;
        const t = { r: target[0], g: target[1], b: target[2] };
        el.style.setProperty('color', contrast(t, bg) >= MIN_CONTRAST ? `rgb(${target})` : '#1a1d18', 'important');
      }
    }
  }
  let pending = new Set(), scheduled = false;
  function queue(node) {
    if (node.nodeType !== 1) node = node.parentElement;
    if (!node) return;
    pending.add(node);
    if (!scheduled) { scheduled = true; requestAnimationFrame(() => { scheduled = false; const list = [...pending]; pending = new Set(); list.forEach((n) => n.isConnected && fixReadability(n)); decorateSoon(); }); }
  }
  // 텍스트가 바뀌면 다시 검사할 수 있게 표시를 지운다
  function observe() {
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'characterData') { const p = r.target.parentElement; if (p) { delete p.dataset.rdFixed; queue(p); } continue; }
        if (r.type === 'attributes') { if (r.target.dataset) delete r.target.dataset.rdFixed; queue(r.target); continue; }
        r.addedNodes.forEach(queue);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'title'] });
    queue(document.body);
  }

  /* ---------- 2) 헤더 ---------- */
  function enhanceHeader() {
    const header = $('.site-header'); if (!header) return;
    const brand = $('.brand', header);
    if (brand && !$('.rd-wordmark', brand)) brand.insertAdjacentHTML('beforeend', '<span class="rd-wordmark">모티프</span>');
    // 메뉴 순서: 숙소 · 장보기 · 내 MT · 커뮤니티 · MOriginal (기존 버튼을 옮기기만 함)
    const nav = $('.site-nav', header);
    if (nav && !nav.dataset.rdOrdered) {
      const order = ['stays', 'market', 'myMt', 'community', 'events'];
      order.forEach((route) => { const b = $(`.nav-link[data-route="${route}"]`, nav); if (b) nav.appendChild(b); });
      nav.dataset.rdOrdered = '1';
    }
    const actions = $('.header-actions', header);
    if (actions && !$('.rd-org-link', actions)) {
      const org = document.createElement('button');
      org.type = 'button'; org.className = 'rd-org-link'; org.dataset.route = 'organizations'; org.textContent = '단체 관리';
      actions.prepend(org);
    }
    if (actions && !$('.rd-cart-link', actions)) {
      const chat = $('.icon-nav[data-route="chat"]', actions);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'nav-link icon-nav icon-button rd-cart-link'; b.dataset.route = 'cart'; b.setAttribute('aria-label', '장바구니');
      b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 5h2l2 11h11l2-8H7"/><circle cx="9" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg><span class="rd-badge" hidden>0</span>';
      chat ? chat.before(b) : actions.appendChild(b);
    }
    const badge = actions && $('.rd-cart-link .rd-badge', actions);
    if (badge) { const n = String(cartInfo().count); if (badge.textContent !== n) badge.textContent = n; const h = n === '0'; if (badge.hidden !== h) badge.hidden = h; }
    const account = actions && $('.icon-nav[data-route="mypage"]', actions);
    if (account) {
      if (!account.classList.contains('rd-account')) account.classList.add('rd-account');
      let label = $('.rd-account-label', account);
      if (!label) { label = document.createElement('span'); label.className = 'rd-account-label'; account.appendChild(label); }
      const text = (account.getAttribute('title') || '').includes('마이페이지') ? '마이페이지' : '로그인';
      if (label.textContent !== text) label.textContent = text;
    }
  }

  /* ---------- 3) 홈 ---------- */
  const go = (route) => { if (typeof window.motfNavigate === 'function') window.motfNavigate(route); else { const b = document.createElement('button'); b.dataset.route = route; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); } };
  function setSub(holder, text) {
    if (!holder) return; let p = $('.rd-sub', holder);
    if (!p) { p = document.createElement('p'); p.className = 'rd-sub'; holder.appendChild(p); }
    if (p.textContent !== text) p.textContent = text;
  }
  function enhanceHome() {
    const home = $('#home'); if (!home) return;
    const submit = $('.home-search-bar button[type=submit]', home);
    if (submit && !$('.rd-label', submit)) submit.insertAdjacentHTML('beforeend', '<span class="rd-label">숙소 찾기</span>');
    const editorial = $('#homeLocalBanner .home-editorial', home);
    if (editorial && !$('.rd-shortcuts', editorial)) {
      editorial.classList.add('rd-has-shortcuts');
      editorial.insertAdjacentHTML('beforeend', `<div class="rd-shortcuts">
        <button type="button" class="rd-shortcut budget" data-rd-scroll="home-calculator"><span class="rd-k">예산 계산기</span><span class="rd-t">우리 MT, 1인당 얼마면 될까요?</span><span class="rd-go">계산해보기 ›</span></button>
        <button type="button" class="rd-shortcut market" data-route="market"><span class="rd-k">MT 장보기</span><span class="rd-t">고기부터 음료까지 공판장 픽업</span><span class="rd-go">장보기 ›</span></button></div>`);
    }
    // 리뷰가 없는 숙소는 '새 숙소'로, 상품 카드의 빈 별점은 감춤
    $$('.desktop-home-review', home).forEach((btn) => {
      const span = $('span', btn); if (!span || btn.dataset.rdReview === span.textContent) return;
      const empty = /\(0\)\s*$/.test(span.textContent.trim());
      btn.classList.toggle('rd-empty', empty);
      if (empty && btn.closest('.home-stay-card')) { btn.classList.add('rd-new'); span.innerHTML = '<b>새 숙소</b>첫 리뷰를 기다리고 있어요'; }
      btn.dataset.rdReview = span.textContent;
    });
    // 섹션 부제: 인원·날짜 기준 / 픽업 안내
    const mpill = $('.home-mobile-search', home);
    const mDates = (mpill && $('[data-value="dates"]', mpill)?.textContent.split('/').map((t) => t.trim())) || [];
    const people = num($('.home-search-bar input[type=number]', home)?.value) || num(mpill && $('[data-value="people"]', mpill)?.textContent);
    const inDate = $$('.home-search-bar input[type=date]', home)[0]?.value || mDates[0], outDate = $$('.home-search-bar input[type=date]', home)[1]?.value || mDates[1];
    const dayName = (d) => '일월화수목금토'[new Date(d + 'T12:00:00').getDay()];
    const nights = inDate && outDate && outDate > inDate ? Math.round((new Date(outDate + 'T12:00:00') - new Date(inDate + 'T12:00:00')) / 864e5) : 1;
    const staySub = `${people ? people + '명 · ' : ''}${inDate ? `${Number(inDate.slice(5, 7))}.${Number(inDate.slice(8, 10))}(${dayName(inDate)}) ` : ''}${nights}박 기준 금액이에요`;
    setSub($('#home-stays .home-section-top > div', home), staySub);
    setSub($('#home-market .home-section-top > div', home), '대성 공판장 · 매장 픽업 · 숙소 배송 문의');
    const market = $('#home-market', home);
    if (market && !$('.rd-home-cats', market)) {
      const top = $('.home-section-top', market);
      const cats = ['정육', '주류', '음료', '과자·안주', '즉석밥', '라면', '숙취해소', '일회용품'];
      top && top.insertAdjacentHTML('afterend', `<div class="rd-home-cats" aria-label="장보기 분류">${cats.map((c) => `<button type="button" data-rd-category="${c}">${c}</button>`).join('')}</div>`);
    }
  }
  const budgetWide = window.matchMedia('(min-width: 861px)');
  function enhanceBudget() {
    const calc = $('#home .planning-calculator'); if (!calc || !budgetWide.matches) return;
    const machine = $(':scope > .machine', calc); if (!machine || $(':scope > .rd-budget', calc)) return;
    const pick = (sel) => $(sel, machine);
    const head = pick('.headcount-control'), range = pick('.range-wrap'), dates = pick('.kit-date'), keys = pick('.kit-functions'), screen = pick('.kit-screen'), budget = pick('.kit-budget-group');
    if (!head || !screen || !budget) return;
    const box = document.createElement('div'); box.className = 'rd-budget';
    box.innerHTML = '<div class="rd-b-left"></div><div class="rd-b-right"></div>';
    const left = box.firstElementChild, right = box.lastElementChild;
    const top = $(':scope > .section-top', calc), project = $(':scope > .calculator-project', calc);
    if (top) left.appendChild(top);
    left.insertAdjacentHTML('beforeend', '<p class="rd-b-desc">인원과 전체 예산을 넣으면 숙소·장보기·이동 비용을 나눠 보여드려요.</p>');
    const tiles = document.createElement('div'); tiles.className = 'rd-b-tiles'; tiles.append(head); if (dates) tiles.append(dates);
    left.append(tiles); if (range) left.append(range); left.append(budget); if (keys) left.append(keys); if (project) left.append(project);
    right.append(screen);
    machine.before(box); machine.classList.add('rd-emptied');
  }
  document.addEventListener('click', (e) => {
    const scroll = e.target.closest('[data-rd-scroll]');
    if (scroll) { const t = document.getElementById(scroll.dataset.rdScroll); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const cat = e.target.closest('[data-rd-category]');
    if (cat) {
      const name = cat.dataset.rdCategory; go('market');
      let tries = 0; const t = setInterval(() => { const b = $(`#market .category-tab[data-category="${name}"]`); if (b || ++tries > 40) { clearInterval(t); b && b.click(); } }, 100);
    }
  });

  /* ---------- 4) 숙소 목록: 정렬 · 1인 금액 · 새 숙소 ---------- */
  const won = (n) => Math.round(n).toLocaleString('ko-KR') + '원';
  const num = (t) => Number(String(t || '').replace(/[^\d]/g, '')) || 0;
  function reviewChip(el) {
    if (!el || el.dataset.rdReview === el.textContent) return;
    if (/\(0\)\s*$/.test(el.textContent.trim())) { el.classList.add('rd-review-new'); el.innerHTML = '<b>새 숙소</b><span class="rd-rv-sub">첫 리뷰를 기다리고 있어요</span>'; }
    el.dataset.rdReview = el.textContent;
  }
  const QUICK = [['barbecue', '바베큐'], ['pool', '수영장'], ['karaoke', '노래방'], ['field', '운동장'], ['parking', '주차']];
  function enhanceStays() {
    const view = $('#stays'); if (!view) return;
    view.classList.toggle('rd-stays', desktop.matches);
    const form = $('#stayFilters');
    if (desktop.matches && form && form.parentElement && !$('.rd-stay-chips', view)) {
      form.insertAdjacentHTML('afterend', `<div class="rd-stay-chips" role="group" aria-label="빠른 필터">${QUICK.map(([v, l]) => `<button type="button" class="rd-chip" data-rd-quick="${v}" aria-pressed="false">${l}</button>`).join('')}</div>`);
    }
    $$('[data-rd-quick]', view).forEach((b) => { const on = !!$(`input[data-stay-filter][value="${b.dataset.rdQuick}"]`)?.checked; if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on)); });
    const ask = $('.page-heading [data-open-chat]', view);
    const tb = $('.split-layout .section-toolbar', view);
    if (desktop.matches && ask && tb) { ask.classList.add('rd-ask'); tb.appendChild(ask); }
    const toolbar = $('.split-layout .section-toolbar', view);
    if (toolbar && !$('.rd-sort', toolbar)) {
      let saved = 'rec'; try { saved = sessionStorage.getItem('motf.rd.staySort') || 'rec'; } catch (e) {}
      toolbar.insertAdjacentHTML('beforeend', `<label class="rd-sort">정렬<select data-rd-sort><option value="rec">추천순</option><option value="low">낮은 가격순</option><option value="high">높은 가격순</option><option value="max">최대 인원순</option></select></label>`);
      $('select', toolbar).value = saved;
    }
    const list = $('#stayList', view); if (!list) return;
    const people = num($('#stayPeople')?.value) || 0;
    $$('.catalog-stay', list).forEach((card, i) => {
      if (!card.dataset.rdIndex) card.dataset.rdIndex = String(i);
      reviewChip($('.stay-review-chip', card));
      const strong = $('.catalog-stay-bottom>strong', card);
      if (strong && people) {
        const price = num(strong.firstChild?.textContent || strong.textContent);
        let per = $('.rd-per', card);
        const text = `1인 ${won(price / people)}`;
        if (!per) { per = document.createElement('span'); per.className = 'rd-per'; strong.after(per); }
        if (per.textContent !== text) per.textContent = text;
      }
    });
    sortStays();
  }
  document.addEventListener('click', (e) => {
    const q = e.target.closest('[data-rd-quick]'); if (!q) return;
    const input = $(`input[data-stay-filter][value="${q.dataset.rdQuick}"]`);
    if (input) { input.click(); setTimeout(decorateSoon, 30); }
  });
  function sortStays() {
    const list = $('#stayList'); const select = $('[data-rd-sort]'); if (!list || !select) return;
    const mode = select.value; const cards = $$('.catalog-stay', list); if (cards.length < 2) return;
    const price = (c) => num($('.catalog-stay-bottom>strong', c)?.firstChild?.textContent);
    const max = (c) => num(([...c.querySelectorAll('.catalog-tags span')].find((s) => /최대/.test(s.textContent)) || {}).textContent);
    const key = { rec: (c) => Number(c.dataset.rdIndex), low: price, high: (c) => -price(c), max: (c) => -max(c) }[mode];
    const sorted = [...cards].sort((a, b) => key(a) - key(b));
    if (sorted.every((c, i) => c === cards[i])) return;
    sorted.forEach((c) => list.appendChild(c));
  }
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-rd-sort]')) { try { sessionStorage.setItem('motf.rd.staySort', e.target.value); } catch (er) {} sortStays(); }
    if (/^stay(People|CheckInDate|CheckOutDate)$/.test(e.target.id)) decorateSoon();
  });

  /* ---------- 5) 숙소 상세 (PC·태블릿): 사진 → 본문 + 오른쪽 예약 카드 ---------- */
  const desktop = window.matchMedia('(min-width: 700px)');
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const appState = () => (typeof state !== 'undefined' ? state : null);
  function nightsSelected() {
    const a = $('#stayCheckInDate')?.value, b = $('#stayCheckOutDate')?.value;
    if (!a || !b || a >= b) return 1;
    return Math.max(1, Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5));
  }
  function minRoomPrice(stay) {
    if (!stay || !Array.isArray(stay.rooms) || !stay.rooms.length) return 0;
    const fee = (room) => { try { return typeof bookingBaseRoomFee === 'function' ? bookingBaseRoomFee(stay, room) : Number(room.price) || 0; } catch (e) { return Number(room.price) || 0; } };
    const prices = stay.rooms.map(fee).filter((n) => n > 0 && n < 999999);
    return prices.length ? Math.min(...prices) : 0;
  }
  function locationSection(stay) {
    const section = document.createElement('section');
    section.className = 'rd-stay-location';
    const address = String(stay.address || stay.distance || '').trim();
    const near = [];
    if (Number(stay.stationDistanceM) > 0) near.push(`가까운 역까지 ${Number(stay.stationDistanceM) >= 1000 ? (Number(stay.stationDistanceM) / 1000).toFixed(1) + 'km' : Number(stay.stationDistanceM) + 'm'}`);
    if (Number(stay.convenienceDistanceM) > 0) near.push(`편의점까지 ${Number(stay.convenienceDistanceM)}m`);
    const mapUrl = `https://map.naver.com/p/search/${encodeURIComponent(address || stay.name || '')}`;
    section.innerHTML = `<div class="section-toolbar"><h2>위치</h2></div>
      <div class="rd-loc-map" role="img" aria-label="${esc(stay.name)} 위치 지도"><span class="rd-loc-pin">${esc(stay.name)}</span></div>
      <div class="rd-loc-row"><div><strong>${esc(address || stay.region || '주소 문의')}</strong>${near.length ? `<p>${near.map(esc).join(' · ')}</p>` : ''}</div>
      <div class="rd-loc-actions">${address ? '<button type="button" class="secondary-btn rd-loc-copy">주소 복사</button>' : ''}<a class="secondary-btn" href="${mapUrl}" target="_blank" rel="noopener">지도 크게 보기</a></div></div>`;
    $('.rd-loc-copy', section)?.addEventListener('click', (e) => {
      const b = e.currentTarget; const done = () => { b.textContent = '복사했어요'; setTimeout(() => { b.textContent = '주소 복사'; }, 1600); };
      try { navigator.clipboard.writeText(address).then(done, done); } catch (er) { done(); }
    });
    const loc = stay.location; const box = $('.rd-loc-map', section);
    if (loc && typeof loadNaverMaps === 'function' && (typeof hasNaverMapKey !== 'function' || hasNaverMapKey())) {
      loadNaverMaps().then((maps) => {
        if (!box.isConnected) return;
        box.innerHTML = '';
        const position = new maps.LatLng(Number(loc.lat), Number(loc.lng));
        const map = new maps.Map(box, { center: position, zoom: 15, scrollWheel: false, zoomControl: true, mapDataControl: false });
        new maps.Marker({ position, map, title: stay.name });
      }).catch(() => {});
    }
    return section;
  }
  function enhanceStayDetail() {
    const root = $('#stayDetailContent'); const st = appState();
    if (!root || !desktop.matches || !$('#stayDetail.active, #stayDetail:not([hidden])')) return;
    const stay = st?.selectedStay;
    let grid = $(':scope > .rd-stay-grid', root);
    if (!grid) {
      const top = $(':scope > .stay-detail-top', root);
      const gallery = $(':scope > .stay-gallery-section', root);
      const filterForm = $(':scope > section > form.stay-context-filter', root);
      if (!top || !filterForm) return;
      const filterSection = filterForm.parentElement;
      grid = document.createElement('div'); grid.className = 'rd-stay-grid';
      const main = document.createElement('div'); main.className = 'rd-stay-main';
      const aside = document.createElement('aside'); aside.className = 'rd-stay-aside'; aside.setAttribute('aria-label', '예약');
      const rest = [...root.children].filter((n) => n !== gallery && n !== filterSection);
      if (gallery) root.prepend(gallery);
      gallery ? gallery.after(grid) : root.prepend(grid);
      grid.append(main, aside);
      rest.forEach((n) => main.appendChild(n));
      const rooms = [...main.children].find((n) => $('.room-list-vertical', n));
      if (rooms) rooms.classList.add('rd-rooms-section');
      if (stay) main.appendChild(locationSection(stay));
      aside.innerHTML = '<div class="rd-aside-price"><span class="rd-aside-k"></span><strong class="rd-aside-v"></strong></div>';
      aside.appendChild(filterSection);
      aside.insertAdjacentHTML('beforeend', '<button type="button" class="primary-btn rd-aside-cta" data-rd-scroll-el=".rd-rooms-section">객실 선택하기</button>');
      const buttons = $('.button-row', top); if (buttons) { buttons.classList.add('rd-aside-buttons'); aside.appendChild(buttons); }
      const phone = $('.business-phone', top);
      if (phone) { phone.classList.add('rd-phone'); const num = (phone.textContent.match(/[\d-]{8,}/) || [''])[0]; if (num) phone.title = num; [...phone.childNodes].forEach((n) => { if (n.nodeType === 3) n.textContent = ''; }); const lb = $('span', phone); if (lb) lb.textContent = '전화 문의'; else phone.insertAdjacentHTML('beforeend', '<span>전화 문의</span>'); buttons ? buttons.appendChild(phone) : aside.appendChild(phone); }
      aside.insertAdjacentHTML('beforeend', '<p class="rd-aside-note">모티프에서는 객실 기본금만 결제해요. 추가 인원·부대시설 요금은 현장에서 숙소에 직접 결제해요.</p>');
      // 객실 카드: '선택' 버튼 추가(제목 링크와 같은 곳으로 이동)
      $$('.room-option-card', main).forEach((card) => {
        const link = $('.room-option-title', card); const actions = $('.room-option-actions', card);
        if (link && actions && !$('.rd-room-select', actions)) {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'rd-room-select'; b.textContent = '선택';
          b.addEventListener('click', (e) => { e.preventDefault(); link.click(); });
          actions.appendChild(b);
        }
      });
      reviewChip($('.stay-detail-review-summary', main));
      // 경로 표시
      const st2 = appState()?.selectedStay;
      if (gallery && !$('.rd-crumb', root)) gallery.insertAdjacentHTML('beforebegin', `<nav class="rd-crumb" aria-label="현재 위치"><button type="button" data-route="stays">숙소</button><span>›</span><span>${esc(st2?.region || '')}</span><span>›</span><b>${esc(st2?.name || $('.stay-detail-title', top)?.textContent || '')}</b></nav>`);
      // 제목 줄 오른쪽 MT 담기(오른쪽 카드의 버튼을 그대로 누름)
      const titleBox = $(':scope > div', top);
      if (titleBox && !$('.rd-title-row', top)) {
        const title = $('.stay-detail-title', titleBox);
        const row = document.createElement('div'); row.className = 'rd-title-row';
        title.before(row); row.appendChild(title);
        row.insertAdjacentHTML('beforeend', '<button type="button" class="rd-title-mt" data-rd-mt-proxy><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg><span>MT 담기</span></button>');
      }
      // 숙소 소개: 제목 + 두세 줄 + 더보기
      const det = $('.stay-description-more', top);
      if (det && !det.dataset.rd) {
        det.dataset.rd = '1'; det.open = true; det.classList.add('rd-intro');
        det.insertAdjacentHTML('beforebegin', '<h2 class="rd-intro-h">숙소 소개</h2>');
        det.insertAdjacentHTML('afterend', '<button type="button" class="secondary-btn rd-intro-more" data-rd-intro>숙소 소개 더보기</button>');
      }
      // 예약 달력은 객실 목록 제목 아래 한 줄로
      const avail = $(':scope > .public-availability-section', main);
      const roomsSec = $(':scope > .rd-rooms-section', main);
      if (avail && roomsSec) { const tb = $(':scope > .section-toolbar', roomsSec); (tb || roomsSec.firstChild) && (tb ? tb.after(avail) : roomsSec.prepend(avail)); avail.classList.add('rd-avail'); }
      // 객실 카드: 겹치는 정보 숨기고 가격을 오른쪽 위로
      $$('.room-option-card', main).forEach((card) => {
        $$('.mini-detail-block', card).forEach((b) => { const k = $('strong', b)?.textContent.trim(); if (/정원|객실 금액|숙소 위치/.test(k || '')) b.classList.add('rd-dup'); });
        const muted = $('.room-option-body > div:first-child .muted', card); const actions = $('.room-option-actions', card);
        if (muted && actions && !$('.rd-room-price', actions)) {
          const m = muted.textContent.match(/([\d,]+원)/);
          if (m) actions.insertAdjacentHTML('afterbegin', `<b class="rd-room-price">${esc(m[1])}</b>`);
          muted.textContent = muted.textContent.replace(/\s*·\s*[\d,]+원\s*$/, '');
        }
      });
    }
    // 제목 옆 MT 담기 상태를 오른쪽 카드 버튼과 맞춤
    const proxy = $('[data-rd-mt-proxy]', root), realMt = $('.rd-aside-buttons .mt-save-action', root);
    if (proxy && realMt) { const on = realMt.getAttribute('aria-pressed') === 'true' || realMt.classList.contains('saved') || realMt.classList.contains('active'); proxy.classList.toggle('on', on); const t = on ? 'MT에 담음' : 'MT 담기'; const sp = $('span', proxy); if (sp.textContent !== t) sp.textContent = t; }
    // 위치 섹션은 늘 '단체 이용 시설' 바로 아래(없으면 객실 목록 아래)에 둔다
    const main = $('.rd-stay-main', grid), loc = $('.rd-stay-location', grid);
    if (main && loc) {
      const anchor = $(':scope > .stay-facility-showcase.stay-desktop-only', main) || $(':scope > .rd-rooms-section', main);
      if (anchor && anchor.nextElementSibling !== loc) anchor.after(loc);
    }
    const k = $('.rd-aside-k', grid), v = $('.rd-aside-v', grid);
    const price = minRoomPrice(stay);
    const kt = `최저 · ${nightsSelected()}박`, vt = price ? `${won(price)}~` : '객실을 확인해주세요';
    if (k && k.textContent !== kt) k.textContent = kt;
    if (v && v.textContent !== vt) v.textContent = vt;
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-rd-mt-proxy]')) { $('.rd-aside-buttons .mt-save-action')?.click(); setTimeout(decorateSoon, 60); return; }
    const intro = e.target.closest('[data-rd-intro]');
    if (intro) { const d = $('.rd-intro'); const open = d.classList.toggle('rd-open'); intro.textContent = open ? '접기' : '숙소 소개 더보기'; return; }
    const t = e.target.closest('[data-rd-scroll-el]');
    if (t) { const el = $(t.dataset.rdScrollEl); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });

  /* ---------- 6) 객실 상세: 사진 → 본문 + 오른쪽 예약 카드 / 예약 화면: 객실 요약 ---------- */
  function enhanceRoomDetail() {
    const root = $('#roomDetailContent');
    if (!root || !desktop.matches || $(':scope > .rd-stay-grid', root)) return;
    const hero = $(':scope > .room-detail-hero', root); const gallery = $(':scope > .stay-gallery-section', root);
    const form = $(':scope > section > form.stay-context-filter', root); const card = hero && $('.room-reserve-card', hero);
    if (!hero || !card) return;
    const grid = document.createElement('div'); grid.className = 'rd-stay-grid rd-room-grid';
    const main = document.createElement('div'); main.className = 'rd-stay-main';
    const aside = document.createElement('aside'); aside.className = 'rd-stay-aside'; aside.setAttribute('aria-label', '예약');
    const formSection = form && form.parentElement;
    const rest = [...root.children].filter((n) => n !== gallery && n !== formSection);
    if (gallery) root.prepend(gallery);
    gallery ? gallery.after(grid) : root.prepend(grid);
    grid.append(main, aside);
    rest.forEach((n) => main.appendChild(n));
    card.classList.add('rd-reserve');
    aside.appendChild(card);
    if (formSection) card.querySelector('span')?.after(formSection) ?? aside.appendChild(formSection);
  }
  function enhanceBooking() {
    const form = $('#bookingForm'); const st = appState();
    if (!form || !st?.selectedRoom || !st?.selectedStay) return;
    const room = st.selectedRoom, stay = st.selectedStay;
    const key = stay.id + ':' + room.id;
    let box = $('.rd-booking-room', form);
    if (box && box.dataset.key === key) return;
    box?.remove();
    const imgs = [...new Set([room.image, ...(room.images || [])].filter(Boolean))].slice(0, 3);
    const chips = [];
    const base = Number(room.basePeople || room.base_people) || 0, max = Number(room.maxPeople || room.max_people || String(room.capacity || '').match(/\d+/)?.[0]) || 0;
    if (base || max) chips.push(`${base ? `기준 ${base}명` : ''}${base && max ? ' · ' : ''}${max ? `최대 ${max}명` : ''}`);
    if (Number(room.extraPersonFee) > 0) chips.push(`추가 1인 ${won(room.extraPersonFee)} (현장 결제)`);
    if (room.description) chips.push(String(room.description).slice(0, 40));
    box = document.createElement('section'); box.className = 'rd-booking-room'; box.dataset.key = key;
    box.innerHTML = `${imgs.length ? `<div class="rd-br-photos n${imgs.length}">${imgs.map((src) => `<img src="${esc(src)}" alt="">`).join('')}</div>` : ''}
      <p class="rd-br-stay">${esc(stay.name)}</p><h2 class="rd-br-room">${esc(room.name)}</h2>
      ${chips.length ? `<div class="rd-br-chips">${chips.map((c) => `<span>${esc(c)}</span>`).join('')}</div>` : ''}`;
    const rows = [];
    if (room.description) rows.push(['공간 구성', room.description]);
    if (room.bathroomCount) rows.push(['화장실', `${room.bathroomCount}개${room.bathroomGenderSeparated ? ' · 남녀 분리' : ''}${room.bathroomNote ? ' · ' + room.bathroomNote : ''}`]);
    if (base || max) rows.push(['인원', chips[0]]);
    rows.push(['추가 요금', Number(room.extraPersonFee) > 0 ? `기준 인원 초과 시 1인 ${won(room.extraPersonFee)} (현장 결제)` : '추가 인원 요금은 숙소에 확인해주세요.']);
    box.insertAdjacentHTML('beforeend', `<h3 class="rd-br-h">객실 세부사항</h3><dl class="rd-br-table">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`);
    const heading = $('.page-heading', form);
    (heading || form.firstElementChild)?.before(box);
    // 소속·대표자·연락처 한 줄
    if (!$('.rd-grid3', form)) {
      const ids = ['bookingOrg', 'bookingName', 'bookingPhone'].map((id) => document.getElementById(id)?.closest('label')).filter(Boolean);
      if (ids.length === 3) { const g = document.createElement('div'); g.className = 'rd-grid3'; ids[0].before(g); ids.forEach((l) => g.appendChild(l)); }
    }
  }

  /* ---------- 7) 장보기: 담기 버튼 정리 · 옵션/수량 창(PC) · 하단 장바구니 바 ---------- */
  function enhanceMarket() {
    const view = $('#market'); if (!view) return;
    view.classList.toggle('rd-market', desktop.matches);
    view.classList.toggle('rd-market-m', false); // 휴대폰은 모바일 v3(m3-pages.js)가 그림
    if (desktop.matches) marketHero(view); else { $('#marketIntro > .rd-mk-hero', view)?.remove(); $('#marketIntro .market-intro', view)?.classList.remove('rd-src-hidden'); }
    if (desktop.matches) {
      marketToolbar(view);
      $$('.retained-market-grid .product-card', view).forEach((card, i) => {
        if (!card.dataset.rdIndex) card.dataset.rdIndex = String(i);
        const cart = $('.product-cart-action', card);
        if (cart && !$('.rd-cart-label', cart)) cart.insertAdjacentHTML('beforeend', '<span class="rd-cart-label">담기</span>');
        const mt = $('[data-add-mt-shopping]', card);
        if (mt && !mt.classList.contains('rd-mt-icon')) mt.classList.add('rd-mt-icon');
        const review = $('.product-review-summary', card);
        if (review) review.classList.toggle('rd-empty', /\(0\)\s*$/.test(review.textContent.trim()));
      });
      sortMarket();
    }
    updateCartBar();
  }
  // 상단: 베이지 소개 블록 + 픽업 안내 카드 (기존 버튼은 숨겨두고 그대로 눌러줌)
  function marketHero(view) {
    const intro = $('#marketIntro', view); const src = intro && $('.market-intro', intro);
    if (!src) return;
    src.classList.add('rd-src-hidden');
    let hero = $(':scope > .rd-mk-hero', intro);
    const name = $('h2', src)?.textContent.trim() || '제휴 마트';
    const ebEl = $('.eyebrow', src);
    const eyebrow = (ebEl ? [...ebEl.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim() : '') || '제휴 마트';
    const desc = $$('.market-intro-body > p', src).map((p) => p.textContent.trim()).find((t, i, a) => !$$('.market-intro-body > p', src)[i].matches('.eyebrow,[class*="tags"]') && t && !t.startsWith('#')) || '';
    const key = name + '|' + desc + '|' + (desktop.matches ? 'd' : 'm');
    if (hero && hero.dataset.key === key) return;
    hero?.remove();
    const allBtns = $$('.button-row button', src);
    const btns = allBtns.filter((b) => !b.classList.contains('merchant-info-link'));
    const find = (re) => btns.findIndex((b) => re.test(b.textContent));
    const alcohol = /성인/.test($('.detail-meta', src)?.textContent || '');
    hero = document.createElement('div'); hero.className = 'rd-mk-hero'; hero.dataset.key = key;
    hero.innerHTML = `<div class="rd-mk-main"><span class="rd-mk-k">${esc(eyebrow)}</span><h2 class="rd-mk-name">${esc(name)}</h2>${desc ? `<p class="rd-mk-desc">${esc(desc)}</p>` : ''}
      <div class="rd-mk-actions">${btns.map((b, i) => `<button type="button" class="rd-mk-btn${i === 0 ? ' dark' : ''}" data-rd-proxy="${allBtns.indexOf(b)}">${esc(b.textContent.trim().replace('추천 주문량 보기', '인원별 추천 주문량'))}</button>`).join('')}</div></div>
      <div class="rd-mk-pickup"><h3>픽업·배송 안내</h3>
        <p><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 4l9 6.5V20H3z"/><path d="M9 20v-6h6v6"/></svg><span>주문 후 ${esc(name)}에서 픽업해요. 숙소 배송 가능 여부는 매장·배송 안내에서 확인해주세요.</span></p>
        ${alcohol ? '<p><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="12" r="2.2"/><path d="M14 10h4M14 14h4"/></svg><span>주류는 성인 인증 후 주문자 본인이 매장에서 신분증 확인 뒤 받아요.</span></p>' : ''}
        <button type="button" class="rd-mk-more" data-rd-proxy-info>매장·배송 안내 ›</button></div>`;
    hero.addEventListener('click', (e) => {
      const live = $('#marketIntro .market-intro') || src;
      const p = e.target.closest('[data-rd-proxy]'); if (p) { $$('.button-row button', live)[Number(p.dataset.rdProxy)]?.click(); return; }
      if (e.target.closest('[data-rd-proxy-info]')) ($('.merchant-info-link', live) || $('#market [data-market-info]'))?.click();
    });
    intro.prepend(hero);
  }
  // 상품 영역: 분류 탭 → (개수 · 검색 · 정렬) → 상품
  function marketToolbar(view) {
    const box = $('#marketProducts', view); if (!box) return;
    const bar = $('.market-page-toolbar', box); if (!bar) return;
    const active = $('.category-tab.active', box)?.textContent.trim() || '전체';
    const count = $$('.retained-market-grid .product-card', box).length;
    let info = $('.rd-mk-count', bar);
    if (!info) { info = document.createElement('p'); info.className = 'rd-mk-count'; bar.prepend(info); }
    const t = `${active} ${count}개`; if (info.textContent !== t) info.textContent = t;
    if (!$('.rd-sort', bar)) {
      let saved = 'rec'; try { saved = sessionStorage.getItem('motf.rd.marketSort') || 'rec'; } catch (e) {}
      bar.insertAdjacentHTML('beforeend', '<label class="rd-sort"><span class="rd-vh">정렬</span><select data-rd-market-sort><option value="rec">추천순</option><option value="low">낮은 가격순</option><option value="high">높은 가격순</option></select></label>');
      $('[data-rd-market-sort]', bar).value = saved;
    }
  }
  function sortMarket() {
    const grid = $('#market .retained-market-grid'); const sel = $('[data-rd-market-sort]'); if (!grid || !sel) return;
    const cards = $$(':scope > .product-card', grid); if (cards.length < 2) return;
    const price = (c) => num(($('.home-price', c)?.textContent || '').split('원')[0]);
    const key = { rec: (c) => Number(c.dataset.rdIndex), low: price, high: (c) => -price(c) }[sel.value] || ((c) => Number(c.dataset.rdIndex));
    const sorted = [...cards].sort((a, b) => key(a) - key(b));
    if (sorted.every((c, i) => c === cards[i])) return;
    sorted.forEach((c) => grid.appendChild(c));
  }
  document.addEventListener('change', (e) => { if (e.target.matches('[data-rd-market-sort]')) { try { sessionStorage.setItem('motf.rd.marketSort', e.target.value); } catch (er) {} sortMarket(); } });
  function cartInfo() {
    const st = appState(); if (!st || !Array.isArray(st.cart)) return { count: 0, total: 0 };
    const count = st.cart.reduce((n, i) => n + (Number(i.qty) || 0), 0);
    let total = 0; try { total = st.cart.reduce((sum, i) => { const f = typeof findProduct === 'function' ? findProduct(i.productId) : null; return sum + (f ? f.product.price * i.qty : 0); }, 0); } catch (e) {}
    return { count, total };
  }
  function updateCartBar() {
    const view = $('#market'); if (!view) return;
    const active = view.classList.contains('active');
    let bar = $('.rd-cartbar', view);
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'rd-cartbar';
      bar.innerHTML = '<span class="rd-cb-text"></span><strong class="rd-cb-total"></strong><button type="button" class="rd-cb-go" data-route="cart">주문하기</button>';
      view.appendChild(bar);
    }
    const { count, total } = cartInfo();
    const text = `장바구니 ${count}개 · 대성 공판장`, tot = won(total);
    if ($('.rd-cb-text', bar).textContent !== text) $('.rd-cb-text', bar).textContent = text;
    if ($('.rd-cb-total', bar).textContent !== tot) $('.rd-cb-total', bar).textContent = tot;
    const hide = !active || count === 0;
    if (bar.hidden !== hide) bar.hidden = hide;
  }

  let sheet = null, sheetState = null;
  function openOptionSheet(productId) {
    const found = typeof findProduct === 'function' ? findProduct(productId) : null; if (!found) return false;
    const variants = (typeof productVariants === 'function' ? productVariants(found.product) : [found.product]).filter(Boolean);
    const rules = typeof productOrderRules === 'function' ? productOrderRules(found.product) : { minimum: 1, step: 1, unit: '개' };
    if (variants.length < 2 && rules.minimum <= 1) return false; // 옵션이 없으면 바로 담기(기존 동작)
    if (!sheet) {
      sheet = document.createElement('dialog'); sheet.className = 'rd-sheet';
      sheet.innerHTML = `<form method="dialog" class="rd-sheet-body"><div class="rd-sh-head"><img alt=""><div><strong></strong><span></span></div><button type="submit" value="cancel" class="rd-sh-x" aria-label="닫기">✕</button></div>
        <div class="rd-sh-variants"></div><div class="rd-sh-row"><b>수량</b><div class="rd-sh-step"><button type="button" data-step="-1" aria-label="빼기">−</button><input type="number" inputmode="numeric" aria-label="수량"><button type="button" data-step="1" aria-label="더하기">+</button></div></div>
        <p class="rd-sh-note"></p><div class="rd-sh-total"><span>합계</span><strong></strong></div>
        <div class="rd-sh-actions"><button type="submit" value="cancel" class="secondary-btn">취소</button><button type="button" class="primary-btn rd-sh-ok">장바구니 담기</button></div></form>`;
      document.body.appendChild(sheet);
      sheet.addEventListener('click', (e) => {
        if (e.target === sheet) { sheet.close(); return; }
        const v = e.target.closest('[data-variant]'); if (v) { sheetState.productId = v.dataset.variant; renderSheet(true); return; }
        const st = e.target.closest('[data-step]'); if (st) { sheetState.qty = clampSheet(sheetState.qty + Number(st.dataset.step) * sheetState.rules.step); renderSheet(); return; }
        if (e.target.closest('.rd-sh-ok')) { const { productId: id, qty } = sheetState; sheet.close(); if (typeof addToCart === 'function') addToCart(id, qty); setTimeout(updateCartBar, 50); }
      });
      $('.rd-sh-step input', sheet).addEventListener('change', (e) => { sheetState.qty = clampSheet(Number(e.target.value)); renderSheet(); });
    }
    sheetState = { productId: found.product.id, variants, qty: 0, rules };
    renderSheet(true); sheet.showModal(); return true;
  }
  function clampSheet(v) { const r = sheetState.rules; const n = Math.round((Number(v) || r.minimum) / r.step) * r.step; return Math.max(r.minimum, Math.min(1000, n)); }
  function renderSheet(reset) {
    const f = findProduct(sheetState.productId); if (!f) return; const p = f.product;
    const r = typeof productOrderRules === 'function' ? productOrderRules(p) : { minimum: 1, step: 1, unit: '개' };
    sheetState.rules = r; if (reset || !sheetState.qty) sheetState.qty = r.minimum;
    $('.rd-sh-head img', sheet).src = p.image; $('.rd-sh-head strong', sheet).textContent = p.name; $('.rd-sh-head span', sheet).textContent = p.variantLabel || p.unit || '';
    const box = $('.rd-sh-variants', sheet);
    box.innerHTML = sheetState.variants.length < 2 ? '' : `<p>옵션 선택</p>${sheetState.variants.map((v) => `<button type="button" data-variant="${esc(v.id)}" class="${v.id === p.id ? 'on' : ''}" aria-pressed="${v.id === p.id}"><span>${esc(v.variantLabel || v.unit || v.name)}</span><b>${won(v.price)}</b></button>`).join('')}`;
    $('.rd-sh-step input', sheet).value = sheetState.qty;
    $('.rd-sh-note', sheet).textContent = r.minimum > 1 ? `최소 ${r.minimum}${r.unit}부터 ${r.step}${r.unit} 단위로 주문할 수 있어요.` : '';
    $('.rd-sh-total strong', sheet).textContent = won(p.price * sheetState.qty);
  }
  document.addEventListener('click', (e) => {
    if (!desktop.matches) return; // 휴대폰은 기존 모바일 창을 그대로 사용
    const t = e.target.closest('.retained-market-grid .product-cart-action, .retained-market-grid [data-add-product]');
    if (!t) return;
    if (openOptionSheet(t.dataset.addProduct || t.dataset.productId)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  document.addEventListener('click', () => setTimeout(updateCartBar, 80));

  /* ---------- 8) 내 MT: 예산을 오른쪽 칸 맨 위로 ---------- */
  const wide = window.matchMedia('(min-width: 1024px)');
  function enhanceMyMt() {
    const ws = $('#mtProjectWorkspace'); if (!ws) return;
    const budget = $('.mt-budget-panel', ws), side = $('.mt-project-side', ws);
    if (!budget || !side) return;
    // 본문 섹션은 카드로 묶기 (제목 + 내용)
    const main = $('.mt-project-main', ws);
    if (main) {
      $$(':scope > .section-toolbar', main).forEach((tb) => {
        const next = tb.nextElementSibling; if (!next || next.classList.contains('section-toolbar')) return;
        const card = document.createElement('div'); card.className = 'rd-mt-card'; tb.before(card); card.append(tb, next);
      });
    }
    if (wide.matches) { if (budget.parentElement !== side) { side.prepend(budget); budget.classList.add('rd-in-side'); } }
    else if (budget.parentElement === side) { const layout = $('.mt-project-layout', ws); layout && layout.before(budget); budget.classList.remove('rd-in-side'); }
  }
  wide.addEventListener?.('change', () => decorateSoon());

  /* ---------- 9) 커뮤니티 메인: 본문 + 오른쪽 바로가기 카드(흰색) ---------- */
  function enhanceCommunity() {
    const view = $('#community'); if (!view) return;
    const box = $('.retained-community', view); if (!box) return;
    const heading = $('.page-heading', view);
    if (heading && !$('.rd-comm-sub', heading)) $('div', heading)?.insertAdjacentHTML('beforeend', '<p class="rd-comm-sub">레크 아이디어, 함께 갈 팀, 현장 소식까지.</p>');
    if (heading && !$('.rd-comm-tabs', view)) {
      heading.insertAdjacentHTML('afterend', `<nav class="rd-comm-tabs" aria-label="커뮤니티 메뉴"><button type="button" class="active" aria-current="page" data-community-section="">전체</button><button type="button" data-route="recreation">레크</button><button type="button" data-community-section="together">같이 가요</button><button type="button" data-rd-scroll-el="#community .retained-boards">게시판</button><button type="button" data-community-section="records">다른 MT 기록</button></nav>`);
    }
    if (!$(':scope > .rd-comm-main', box)) {
      const main = document.createElement('div'); main.className = 'rd-comm-main';
      [...box.children].forEach((n) => main.appendChild(n));
      const aside = document.createElement('aside'); aside.className = 'rd-comm-side'; aside.setAttribute('aria-label', '준비 도구');
      aside.innerHTML = `<section class="rd-comm-card"><h2>인원별 추천 주문량</h2><p>참여 인원과 식사 스타일을 넣으면 고기·주류·음료를 얼마나 사면 될지 알려드려요.</p><button type="button" class="rd-comm-link" data-local-meal>계산해보기 ›</button></section>
        <section class="rd-comm-card"><h2>MT 실전 정보</h2><p>교통·픽업·편의시설처럼 현장에서 필요한 정보를 나눠요.</p><button type="button" class="rd-comm-link" data-rd-board="현장 정보">자세히 보기 ›</button></section>
        <section class="rd-comm-card"><h2>다른 MT 기록</h2><p>비슷한 인원·예산의 MT는 어떻게 준비했을까요?</p><button type="button" class="rd-comm-link" data-rd-board="다른 MT 기록">기록 둘러보기 ›</button></section>`;
      box.append(main, aside); box.classList.add('rd-comm-grid');
    }
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-rd-board]'); if (!t) return;
    const heading = $$('#community .board-preview-heading').find((b) => b.textContent.trim().includes(t.dataset.rdBoard));
    if (heading) heading.click();
  });

  // 모바일 홈 검색: 시안처럼 지역·체크인·체크아웃·인원 카드 (누르면 기존 검색 시트가 열림)
  function enhanceHomeMobileSearch() {
    if (matchMedia('(max-width: 699px)').matches) return; // 모바일 v3가 대신 그림
    const btn = $('#home .home-mobile-search'); if (!btn) return;
    const val = (k) => $(`[data-value="${k}"]`, btn)?.textContent.trim() || '';
    const [cin, cout] = val('dates').split('/').map((t) => t.trim());
    const fmt = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${m[2]}.${m[3]}` : (d || '-'); };
    const wd = (d) => { const t = new Date(d + 'T00:00:00'); return isNaN(t) ? '' : `(${'일월화수목금토'[t.getDay()]})`; };
    const html = `<button type="button" class="rd-ms-fields" data-rd-home-edit aria-label="검색 조건 바꾸기"><span class="rd-ms-grid"><span><small>지역</small><b>${esc(val('region') || '전체')}</b></span><span><small>인원</small><b>${esc(val('people') || '-')}명</b></span><span><small>체크인</small><b>${esc(fmt(cin))}${wd(cin)}</b></span><span><small>체크아웃</small><b>${esc(fmt(cout))}${wd(cout)}</b></span></span></button><button type="button" class="rd-ms-go" data-rd-home-go>숙소 찾기</button>`;
    let card = btn.nextElementSibling?.classList.contains('rd-msearch') ? btn.nextElementSibling : null;
    if (!card) { card = document.createElement('div'); card.className = 'rd-msearch'; btn.after(card); }
    if (card.dataset.html !== html) { card.dataset.html = html; card.innerHTML = html; }
  }
  // 조건 칸 → 기존 검색 창 열기 / 숙소 찾기 → 지금 조건 그대로 숙소 목록으로 (기존 검색 창의 '찾기'와 같은 처리)
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-rd-home-edit]')) { $('#home .home-mobile-search')?.click(); return; }
    if (!e.target.closest('[data-rd-home-go]')) return;
    $('#home .home-mobile-search')?.click();
    let tries = 0; const t = setInterval(() => {
      const f = $('dialog[open] form[data-home-stay-search]');
      if (f || ++tries > 20) { clearInterval(t); if (f) { const sb = $('[type=submit]', f); if (f.requestSubmit) f.requestSubmit(sb || undefined); else sb?.click(); } else go('stays'); }
    }, 50);
  });

  // 모바일 숙소 목록: 시안처럼 검색 카드 + 빠른 필터 + 큰 사진 목록 (지도는 '지도 보기'로 기존 지도 화면 그대로)
  let rdMapMode = false;
  function enhanceStaysMobile() {
    if (matchMedia('(max-width: 699px)').matches) { document.body.classList.remove('rd-mlist', 'rd-mmap'); return; }
    const view = $('#stays'); const on = !desktop.matches && !!view && view.classList.contains('active');
    document.body.classList.toggle('rd-mlist', on && !rdMapMode);
    document.body.classList.toggle('rd-mmap', on && rdMapMode);
    if (!on) { if (rdMapMode) rdMapMode = false; $('#stays .rd-full-set')?.classList.remove('rd-full-set'); return; }
    const bar = $('.mp-searchbar', view); const section = $('.split-layout > section', view);
    if (!bar || !section) return;
    if (!rdMapMode && window.mpMobile?.setSheet && !section.classList.contains('rd-full-set')) { section.classList.add('rd-full-set'); try { window.mpMobile.setSheet('full'); } catch (e) {} }
    const strong = $('.mp-sb-text strong', bar)?.textContent.trim() || '전체';
    const sub = $('.mp-sb-text span', bar)?.textContent.trim() || '';
    const parts = sub.split('·').map((t) => t.trim());
    const [cin, cout] = (parts[0] || '').split(/[–~-]/).map((t) => t.trim());
    const people = parts.find((t) => /명$/.test(t)) || '-';
    let top = $('.rd-mstays', view);
    if (top && top.previousElementSibling !== bar) bar.after(top);
    if (!top) {
      top = document.createElement('div'); top.className = 'rd-mstays';
      top.innerHTML = `<div class="rd-msearch"><button type="button" class="rd-ms-fields rd-ms-open" aria-label="숙소 검색 조건 바꾸기"></button></div><div class="rd-mchips" role="group" aria-label="빠른 필터">${QUICK.map(([v, l]) => `<button type="button" class="rd-chip" data-rd-quick="${v}" aria-pressed="false">${l}</button>`).join('')}<button type="button" class="rd-chip rd-chip-filter" data-rd-mfilter>세부 필터</button></div>`;
      top.addEventListener('click', (e) => {
        if (e.target.closest('.rd-ms-open')) $('#stays .mp-searchbar .mp-sb-main')?.click();
        if (e.target.closest('[data-rd-mfilter]')) $('#stays .mp-searchbar .mp-sb-filter')?.click();
      });
      bar.after(top);
    }
    const html = `<span class="rd-ms-grid"><span><small>지역</small><b>${esc(strong)}</b></span><span><small>인원</small><b>${esc(people)}</b></span><span><small>체크인</small><b>${esc(cin || '-')}</b></span><span><small>체크아웃</small><b>${esc(cout || '-')}</b></span></span><span class="rd-ms-edit">검색 조건 바꾸기</span>`;
    const card = $('.rd-ms-open', top); if (card.dataset.html !== html) { card.dataset.html = html; card.innerHTML = html; }
    $$('[data-rd-quick]', top).forEach((b) => { const v = !!$(`input[data-stay-filter][value="${b.dataset.rdQuick}"]`)?.checked; if (b.getAttribute('aria-pressed') !== String(v)) b.setAttribute('aria-pressed', String(v)); });
    let head = $(':scope > .rd-mlist-head', section);
    if (!head) {
      head = document.createElement('div'); head.className = 'rd-mlist-head';
      head.innerHTML = '<strong></strong><button type="button" class="rd-mmap-btn" data-rd-map-toggle>지도 보기</button>';
      section.insertBefore(head, $('#stayList', section));
    }
    const count = $$('#stayList .catalog-stay', section).length; const t = `숙소 ${count}곳`;
    if ($('strong', head).textContent !== t) $('strong', head).textContent = t;
    let back = $('.rd-mlist-back', view);
    if (!back) { back = document.createElement('button'); back.type = 'button'; back.className = 'rd-mlist-back'; back.dataset.rdMapToggle = ''; back.textContent = '목록으로 보기'; view.append(back); }
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-rd-map-toggle]')) return;
    rdMapMode = !rdMapMode;
    const section = $('#stays .split-layout > section');
    document.body.classList.toggle('rd-mlist', !rdMapMode); document.body.classList.toggle('rd-mmap', rdMapMode);
    try { window.mpMobile?.setSheet?.(rdMapMode ? 'peek' : 'full'); } catch (er) {}
    window.scrollTo(0, 0);
    requestAnimationFrame(() => { try { window.dispatchEvent(new Event('resize')); } catch (er) {} });
    void section;
  });

  let decorateQueued = false;
  function decorateSoon() { if (decorateQueued) return; decorateQueued = true; setTimeout(() => { decorateQueued = false; run(); }, 60); }
  function run() { enhanceHeader(); enhanceHome(); enhanceHomeMobileSearch(); enhanceBudget(); enhanceStays(); enhanceStaysMobile(); enhanceStayDetail(); enhanceRoomDetail(); enhanceBooking(); enhanceMarket(); enhanceMyMt(); enhanceCommunity(); }

  ready(() => {
    run();
    observe();
    window.addEventListener('motf:auth-ready', run);
    window.addEventListener('motf:routechange', () => requestAnimationFrame(run));
    window.addEventListener('popstate', () => requestAnimationFrame(run));
    window.motfRedesign = { run, fixReadability };
  });
})();
