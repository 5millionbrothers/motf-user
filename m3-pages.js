/* 모티프 모바일 v3 — 화면별 구성 (휴대폰에서만). m3.js 다음에 불러옵니다. */
(() => {
  const M = window.m3; if (!M) return;
  const { $, $$, esc, ic } = M;
  const go = (route) => { if (typeof window.motfNavigate === 'function') window.motfNavigate(route); else { const b = document.createElement('button'); b.dataset.route = route; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); } };
  const S = () => (typeof state !== 'undefined' ? state : null);
  const won = (n) => `${Math.round(Number(n) || 0).toLocaleString('ko-KR')}원`;
  const setHTML = (el, html) => { if (el && el.dataset.m3h !== html) { el.dataset.m3h = html; el.innerHTML = html; } };
  const setText = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
  const waitClick = (sel, tries = 40) => { let n = 0; const t = setInterval(() => { const b = $(sel); if (b || ++n > tries) { clearInterval(t); b && b.click(); } }, 100); };
  // 휴대폰 화면에서 옮긴 기존 요소의 원래 자리 — PC 폭으로 바뀌면 되돌린다
  const homes = new Map();
  const keep = (n) => { if (n && !homes.has(n)) homes.set(n, { p: n.parentNode, next: n.nextSibling }); return n; };
  M.restore = () => {
    [...homes.entries()].reverse().forEach(([n, h]) => { try { if (h.p && h.p.isConnected) h.p.insertBefore(n, h.next && h.next.parentNode === h.p ? h.next : null); } catch (e) {} });
    homes.clear();
    $$('[data-m3orig]').forEach((b) => { b.textContent = b.dataset.m3orig; delete b.dataset.m3orig; });
    $$('.m3-card').forEach((c) => { if (!$(':scope > :not(.m3-card-h)', c)) c.remove(); });
  };
  M.go = go; M.won = won; M.setHTML = setHTML; M.setText = setText; M.waitClick = waitClick;

  /* ---------------- 홈 ---------------- */
  function dday(d) {
    if (!d) return '';
    const t = new Date(String(d).slice(0, 10) + 'T00:00:00'); if (isNaN(t)) return '';
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const n = Math.round((t - now) / 864e5);
    return n > 0 ? `D-${n}` : n === 0 ? 'D-DAY' : '';
  }
  const mdw = (d) => { const t = new Date(String(d || '').slice(0, 10) + 'T00:00:00'); return isNaN(t) ? '' : `${t.getMonth() + 1}.${t.getDate()}(${'일월화수목금토'[t.getDay()]})`; };

  function homeHero(home) {
    const start = $('#home-start', home); if (!start) return;
    const pill = $('.home-mobile-search', start);
    const val = (k) => (pill && $(`[data-value="${k}"]`, pill)?.textContent.trim()) || '';
    const [cin, cout] = val('dates').split('/').map((t) => t.trim());
    let hero = $(':scope > .m3-hero', start);
    if (!hero) {
      hero = document.createElement('div'); hero.className = 'm3-hero';
      hero.innerHTML = `<p class="m3-hero-k">MT 숙소부터 장보기까지</p><h1 class="m3-hero-h">이번 MT,<br>어디로 떠나요?</h1>
        <div class="m3-hero-box"><button type="button" class="m3-hero-fields" data-m3-home-edit aria-label="검색 조건 바꾸기"></button>
        <button type="button" class="m3-hero-go" data-m3-home-go>${ic('search', 19, 2.2)}숙소 찾기</button></div>`;
      start.prepend(hero);
    }
    const f = (k, v) => `<span class="m3-f"><small>${k}</small><b>${esc(v)}</b></span>`;
    setHTML($('.m3-hero-fields', hero), f('지역', val('region') || '전체') + f('인원', (val('people') || '-') + '명') + f('체크인', mdw(cin) || '-') + f('체크아웃', mdw(cout) || '-'));
    // 바로가기 4개
    if (!$(':scope > .m3-quick', start)) {
      start.insertAdjacentHTML('beforeend', `<nav class="m3-quick" aria-label="바로가기">
        <button type="button" data-route="stays"><span>${ic('bed', 26)}</span>숙소</button>
        <button type="button" data-route="market"><span class="b">${ic('pick', 26)}</span>MT 장보기</button>
        <button type="button" data-m3-calc><span>${ic('wallet', 26)}</span>예산 계산</button>
        <button type="button" data-route="recreation"><span class="b">${ic('game', 26)}</span>레크 고르기</button></nav>`);
    }
    // 진행 중인 내 MT
    const st = S(); const list = (st && typeof mtProjectList === 'function') ? mtProjectList() : [];
    const live = list.filter((p) => p.status !== 'completed' && p.is_owner !== false)
      .sort((a, b) => String(a.starts_on || '9').localeCompare(String(b.starts_on || '9')))[0];
    let card = $(':scope > .m3-mtcard', start);
    if (live) {
      if (!card) { card = document.createElement('button'); card.type = 'button'; card.className = 'm3-mtcard'; start.appendChild(card); }
      card.dataset.m3Mt = live.id;
      const budget = Number(live.estimated_budget || 0);
      let spent = 0; try { spent = typeof mtProjectSpend === 'function' ? mtProjectSpend(live) : 0; } catch (e) { spent = 0; }
      const pct = budget ? Math.round(spent / budget * 100) : 0;
      const cands = (live.candidates || live.stay_candidates || []).length;
      const shop = (live.items || live.shopping_items || []).length;
      const dd = dday(live.starts_on);
      setHTML(card, `<span class="m3-mtcard-top">${dd ? `<em>${dd}</em>` : ''}<span>진행 중인 내 MT</span>${ic('right', 18)}</span>
        <strong>${esc(live.title || '우리 MT')}</strong>
        <span class="m3-mtcard-meta">${esc(mdw(live.starts_on))} – ${esc(mdw(live.ends_on))} · ${Number(live.guest_count || 0)}명 · ${esc(live.region || '지역 미정')}</span>
        <span class="m3-mtcard-grid"><span><small>숙소 후보</small><b>${cands ? cands + '곳' : '없음'}</b></span><span><small>장보기</small><b>${shop ? shop + '개 담음' : '없음'}</b></span><span class="${pct > 100 ? 'warn' : ''}"><small>예산</small><b>${budget ? pct + '%' : '미설정'}</b></span></span>`);
    } else if (card) card.remove();
  }

  function homeCalc(home) {
    const band = $('#home-calculator', home); if (!band) return;
    let teaser = $(':scope > .m3-calc', band);
    if (!teaser) {
      teaser = document.createElement('div'); teaser.className = 'm3-calc';
      teaser.innerHTML = `<p class="k">예산 계산기</p><h2>우리 MT, 1인당 얼마면 될까요?</h2>
        <div class="m3-calc-tiles"><span><small>인원</small><b data-m3-c="people"></b></span><span><small>전체 예산</small><b data-m3-c="budget"></b></span></div>
        <div class="m3-calc-bar" data-m3-c="bar"></div><p class="m3-calc-legend" data-m3-c="legend"></p>
        <div class="m3-calc-foot"><span>1인 기준 <b data-m3-c="per"></b></span><button type="button" data-m3-calc-toggle>자세히 계산</button></div>`;
      band.prepend(teaser);
    }
    const people = Number($('#home-calculator input[data-input="people"]')?.value) || 0;
    const budget = Number($('#home-calculator input[data-input="budget"]')?.value) || 0;
    setText($('[data-m3-c="people"]', teaser), people ? people + '명' : '-');
    setText($('[data-m3-c="budget"]', teaser), budget ? (budget % 10000 === 0 ? (budget / 10000).toLocaleString() + '만원' : won(budget)) : '-');
    setText($('[data-m3-c="per"]', teaser), people && budget ? won(budget / people) : '-');
    // 막대: 결과 화면(kit-screen)의 비율을 그대로 사용
    const parts = []; const seen = new Set();
    $$('#home-calculator .kit-screen *').filter((e) => !e.children.length && /%/.test(e.textContent)).forEach((e) => {
      const line = e.parentElement.innerText.replace(/\n/g, ' ');
      const m = line.match(/([\d.]+)%/); const name = line.replace(/예시/, '').trim().split(/\s+/)[0];
      if (m && name && !seen.has(name) && !/남은/.test(name) && Number(m[1]) > 0) { seen.add(name); parts.push([name, Number(m[1])]); }
    });
    const colors = ['#2f3d2b', '#b89a63', '#8c9a7a', '#7b8f99', '#c9b892'];
    setHTML($('[data-m3-c="bar"]', teaser), parts.map((p, i) => `<i style="width:${p[1]}%;background:${colors[i % colors.length]}"></i>`).join('') || '<i style="width:100%;background:#e6dfcf"></i>');
    setText($('[data-m3-c="legend"]', teaser), parts.slice(0, 4).map((p) => `${p[0]} ${p[1]}%`).join(' · '));
    band.classList.toggle('m3-calc-open', band.dataset.m3Open === '1');
  }
  const num = (t) => Number(String(t || '').replace(/[^\d.]/g, '')) || 0;

  function home() {
    const h = $('#home'); if (!h) return;
    homeHero(h); homeCalc(h);
    // 숙소·장보기 섹션 제목 줄의 '전체 보기' 표기 정리
    $$('#home .home-section-top .text-button', h).forEach((b) => b.classList.add('m3-more'));
  }
  document.addEventListener('click', (e) => {
    if (!document.body.classList.contains('m3')) return;
    if (e.target.closest('[data-m3-home-edit]')) { $('#home .home-mobile-search')?.click(); return; }
    if (e.target.closest('[data-m3-home-go]')) {
      $('#home .home-mobile-search')?.click();
      let n = 0; const t = setInterval(() => { const f = $('dialog[open] form[data-home-stay-search]'); if (f || ++n > 20) { clearInterval(t); if (f) { const sb = $('[type=submit]', f); f.requestSubmit ? f.requestSubmit(sb || undefined) : sb?.click(); } else go('stays'); } }, 50);
      return;
    }
    if (e.target.closest('[data-m3-calc]')) { const b = $('#home-calculator'); if (b) { b.dataset.m3Open = '1'; M.soon(); setTimeout(() => b.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); } return; }
    if (e.target.closest('[data-m3-calc-toggle]')) { const b = $('#home-calculator'); if (b) { b.dataset.m3Open = b.dataset.m3Open === '1' ? '0' : '1'; M.soon(); } return; }
    const mt = e.target.closest('[data-m3-mt]');
    if (mt) { const id = mt.dataset.m3Mt; go('myMt'); waitClick(`[data-open-mt-project="${CSS.escape(id)}"]`); }
  });

  M.on((id) => { if (id === 'home') home(); });

  /* ---------------- 숙소 목록 ---------------- */
  const QUICK = [['barbecue', '바베큐'], ['pool', '수영장'], ['karaoke', '노래방'], ['field', '운동장'], ['parking', '주차']];
  let mapMode = false;
  function stays() {
    const view = $('#stays'); if (!view) return;
    const bar = $(':scope > .mp-searchbar', view); const section = $('.split-layout > section', view);
    if (!bar || !section) return;
    document.body.classList.toggle('m3-stays-map', mapMode);
    if (!mapMode && window.mpMobile?.setSheet && !section.classList.contains('m3-full')) { section.classList.add('m3-full'); try { window.mpMobile.setSheet('full'); } catch (e) {} }
    // 위: 검색 요약 + 필터 칩
    let top = $(':scope > .m3-stays-top', view);
    if (!top) {
      top = document.createElement('div'); top.className = 'm3-stays-top';
      top.innerHTML = `<button type="button" class="m3-ssum" data-m3-ssum aria-label="검색 조건 바꾸기"></button>
        <div class="m3-chips" role="group" aria-label="빠른 필터"><button type="button" class="m3-chip" data-m3-sfilter>${ic('filter', 16)}필터</button>${QUICK.map(([v, l]) => `<button type="button" class="m3-chip" data-m3-quick="${v}" aria-pressed="false">${l}</button>`).join('')}</div>`;
      bar.after(top);
    } else if (top.previousElementSibling !== bar) bar.after(top);
    const strong = $('.mp-sb-text strong', bar)?.textContent.trim() || '전체';
    const sub = $('.mp-sb-text span', bar)?.textContent.trim() || '';
    setHTML($('.m3-ssum', top), `<span class="i">${ic('search', 20, 2)}</span><span class="t"><b>${esc(strong)}</b><small>${esc(sub)}</small></span><span class="c">변경</span>`);
    $$('[data-m3-quick]', top).forEach((b) => { const on = !!$(`input[data-stay-filter][value="${b.dataset.m3Quick}"]`)?.checked; if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on)); });
    // 목록 머리: 개수 · 정렬 · 사장님 문의
    let head = $(':scope > .m3-lhead', section);
    if (!head) {
      head = document.createElement('div'); head.className = 'm3-lhead';
      head.innerHTML = `<strong></strong><label class="m3-sort"><span class="vh">정렬</span><select data-m3-ssort><option value="rec">추천순</option><option value="low">낮은 가격순</option><option value="high">높은 가격순</option><option value="max">최대 인원순</option></select>${ic('down', 16)}</label><button type="button" class="m3-ask" data-m3-ask>${ic('chat', 16)}사장님 문의</button>`;
      section.insertBefore(head, $('#stayList', section));
      try { $('select', head).value = sessionStorage.getItem('m3.staySort') || 'rec'; } catch (e) {}
    }
    const cards = $$('#stayList > .catalog-stay', section);
    setText($('strong', head), `숙소 ${cards.length}곳`);
    sortStays();
    // 카드: MT 담기 버튼을 사진 위로, 태그를 사진 아래 왼쪽에
    cards.forEach((c, i) => {
      if (!c.dataset.m3i) c.dataset.m3i = String(i);
      const photo = $$('.catalog-stay-photo', c).find((x) => x.offsetParent !== null || x.getClientRects().length) || $('.catalog-stay-photo', c); const mt = $('[data-add-mt-candidate]', c);
      if (photo && mt && mt.parentElement !== photo) photo.appendChild(keep(mt));
      if (mt) { const on = mt.classList.contains('active') || mt.getAttribute('aria-pressed') === 'true'; let t = $('.m3-mt-t', mt); if (!t) { mt.insertAdjacentHTML('beforeend', '<span class="m3-mt-t"></span>'); t = $('.m3-mt-t', mt); } setText(t, on ? 'MT에 담음' : 'MT 담기'); mt.classList.toggle('m3-on', on); }
    });
    // 지도 화면에서 목록으로 돌아오는 버튼
    if (!$(':scope > .m3-mapbtn', view)) view.insertAdjacentHTML('beforeend', `<button type="button" class="m3-mapbtn" data-m3-map>${ic('map', 18, 2)}<span>지도 보기</span></button>`);
    setText($('.m3-mapbtn span', view), mapMode ? '목록 보기' : '지도 보기');
  }
  function sortStays() {
    const list = $('#stayList'); const sel = $('[data-m3-ssort]'); if (!list || !sel) return;
    const mode = sel.value; const cards = $$(':scope > .catalog-stay', list); if (cards.length < 2) return;
    const price = (c) => Number(($('.catalog-stay-bottom > strong', c)?.firstChild?.textContent || '').replace(/[^\d]/g, '')) || 0;
    const maxp = (c) => Number((c.textContent.match(/최대\s*(\d+)/) || [])[1]) || 0;
    const sorted = [...cards].sort((a, b) => mode === 'low' ? price(a) - price(b) : mode === 'high' ? price(b) - price(a) : mode === 'max' ? maxp(b) - maxp(a) : Number(a.dataset.m3i || 0) - Number(b.dataset.m3i || 0));
    if (sorted.some((c, i) => c !== cards[i])) { cards.forEach(keep); sorted.forEach((c) => list.appendChild(c)); }
  }
  document.addEventListener('change', (e) => { const s = e.target.closest('[data-m3-ssort]'); if (!s) return; try { sessionStorage.setItem('m3.staySort', s.value); } catch (er) {} sortStays(); });
  document.addEventListener('click', (e) => {
    if (!document.body.classList.contains('m3')) return;
    if (e.target.closest('[data-m3-ssum]')) { $('#stays .mp-searchbar .mp-sb-main')?.click(); return; }
    if (e.target.closest('[data-m3-sfilter]')) { $('#stays .mp-searchbar .mp-sb-filter')?.click(); return; }
    const q = e.target.closest('[data-m3-quick]');
    if (q) { $(`input[data-stay-filter][value="${q.dataset.m3Quick}"]`)?.click(); setTimeout(M.soon, 40); return; }
    if (e.target.closest('[data-m3-ask]')) { ($('#stays > .page-heading [data-open-chat]') || $('#stays .rd-ask') || $('#stays [data-open-chat]'))?.click(); return; }
    if (e.target.closest('[data-m3-map]')) {
      mapMode = !mapMode;
      document.body.classList.toggle('m3-stays-map', mapMode);
      try { window.mpMobile?.setSheet?.(mapMode ? 'peek' : 'full'); } catch (er) {}
      window.scrollTo(0, 0); requestAnimationFrame(() => { try { window.dispatchEvent(new Event('resize')); } catch (er) {} });
      M.soon();
    }
  });
  M.on((id) => {
    if (id === 'stays') stays();
    else { if (mapMode) { mapMode = false; document.body.classList.remove('m3-stays-map'); } $('#stays .m3-full')?.classList.remove('m3-full'); }
  });

  /* ---------------- 숙소 상세 · 객실 상세 공통: 사진 위 버튼 ---------------- */
  const SVG2 = {
    flame: '<path d="M12 21c4 0 7-3 7-7 0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-5 5-5 8 0 4 3 7 7 7z"/>',
    wave: '<path d="M3 8c2 0 2-2 4.5-2S10 8 12 8s2-2 4.5-2S19 8 21 8"/><path d="M3 14c2 0 2-2 4.5-2s2.5 2 4.5 2 2-2 4.5-2 2.5 2 4.5 2"/><path d="M3 20c2 0 2-2 4.5-2s2.5 2 4.5 2 2-2 4.5-2 2.5 2 4.5 2"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>',
    car: '<path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v3H3z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    star: SVG_STAR(),
    pin: '<path d="M12 21s-7-6.3-7-12a7 7 0 0 1 14 0c0 5.7-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  };
  function SVG_STAR() { return '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'; }
  const ic2 = (n, sz = 20) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG2[n] || SVG2.star}</svg>`;
  const amenityIcon = (t) => /바베큐|바비큐|그릴/.test(t) ? 'flame' : /수영|풀/.test(t) ? 'wave' : /운동|족구|축구|체육/.test(t) ? 'ball' : /주차/.test(t) ? 'car' : /노래|마이크|노래방/.test(t) ? 'mic' : 'star';
  function heroButtons(root, mtBtn, shareBtn) {
    const heroEl = $(':scope > .mp-hero', root); if (!heroEl) return;
    let bar = $(':scope > .m3-hero-btns', heroEl);
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'm3-hero-btns';
      bar.innerHTML = `<button type="button" class="m3-cb" data-m3-back aria-label="뒤로">${ic('back', 20, 2.1)}</button><span></span>${shareBtn ? `<button type="button" class="m3-cb" data-m3-proxy="share" aria-label="공유">${ic('share', 20, 2)}</button>` : ''}${mtBtn ? `<button type="button" class="m3-cb" data-m3-proxy="mt" aria-label="내 MT에 담기">${ic('mark', 20, 2)}</button>` : ''}`;
      heroEl.appendChild(bar);
    }
    const mtc = $('[data-m3-proxy="mt"]', bar);
    if (mtc && mtBtn) mtc.classList.toggle('on', mtBtn.getAttribute('aria-pressed') === 'true' || mtBtn.classList.contains('active') || mtBtn.classList.contains('saved'));
  }

  function stayDetail() {
    const root = $('#stayDetailContent'); if (!root) return;
    const top = $(':scope > .stay-detail-top', root); if (!top) return;
    const mt = $('.button-row .mt-save-action', top); const share = $('.button-row .stay-share', top);
    heroButtons(root, mt, share);
    // 제목 영역: 새 숙소 표시 · 이름 · 주소 · 요약 · 시설 4칸
    const box = $(':scope > div:not(.m3-sd-head):not(.button-row)', top);
    const eyebrow = $('.eyebrow', box)?.textContent || '';
    const addr = eyebrow.split('·').slice(1).join('·').trim() || eyebrow;
    const metaPills = $$('.detail-meta .pill', box).map((p) => p.textContent.trim());
    const review = $('.stay-detail-review-summary', box)?.textContent.trim() || '';
    const isNew = /\(0\)/.test(review);
    let head = $(':scope > .m3-sd-head', top);
    if (!head) { head = document.createElement('div'); head.className = 'm3-sd-head'; top.prepend(head); }
    const title = $('.stay-detail-title', box)?.textContent.trim() || '';
    const avail = $$('.stay-facility-showcase .amenity-checklist li.available', root).map((li) => ($('strong', li) || li).textContent.trim()).slice(0, 4);
    setHTML(head, `${isNew ? '<span class="m3-badge">새 숙소 · 첫 리뷰를 기다려요</span>' : review ? `<button type="button" class="m3-badge rv" data-m3-proxy="review">${ic2('star', 13)} ${esc(review)}</button>` : ''}
      <h1>${esc(title)}</h1><p class="addr">${ic2('pin', 16)}${esc(addr)}</p>${metaPills.length ? `<p class="meta">${metaPills.map(esc).join(' · ')}</p>` : ''}
      ${avail.length ? `<div class="m3-facts">${avail.map((a) => `<span>${ic2(amenityIcon(a), 22)}<b>${esc(a)}</b></span>`).join('')}</div>` : ''}`);
    // 탭
    let tabs = $(':scope > .m3-sd-tabs', root);
    if (!tabs) {
      tabs = document.createElement('nav'); tabs.className = 'm3-sd-tabs'; tabs.setAttribute('aria-label', '숙소 정보');
      tabs.innerHTML = [['#mpRooms', '객실'], ['.stay-facility-showcase', '시설'], ['.mp-location', '위치'], ['#stayReviewsSection', '리뷰'], ['.detail-sections-bottom', '규정']].map(([t, l], i) => `<button type="button" data-m3-jump="${t}"${i ? '' : ' class="on"'}>${l}</button>`).join('');
      top.after(tabs);
    }
    // 객실 섹션: 머리 + 예약 오픈 안내를 객실 위로
    const rooms = $('#mpRooms', root); const availSec = $(':scope > .public-availability-section', root);
    if (rooms && availSec && availSec.nextElementSibling !== rooms) rooms.before(keep(availSec));
    $$('.room-option-card', rooms || root).forEach((c) => {
      const mtb = $('.mt-save-action', c); if (mtb && !mtb.dataset.m3) { mtb.dataset.m3 = '1'; mtb.setAttribute('aria-label', `${$('.room-option-title', c)?.textContent.trim() || '객실'} 내 MT에 담기`); }
    });
    // 사장님 문의 카드 (채팅 · 전화)
    const chat = $$('.button-row button', top).find((b) => /채팅/.test(b.textContent));
    const phone = $('.business-phone', box);
    let contact = $(':scope > .m3-contact', root);
    if (!contact) { contact = document.createElement('section'); contact.className = 'm3-contact'; root.appendChild(contact); }
    else if (contact.nextElementSibling) root.appendChild(contact);
    const num = (phone?.textContent.match(/[\d-]{8,}/) || [''])[0];
    setHTML(contact, `<div><strong>사장님께 문의하기</strong><p>객실 구성·추가 시설은 예약 전에 확인하세요</p></div>${chat ? `<button type="button" class="m3-cc" data-m3-proxy="chat" aria-label="사장님과 채팅">${ic('chat', 20)}</button>` : ''}${phone ? `<a class="m3-cc" href="${esc(phone.getAttribute('href') || 'tel:' + num)}" aria-label="전화 문의 ${esc(num)}">${ic2('phone', 20)}</a>` : ''}`);
    // 하단 바: 객실 선택하기 버튼 추가 (날짜 변경은 왼쪽 일정 영역을 누르면 열림)
    const db = $('.mp-detail-bar');
    if (db && !$('.m3-db-rooms', db)) db.insertAdjacentHTML('beforeend', '<button type="button" class="m3-db-rooms" data-m3-jump="#mpRooms">객실 선택하기</button>');
  }

  function roomDetail() {
    const root = $('#roomDetailContent'); if (!root) return;
    const card = $('.room-reserve-card', root);
    const mt = card && $('.mt-save-action', card);
    heroButtons(root, mt, null);
    // 기본 숙박비 아래 안내 문구
    if (card && !$('.m3-rc-note', card)) card.insertAdjacentHTML('beforeend', '<p class="m3-rc-note">모티프에서는 객실 기본금만 결제해요. 추가 인원·부대시설은 현장에서 숙소에 직접 결제해요.</p>');
    const db = $('.mp-detail-bar');
    if (db && mt) {
      let b = $('.m3-db-mt', db);
      if (!b) { db.insertAdjacentHTML('afterbegin', `<button type="button" class="m3-db-mt" data-m3-proxy="roommt" aria-label="내 MT에 담기">${ic('mark', 20, 2)}</button>`); b = $('.m3-db-mt', db); }
      b.classList.toggle('on', mt.getAttribute('aria-pressed') === 'true' || mt.classList.contains('active'));
    }
  }
  document.addEventListener('click', (e) => {
    if (!document.body.classList.contains('m3')) return;
    const j = e.target.closest('[data-m3-jump]');
    if (j) {
      const el = $(`#stayDetailContent ${j.dataset.m3Jump}`) || $(j.dataset.m3Jump);
      if (el) { const y = el.getBoundingClientRect().top + window.scrollY - 56; window.scrollTo({ top: y, behavior: 'smooth' }); }
      $$('.m3-sd-tabs button').forEach((b) => b.classList.toggle('on', b === j)); return;
    }
    if (e.target.closest('[data-m3-back]')) { const v = $('main > .view.active'); const b = v && $(':scope > [data-history-back], :scope > .mp-back, :scope > .back-btn', v); b ? b.click() : history.back(); return; }
    const p = e.target.closest('[data-m3-proxy]'); if (!p) return;
    const k = p.dataset.m3Proxy;
    if (k === 'share') $('#stayDetailContent .stay-share')?.click();
    else if (k === 'mt') ($('#stayDetailContent .stay-detail-top .button-row .mt-save-action') || $('#roomDetailContent .room-reserve-card .mt-save-action'))?.click();
    else if (k === 'chat') $$('#stayDetailContent .stay-detail-top .button-row button').find((b) => /채팅/.test(b.textContent))?.click();
    else if (k === 'review') $('#stayDetailContent .stay-detail-review-summary')?.click();
    else if (k === 'roommt') $('#roomDetailContent .room-reserve-card .mt-save-action')?.click();
    setTimeout(M.soon, 80);
  });
  M.on((id) => { if (id === 'stayDetail') stayDetail(); if (id === 'roomDetail') roomDetail(); });

  /* ---------------- 공통: 번호 카드로 묶기 (예약·장바구니 등) ---------------- */
  function card(parent, key, n, title, nodes, before) {
    nodes = nodes.filter(Boolean); if (!nodes.length) return null;
    let c = $(`:scope > .m3-card[data-k="${key}"]`, parent);
    if (!c) {
      c = document.createElement('section'); c.className = 'm3-card'; c.dataset.k = key;
      c.innerHTML = `<div class="m3-card-h">${n ? `<span class="n">${n}</span>` : ''}<h2>${esc(title)}</h2></div>`;
      (before && before.parentElement === parent) ? parent.insertBefore(c, before) : parent.insertBefore(c, nodes[0].parentElement === parent ? nodes[0] : null);
    }
    nodes.forEach((nd) => { if (nd.parentElement !== c) c.appendChild(keep(nd)); });
    return c;
  }
  M.card = card;
  function payBar(form, submit, amountText) {
    if (!submit) return;
    submit.classList.add('m3-paybtn');
    const t = amountText ? `${amountText} 결제하기` : '결제하기';
    if (!submit.dataset.m3orig) submit.dataset.m3orig = submit.textContent.trim();
    if (submit.textContent.trim() !== t && !submit.disabled && /결제/.test(submit.dataset.m3orig)) submit.textContent = t;
  }

  /* ---------------- 예약하기 ---------------- */
  function booking() {
    const form = $('#bookingForm'); if (!form) return;
    const heading = $(':scope > .page-heading', form);
    if (heading && !heading.dataset.m3) { heading.dataset.m3 = '1'; heading.classList.add('m3-lead'); }
    const grid = $(':scope .form-grid', form);
    const facility = grid && $('#bookingFacility', grid)?.closest('label');
    const memo = $('#bookingMemo', form)?.closest('label');
    const firstAfter = $(':scope > .checkout-service-period', form);
    card(form, 'room', 1, '예약 객실', [$(':scope > .rd-booking-room', form) || $('.m3-card[data-k=room] .rd-booking-room', form)]);
    card(form, 'prep', 2, '준비 방식', [$(':scope > .preparation-context', form) || $('.m3-card[data-k=prep] .preparation-context', form)]);
    card(form, 'who', 3, '예약자 정보', [$(':scope > .rd-grid3', form) || $('.m3-card[data-k=who] .rd-grid3', form)]);
    card(form, 'when', 4, '일정·인원', [grid]);
    const c5 = card(form, 'req', 5, '이용 시설·요청사항', [facility, memo], firstAfter);
    card(form, 'pts', 6, '포인트·할인', [$(':scope > .checkout-benefits', form) || $('.m3-card[data-k=pts] .checkout-benefits', form)], firstAfter);
    // 최종 금액 요약을 동의 위로
    const aside = $('#booking .checkout-layout > aside.summary-panel') || $('#booking .m3-sum');
    if (aside && aside.parentElement !== form) { aside.classList.add('m3-sum'); form.insertBefore(keep(aside), firstAfter || $(':scope > .checkout-legal-notice', form)); }
    const total = $('#bookingSummary .summary-line.total strong')?.textContent.trim();
    payBar(form, $(':scope > button[type=submit]', form), total);
    void c5;
  }
  M.on((id) => { if (id === 'booking') booking(); });

  /* ---------------- 장보기 ---------------- */
  function market() {
    const view = $('#market'); if (!view) return;
    const intro = $('#marketIntro', view); const src = intro && $('.market-intro', intro);
    if (!src) return;
    const st = S(); const store = st?.selectedStore || {};
    const name = $('h2', src)?.textContent.trim() || store.name || '제휴 마트';
    const ebEl = $('.eyebrow', src);
    const k = (ebEl ? [...ebEl.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim() : '') || '제휴 마트';
    const desc = store.intro || '';
    let box = $(':scope > .m3-store', intro);
    if (!box) { box = document.createElement('div'); box.className = 'm3-store'; intro.prepend(box); }
    const btns = $$('.button-row button', src);
    const has = (re) => btns.some((b) => re.test(b.textContent));
    setHTML(box, `<div class="m3-store-card">
      <div class="m3-store-top"><span class="m3-store-ic">${ic('pick', 24)}</span><div><p>${esc(k)}</p><h2>${esc(name)}</h2></div>${has(/매장/) ? `<button type="button" data-m3-mk="info">매장·배송 안내${ic('right', 15)}</button>` : ''}</div>
      <p class="m3-store-desc">${esc(desc ? desc + ' ' : '')}주문 후 매장에서 픽업해요. 숙소 배송은 매장에 문의해주세요.</p>
      <div class="m3-store-btns">${has(/문의/) ? `<button type="button" data-m3-mk="ask">${ic('chat', 15)}장보기 문의</button>` : ''}${has(/리뷰/) ? `<button type="button" data-m3-mk="review">${ic('star', 15)}장보기 리뷰</button>` : ''}</div></div>
      ${has(/추천/) ? `<button type="button" class="m3-reco" data-m3-mk="reco"><span><small>인원별 추천 주문량</small><b>우리 인원이면 얼마나 사야 할까요?</b><em>고기 · 주류 · 음료 수량을 한 번에 담아요</em></span><i>${ic('right', 20, 2.2)}</i></button>` : ''}`);
    productCards(view, $('#marketProducts', view));
  }
  function productCards(view, prod) {
    if (!prod) return;
    const st = S();
    // 상품 개수 · 정렬 줄
    const sortBar = prod && $(':scope > .mp-sort-bar', prod);
    if (sortBar && !$('.m3-count', sortBar)) sortBar.insertAdjacentHTML('afterbegin', '<span class="m3-count"></span>');
    if (sortBar) setText($('.m3-count', sortBar), `상품 ${$$('.product-card', prod).length}개`);
    // 상품 카드: 담긴 상품은 수량 조절 버튼으로
    const cart = st?.cart || [];
    $$('.product-card', prod).forEach((c) => {
      const act = $('.product-cart-action', c); if (!act) return;
      const pid = act.dataset.addProduct || act.dataset.productId || '';
      const variants = c.classList.contains('has-variants');
      const item = !variants && pid ? cart.find((x) => x.productId === pid) : null;
      let stp = $(':scope .m3-step', c);
      if (item && item.qty > 0) {
        let rules = { step: 1, minimum: 1 }; try { if (typeof productOrderRules === 'function' && typeof findProduct === 'function') rules = productOrderRules(findProduct(pid).product); } catch (e) {}
        const html = `${item.qty <= rules.minimum ? `<button type="button" data-cart-remove="${esc(pid)}" aria-label="장바구니에서 빼기">${ic('minus', 16, 2.2)}</button>` : `<button type="button" data-cart-change="${esc(pid)}" data-delta="-${rules.step}" aria-label="수량 줄이기">${ic('minus', 16, 2.2)}</button>`}<b>${item.qty}</b><button type="button" data-cart-change="${esc(pid)}" data-delta="${rules.step}" aria-label="수량 늘리기">${ic('plus', 16, 2.2)}</button>`;
        if (!stp) { stp = document.createElement('div'); stp.className = 'm3-step'; $('.home-product-image', c)?.after(stp); }
        setHTML(stp, html);
        c.classList.add('m3-in-cart');
      } else { stp?.remove(); c.classList.remove('m3-in-cart'); }
      if (!$('.m3-add-t', act)) act.insertAdjacentHTML('beforeend', '<span class="m3-add-t">담기</span>');
    });
    // 아래 장바구니 바
    let bar = $(':scope > .m3-cartbar', view);
    const count = cart.reduce((a, x) => a + (Number(x.qty) || 0), 0);
    let total = 0; try { total = typeof cartTotal === 'function' ? cartTotal() : 0; } catch (e) {}
    if (!bar) { view.insertAdjacentHTML('beforeend', '<button type="button" class="m3-cartbar" data-route="cart"></button>'); bar = $(':scope > .m3-cartbar', view); }
    bar.hidden = !count;
    setHTML(bar, `<span class="n">${cart.length}</span><span class="t">${won(total)}</span><span class="go">주문하기</span>`);
  }
  M.ic = ic;
  document.addEventListener('click', (e) => {
    if (!document.body.classList.contains('m3')) { return; }
    const b = e.target.closest('[data-m3-mk]');
    if (b) {
      const btns = $$('#marketIntro .market-intro .button-row button');
      const pick = { info: /매장/, ask: /문의/, review: /리뷰/, reco: /추천/ }[b.dataset.m3Mk];
      btns.find((x) => pick.test(x.textContent))?.click(); return;
    }
    if (e.target.closest('[data-cart-change],[data-cart-remove],.product-cart-action,[data-add-product]')) setTimeout(M.soon, 60);
  });
  M.on((id) => { if (id === 'market') market(); });
  /* ---------------- 매장 상세 (장보기 목록과 같은 카드 · 수량 · 장바구니 바) ---------------- */
  function storeDetail() {
    const view = $('#storeDetail'); if (!view) return;
    productCards(view, $('#storeDetailContent', view));
  }
  M.on((id) => { if (id === 'storeDetail') storeDetail(); });

  /* ---------------- 상품 상세 ---------------- */
  function product() {
    const root = $('#productDetailContent'); if (!root) return;
    const panel = $('.product-detail .info-panel', root); if (!panel) return;
    const p = S()?.selectedProduct || {}; const store = S()?.selectedStore || {};
    const head = $('.mp-product-head', panel);
    if (head && !head.dataset.m3) { head.dataset.m3 = '1'; }
    if (head) setText(head, [p.category, store.name].filter(Boolean).join(' · ') || head.textContent);
    const price = $(':scope > .price', panel);
    let badges = $(':scope > .m3-pbadges', panel);
    if (price && !badges) { price.insertAdjacentHTML('afterend', '<div class="m3-pbadges"></div>'); badges = $(':scope > .m3-pbadges', panel); }
    const alcohol = !!$('.adult-purchase-notice', root);
    setHTML(badges, `${alcohol ? '<span class="w">성인 본인 현장 수령</span>' : ''}<span>매장 픽업</span>`);
    // 섹션 탭
    const first = $(':scope > .product-information-section', root);
    let tabs = $(':scope > .m3-ptabs', root);
    if (first && !tabs) {
      tabs = document.createElement('nav'); tabs.className = 'm3-ptabs'; tabs.setAttribute('aria-label', '상품 정보');
      first.before(tabs);
    }
    const nrv = ($('#productReviewsSection .section-top p', root)?.textContent.match(/\((\d+)\)/) || [])[1] || '0';
    setHTML(tabs, `<button type="button" data-m3-pjump=".product-information-section" class="on">상세 정보</button><button type="button" data-m3-pjump=".market-refund-section">취소·환불</button><button type="button" data-m3-pjump="#productReviewsSection">리뷰 ${esc(nrv)}</button>`);
  }
  document.addEventListener('click', (e) => {
    const j = e.target.closest('[data-m3-pjump]'); if (!j) return;
    const el = $(`#productDetailContent ${j.dataset.m3Pjump}`); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: 'smooth' });
    $$('.m3-ptabs button').forEach((b) => b.classList.toggle('on', b === j));
  });
  M.on((id) => { if (id === 'productDetail') product(); });

  /* ---------------- 장바구니 ---------------- */
  function cartPage() {
    const view = $('#cart'); if (!view) return;
    const list = $('#cartItems', view); const sec = list?.parentElement;
    if (sec && !$(':scope > .m3-cart-h', sec)) sec.insertAdjacentHTML('afterbegin', `<div class="m3-cart-h">${ic('pick', 19)}<strong></strong><span>매장 픽업</span><button type="button" data-route="market">상품 더 담기</button></div>`);
    if (sec) { sec.classList.add('m3-cartbox'); setText($('.m3-cart-h strong', sec), $('.cart-store-name', list)?.textContent.trim() || S()?.selectedStore?.name || '대성 공판장'); sec.classList.toggle('m3-empty', !$('.cart-row', list)); }
    const form = $('#orderForm', view); if (!form) return;
    const h2 = $(':scope > h2', form); if (h2) h2.classList.add('m3-hide-h');
    const labels = $$(':scope > label:not(.checkbox-row)', form).concat($$('.m3-card[data-k=pick] > label', form));
    card(form, 'pick', 0, '수령 정보', labels, $(':scope > .checkout-benefits', form) || $(':scope > .m3-card[data-k=pts]', form));
    card(form, 'pts', 0, '포인트·할인', [$(':scope > .checkout-benefits', form) || $('.m3-card[data-k=pts] .checkout-benefits', form)]);
    const sum = $('#cartSummary', form)?.closest('form > div') || $('#cartSummary', form);
    if (sum) sum.classList.add('m3-sum');
    const total = $('#cartSummary .summary-line.total strong', form)?.textContent.trim();
    payBar(form, $(':scope > button[type=submit]', form), total && total !== '0원' ? total : '');
  }
  M.on((id) => { if (id === 'cart') cartPage(); });

  /* ---------------- 내 MT 목록 ---------------- */
  function mtList() {
    const dir = $('#mtProjectDirectory'); if (!dir || dir.hidden || !dir.offsetParent) return;
    const list = (typeof mtProjectList === 'function') ? mtProjectList() : [];
    $$('.mt-project-card', dir).forEach((c) => {
      const id = c.dataset.openMtProject; const pr = list.find((x) => String(x.id) === String(id)); if (!pr) return;
      const dd = dday(pr.starts_on);
      const budget = Number(pr.estimated_budget || 0); let spent = 0; try { spent = mtProjectSpend(pr); } catch (e) {}
      const pct = budget ? Math.round(spent / budget * 100) : 0;
      let top = $(':scope > .m3-mtc-top', c);
      if (!top) { c.insertAdjacentHTML('afterbegin', '<span class="m3-mtc-top"></span>'); top = $(':scope > .m3-mtc-top', c); }
      const label = pr.status === 'completed' ? '완료된 MT' : pr.is_owner === false ? '초대받은 MT · 보기 전용' : '준비 중';
      setHTML(top, `${dd && pr.status !== 'completed' ? `<em class="${/D-([1-9]|1[0-4])$|D-DAY/.test(dd) ? 'soon' : ''}">${dd}</em>` : ''}<span>${esc(label)}</span>`);
      let bar = $(':scope .m3-mtc-bar', c);
      const bud = $('.mt-project-card-budget', c);
      if (bud && !bar) { bud.querySelector('strong')?.insertAdjacentHTML('afterend', '<i class="m3-mtc-bar"><b></b></i>'); bar = $(':scope .m3-mtc-bar', c); }
      if (bar) { const w = Math.min(100, pct) + '%'; const b = $('b', bar); if (b.style.width !== w) b.style.width = w; bar.classList.toggle('over', pct > 100); }
      c.classList.toggle('m3-over', pct > 100);
    });
  }
  M.on((id) => { if (id === 'myMt') mtList(); });

  /* ---------------- 내 MT 상세 ---------------- */
  function mtDetail() {
    const ws = $('#mtProjectWorkspace');
    const on = !!ws && !ws.hidden && !!ws.offsetParent;
    const body = document.body;
    const was = body.classList.contains('m3-mt-detail');
    body.classList.toggle('m3-mt-detail', on);
    if (was !== on) setTimeout(M.soon, 0);
    if (!on) return;
    body.classList.remove('m3-tab'); body.classList.add('m3-sub');
    setText($('header.site-header .m3-title'), '');
    const pr = S()?.mtProject || {};
    const hero = $('.mt-project-hero', ws);
    if (hero) {
      const eb = $('.eyebrow', hero);
      let dd = $('.m3-dd', hero);
      const d = pr.status === 'completed' ? '' : dday(pr.starts_on);
      if (eb && !dd) { eb.insertAdjacentHTML('beforebegin', '<span class="m3-dd"></span>'); dd = $('.m3-dd', hero); }
      if (dd) { setText(dd, d); dd.hidden = !d; }
    }
    const panel = $('.mt-budget-panel', ws);
    if (panel && !$('.m3-bp-btns', panel)) {
      panel.insertAdjacentHTML('beforeend', '<div class="m3-bp-btns"><button type="button" data-m3-mtx="excel">예결산 엑셀 받기</button><button type="button" data-m3-mtx="costs">비용 자세히</button></div>');
    }
    let tabs = $(':scope > .m3-mt-tabs', ws);
    if (!tabs) {
      tabs = document.createElement('nav'); tabs.className = 'm3-mt-tabs'; tabs.setAttribute('aria-label', '내 MT 메뉴');
      tabs.innerHTML = [['top', '전체'], ['#mtCandidateComparison', '숙소'], ['#mtShoppingItems', '장보기'], ['#mtTimeline', '일정'], ['#mtNoticeList', '공지'], ['#mtOtherCosts', '기타 비용']].map(([t, l], i) => `<button type="button" data-m3-mtj="${t}"${i ? '' : ' class="on"'}>${l}</button>`).join('');
      (panel || hero)?.after(tabs);
    }
  }
  document.addEventListener('click', (e) => {
    const x = e.target.closest('[data-m3-mtx]');
    if (x) {
      if (x.dataset.m3Mtx === 'excel') ($$('#mtProjectWorkspace .mt-side-links button').find((b) => /엑셀|예결산/.test(b.textContent)) || $$('#mtProjectWorkspace button').find((b) => /엑셀/.test(b.textContent) && !b.closest('.m3-bp-btns')))?.click();
      else { const el = $('#mtOtherCosts'); el && window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 70, behavior: 'smooth' }); }
      return;
    }
    const j = e.target.closest('[data-m3-mtj]'); if (!j) return;
    if (j.dataset.m3Mtj === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
    else { const el = $(j.dataset.m3Mtj); const box = el && (el.closest('.rd-mt-card, .mt-side-section, .mt-section') || el); box && window.scrollTo({ top: box.getBoundingClientRect().top + scrollY - 110, behavior: 'smooth' }); }
    $$('.m3-mt-tabs button').forEach((b) => b.classList.toggle('on', b === j));
  });
  M.on((id) => { if (id === 'myMt') mtDetail(); else document.body.classList.remove('m3-mt-detail'); });

  /* ---------------- 마이페이지 ---------------- */
  function mypage() {
    const view = $('#mypage'); if (!view) return;
    const hub = $('.mypage-hub', view); if (!hub) return;
    const prof = window.motfCurrentUserProfile || {};
    const name = prof.display_name || prof.full_name || prof.name || '';
    let card = $(':scope > .m3-prof', view);
    if (!card) { card = document.createElement('div'); card.className = 'm3-prof'; hub.before(card); }
    const pts = $('header [data-point-balance]')?.textContent.trim() || '0P';
    const mts = (typeof mtProjectList === 'function') ? mtProjectList().filter((p) => p.status !== 'completed').length : 0;
    const cartN = (S()?.cart || []).length;
    setHTML(card, `<div class="m3-prof-top"><span class="av">${esc((name || '나').slice(0, 1))}</span><div><strong>${esc(name || '로그인이 필요해요')}</strong>${prof.username ? `<p>${esc(prof.username)}</p>` : ''}</div><button type="button" data-route="myAccount">계정</button></div>
      <div class="m3-prof-stats"><button type="button" data-route="myUsage"><small>포인트</small><b>${esc(pts)}</b></button><button type="button" data-route="myMt"><small>진행 중인 MT</small><b>${mts}개</b></button><button type="button" data-route="cart"><small>장바구니</small><b>${cartN}개</b></button></div>`);
    const logout = $('.mypage-logout-btn', view);
    if (logout && logout.parentElement !== view) { logout.classList.add('m3-logout'); view.appendChild(keep(logout)); }
  }
  M.on((id) => { if (id === 'mypage') mypage(); });
})();
