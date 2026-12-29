/* 모티프 PC 리디자인 (데모 기준) — 화면 폭 700px 이상에서만 동작. 휴대폰 화면은 건드리지 않음.
   커뮤니티 안쪽 화면(레크 목록·레크 상세·게시판·글 상세)에 커뮤니티와 같은 머리(제목·탭)와 오른쪽 카드를 붙입니다.
   레크 카드는 기존 레크 데이터로 다시 그리고, 누르면 기존 상세 화면이 열립니다(기존 data-activity-id 동작 그대로).
   화면 폭이 700px 아래로 바뀌면 옮겼던 요소를 원래 자리로 되돌립니다. */
(() => {
  const mq = matchMedia('(min-width: 700px)');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VIEWS = ['recreation', 'activityDetail', 'boardDetail', 'postDetail'];
  const TYPES = [['icebreak', '아이스브레이킹'], ['team', '팀 대항'], ['solo', '개인전']];
  const moodKey = (m) => (m === 'icebreak' ? 'icebreak' : m === 'team' ? 'team' : 'solo');
  const typeLabel = (m) => TYPES.find(([k]) => k === moodKey(m))[1];
  let gameType = '전체';

  const tabs = (current) => `<nav class="pcc-tabs" aria-label="커뮤니티 메뉴">${[['home', '홈', 'data-community-section=""'], ['recreation', '레크', 'data-route="recreation"'], ['together', '같이 가요', 'data-community-section="together"'], ['boards', '게시판', 'data-pcc-boards'], ['records', '다른 MT 기록', 'data-community-section="records"']]
    .map(([k, l, a]) => `<button type="button" ${a} class="${k === current ? 'on' : ''}" ${k === current ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav>`;
  const side = () => `<aside class="pcc-side" aria-label="준비 도구"><section class="pcc-card"><h2>인원별 추천 주문량</h2><p>참여 인원과 식사 스타일을 넣으면 고기·주류·음료를 얼마나 사면 될지 알려드려요.</p><button type="button" class="pcc-more" data-local-meal>계산해보기 ›</button></section><section class="pcc-card"><h2>MT 실전 정보</h2><p>대성리 교통·픽업·편의시설처럼 현장에서 필요한 정보를 한곳에서 확인하세요.</p><button type="button" class="pcc-more" data-board-id="field-info">자세히 보기 ›</button></section><section class="pcc-card"><h2>다른 MT 기록</h2><p>비슷한 인원·예산의 MT는 어떻게 준비했을까요?</p><button type="button" class="pcc-more" data-community-section="records">기록 둘러보기 ›</button></section></aside>`;

  // ----- 옮긴 요소 기억 / 되돌리기 -----
  const homes = new Map();
  const keep = (n) => { if (n && !homes.has(n)) homes.set(n, { p: n.parentNode, next: n.nextSibling }); return n; };
  function restore() {
    [...homes.entries()].reverse().forEach(([n, h]) => { try { if (h.p && h.p.isConnected) h.p.insertBefore(n, h.next && h.next.parentNode === h.p ? h.next : null); } catch (e) {} });
    homes.clear();
    $$('[data-pcr-made]').forEach((n) => n.remove());
    $$('.pcs-hidden-select').forEach((n) => n.classList.remove('pcs-hidden-select'));
    VIEWS.forEach((id) => document.getElementById(id)?.classList.remove('pcr-on'));
  }

  // 화면마다: 머리 + [본문 | 오른쪽 카드]
  function shell(view, current, title, caption) {
    let head = $(':scope > .pcc-head', view);
    if (!head) { head = document.createElement('header'); head.className = 'pcc-head'; head.dataset.pcrMade = '1'; view.prepend(head); }
    const html = `<h1>${esc(title)}</h1><p>${esc(caption)}</p>${tabs(current)}`;
    if (head.dataset.html !== html) { head.innerHTML = html; head.dataset.html = html; }
    let split = $(':scope > .pcc-split', view);
    if (!split) {
      split = document.createElement('div'); split.className = 'pcc-split'; split.dataset.pcrMade = '1';
      split.innerHTML = `<div class="pcc-main"></div>${side()}`;
      head.after(split);
    }
    const main = $('.pcc-main', split);
    [...view.children].forEach((n) => { if (n !== head && n !== split && !n.dataset.pcrMade) main.appendChild(keep(n)); });
    view.classList.add('pcr-on');
    return main;
  }

  // ----- 레크 목록 -----
  function recreation(view) {
    const main = shell(view, 'recreation', '레크레이션', '처음 만난 사이도, 늘 보던 사이도 즐겁게. 우리 인원에 맞는 레크를 골라보세요.');
    if (view.classList.contains('compose-mode')) return;
    const dir = $('#activityDirectory', main); if (!dir) return;
    const list = (typeof activities !== 'undefined' && Array.isArray(activities)) ? activities : [];
    const present = TYPES.filter(([k]) => list.some((g) => moodKey(g.mood) === k));
    if (gameType !== '전체' && !present.some(([, l]) => l === gameType)) gameType = '전체';
    const shown = list.filter((g) => gameType === '전체' || typeLabel(g.mood) === gameType);
    const likes = (id) => { try { return reactionSummary('activity', id).likes; } catch (e) { return 0; } };
    const html = `<div class="pcc-sec-h"><div><h2>추천 레크레이션 <span class="pcc-count">${list.length}</span></h2><p>카드를 누르면 진행 방법과 준비물을 볼 수 있어요.</p></div><div class="pcc-acts"><button type="button" class="pcc-btn dark" data-pcr-recommend>레크 추천하기</button></div></div>
      <div class="pcc-chips" role="group" aria-label="레크 종류">${['전체', ...present.map(([, l]) => l)].map((l) => `<button type="button" class="pcc-chip ${gameType === l ? 'on' : ''}" data-pcr-game="${l}" aria-pressed="${gameType === l}">${l}</button>`).join('')}</div>
      ${shown.length ? `<div class="pcc-games">${shown.map((g) => `<button type="button" class="pcc-game" data-activity-id="${esc(g.id)}"><span class="pcc-tag ${moodKey(g.mood) === 'team' ? 'beige' : moodKey(g.mood) === 'solo' ? 'blue' : ''}">${typeLabel(g.mood)}</span><b>${esc(g.title)}</b><span class="pcc-game-note">${esc(g.note || '')}</span><span class="pcc-game-meta">${esc(g.people)} · ${esc(g.time)}${g.space === 'indoor' ? ' · 실내' : g.space === 'outdoor' ? ' · 야외' : ''}</span><span class="pcc-game-react">공감 ${likes(g.id)} · 댓글 ${(g.comments || []).length}</span></button>`).join('')}</div>`
        : `<p class="pcc-empty">${list.length ? '이 종류의 레크가 아직 없어요.' : '등록된 레크레이션이 없습니다.'}</p>`}`;
    let box = $('.pcr-games', main);
    if (!box) { box = document.createElement('section'); box.className = 'pcr-games'; box.dataset.pcrMade = '1'; dir.before(box); }
    if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }
  }

  // ----- 레크 상세 / 게시판 / 글 상세 -----
  function boardInfo() {
    const head = $('#boardDetailHeader');
    const title = $('h1, h2', head)?.textContent.trim() || '게시판';
    const caption = $('p', head)?.textContent.trim() || '';
    return { title, caption };
  }
  function boardDetail(view) {
    const { title, caption } = boardInfo();
    shell(view, 'boards', title, caption || 'MT 팀끼리 필요한 정보를 나눠요.');
  }
  function postDetail(view) {
    shell(view, 'boards', '게시판', '익명으로 묻고 답해요. 서로 존중하는 말로 써주세요.');
  }
  function activityDetail(view) {
    shell(view, 'recreation', '레크레이션', '진행 방법과 준비물을 확인하고, 우리 MT에 담아보세요.');
  }


  // ===================== 홈 (PC) =====================
  const won = (n) => Math.round(n).toLocaleString('ko-KR') + '원';
  const num = (v) => Number(String(v ?? '').replace(/[^0-9.-]/g, '')) || 0;
  const fire = (el, v) => { if (!el) return; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  const shares = [50, 30, 15, 5];
  const labels = ['숙소','장보기','이동·교통','준비물'];
  const colors = ['stay','grocery','travel','other'];
  function homeBudget(view) {
    const band = $('#home-calculator', view); if (!band) return;
    const people = $('[data-input=people]', band), bud = $('[data-input=budget]', band);
    if (!people || !bud) return;
    let box = $('.pch-budget', band);
    if (!box) {
      box = document.createElement('div'); box.className = 'pch-budget wrap'; box.dataset.pcrMade = '1';
      box.innerHTML = `<div class="pch-b-left"><p class="pch-kick">예산 계산기</p><h2>우리 MT, 얼마면 될까요?</h2><p class="pch-desc">항목별 배정 금액을 합산해 1인 비용을 계산해요.</p>
        <div class="pch-b-ins"><label><span>인원</span><input type="number" inputmode="numeric" min="2" max="200" data-pch-people></label><label><span>전체 예산 (원)</span><input type="text" inputmode="numeric" data-pch-budget></label></div>
        <button type="button" class="pch-b-go" data-pch-continue>내 MT에서 자세히 계산하기 →</button></div>
        <div class="pch-b-res"><div class="pch-b-top"><span>1인 예상</span><b data-pch-per></b></div><div class="pch-b-bar"></div><div class="pch-b-legend"></div><div class="pch-b-row pch-b-left2"><span>남는 예산</span><b data-pch-left></b></div><p class="pch-b-note">내 MT 만들기에는 인원과 전체 예산만 반영돼요.</p></div>`;
      band.prepend(box);
      const pin = $('[data-pch-people]', box), bin = $('[data-pch-budget]', box);
      pin.addEventListener('change', () => { const n = Math.max(2, Math.min(200, Math.round(num(pin.value)) || 2)); pin.value=n; fire(people, n); soon(); });
      bin.addEventListener('input', () => {
        const n=Math.min(100000000,Number(bin.value.replace(/\D/g,''))||0);
        bin.value=n?n.toLocaleString('ko-KR'):'';
        fire(bud,n);
        homeBudget(view);
      });
      bin.addEventListener('change', () => { fire(bud, Math.max(0, Math.min(100000000, num(bin.value)))); soon(); });
      $('[data-pch-continue]',box).addEventListener('click',()=> $('[data-mt-from-estimate]',band)?.click());
      $('.pch-b-legend',box).innerHTML=labels.map((label,i)=>`<label class="pch-b-row"><span><i class="part-${colors[i]}"></i>${label}</span><input aria-label="${label} 예산 비율" type="range" min="0" max="100" data-share="${i}"><b></b></label>`).join('');
      box.addEventListener('input',({target})=>{
        if(!target.matches('[data-share]'))return;
        shares[Number(target.dataset.share)]=Number(target.value);
        homeBudget(view);
      });
    }
    const pin = $('[data-pch-people]', box), bin = $('[data-pch-budget]', box);
    if (document.activeElement !== pin) pin.value = people.value;
    if (document.activeElement !== bin) bin.value = num(bud.value).toLocaleString('ko-KR');
    const B = num(bud.value), N = Math.max(1, num(people.value));
    const parts=shares.map((share,i)=>({amt:Math.floor(B*share/100),cls:'part-'+colors[i]}));
    const used = parts.reduce((a, p) => a + p.amt, 0);
    const set = (sel, t) => { const e = $(sel, box); if (e && e.textContent !== t) e.textContent = t; };
    set('[data-pch-per]', won(used / N));
    set('.pch-b-left2 span',used>B?'초과 예산':'남는 예산');
    set('[data-pch-left]',won(Math.abs(B-used)));
    $('.pch-b-left2',box).classList.toggle('over',used>B);
    const bar = parts.map((p) => `<span class="${p.cls}" style="width:${B ? Math.min(100, p.amt / Math.max(used,B) * 100).toFixed(2) : 0}%"></span>`).join('');
    const barEl = $('.pch-b-bar', box), legEl = $('.pch-b-legend', box);
    if (barEl.dataset.chart !== bar) { barEl.dataset.chart=bar; barEl.innerHTML=bar; }
    $$('[data-share]',legEl).forEach((input,i)=>{
      input.value=shares[i];
      const value=shares[i]+'% · '+won(parts[i].amt);
      input.setAttribute('aria-valuetext',value);
      if(input.nextElementSibling.textContent!==value)input.nextElementSibling.textContent=value;
    });
  }
  function home(view) {
    const mk = $('#home-market .home-section-top', view);
    if (mk) {
      const h2 = $('h2', mk); if (h2 && h2.textContent !== 'MT 장보기') h2.textContent = 'MT 장보기';
    }
    // 커뮤니티 미리보기 카드 문구 (리디자인과 같게)
    const pk = $('.home-play-guide>p', view); if (pk && pk.textContent !== '레크 플레이북') pk.textContent = '레크 플레이북';
    homeBudget(view);
  }

  // 맨 아래 정보: Instagram·입점 문의·건의사항 버튼을 오른쪽 한 줄로 모음
  function footer() {
    const f = $('footer.site-footer'); if (!f) return;
    const ig = $('.footer-instagram', f), cl = $('.footer-contact-links', f);
    if (!ig || !cl) return;
    let row = $('.pcf-btns', f);
    if (!row) { row = document.createElement('div'); row.className = 'pcf-btns'; row.dataset.pcrMade = '1'; f.appendChild(row); }
    if (ig.parentElement !== row) row.appendChild(keep(ig));
    if (cl.parentElement !== row) row.appendChild(keep(cl));
  }

  // ===================== 내 MT (PC) =====================
  function mtCover(project) {
    const list = (typeof stays !== 'undefined' && Array.isArray(stays)) ? stays : [];
    for (const it of project?.items || []) {
      const st = list.find((x) => (x.rooms || []).some((r) => String(r.id) === String(it.reference_id)));
      if (st) return st.images?.[0] || st.image || '';
    }
    return '';
  }
  function mtCounts(project) {
    const list = (typeof stays !== 'undefined' && Array.isArray(stays)) ? stays : [];
    let stay = 0, shop = 0;
    for (const it of project?.items || []) {
      if (list.some((x) => (x.rooms || []).some((r) => String(r.id) === String(it.reference_id)))) stay++; else shop++;
    }
    return { stay, shop };
  }
  function mtList(view) {
    const dir = $('#mtProjectDirectory', view); if (!dir) return;
    const head = $('.mt-directory-head', dir), tools = $('.mt-directory-tools', dir);
    // 머리: 작은 제목 + [초대코드 참여][새 MT 만들기]
    const hd = $(':scope>div', head);
    if (hd && !$('.pcm-kick', hd)) { const k = document.createElement('p'); k.className = 'pcm-kick'; k.dataset.pcrMade = '1'; k.textContent = '단체 여행 준비 공간'; hd.prepend(k); }
    let acts = $('.pcm-acts', head);
    if (!acts) { acts = document.createElement('div'); acts.className = 'pcm-acts'; acts.dataset.pcrMade = '1'; head.appendChild(acts); }
    const join = $('[data-join-mt-invite]', dir), make = $('[data-create-mt-project]', dir);
    if (join && join.parentElement !== acts) acts.appendChild(keep(join));
    if (make && make.parentElement !== acts) acts.appendChild(keep(make));
    // 탭에 개수
    const all = (typeof mtProjectList === 'function') ? mtProjectList() : [];
    // 카드: 위쪽 사진 + 상태 + 이름 + 일정 + 후보 수
    $$('#mtProjectCards .mt-project-card', dir).forEach((card) => {
      const id = card.dataset.openMtProject; const pj = all.find((x) => String(x.id) === String(id));
      const img = mtCover(pj), c = mtCounts(pj);
      let cover = $('.pcm-cover', card);
      if (!cover) { cover = document.createElement('span'); cover.className = 'pcm-cover'; cover.dataset.pcrMade = '1'; card.prepend(cover); }
      const ch = img ? `<img src="${esc(img)}" alt="">` : '<span class="pcm-cover-empty"></span>';
      if (cover.dataset.html !== ch) { cover.innerHTML = ch; cover.dataset.html = ch; }
      const done = $('[data-mt-directory-filter].active', dir)?.dataset.mtDirectoryFilter === 'completed';
      const tag = $('.mt-project-card-copy small', card); if (tag) { const t = done ? '종료' : '준비 중'; if (tag.textContent !== t) tag.textContent = t; }
      let cnt = $('.pcm-count', card);
      if (!cnt) { cnt = document.createElement('span'); cnt.className = 'pcm-count'; cnt.dataset.pcrMade = '1'; $('.mt-project-card-copy', card)?.appendChild(cnt); }
      const t = `숙소 후보 ${c.stay} · 장보기 후보 ${c.shop}`; if (cnt.textContent !== t) cnt.textContent = t;
    });
  }
  function mtDetail(view) {
    const ws = $('#mtProjectWorkspace', view); if (!ws) return;
    const main = $('.mt-workspace-main', ws), side = $('.mt-workspace-side', ws);
    if (!main || !side) return;
    const eb = $('.mt-project-hero .eyebrow', ws); if (eb && /준비 중/.test(eb.textContent) && eb.textContent !== '준비 중') eb.textContent = '준비 중';
    // 일정은 본문(장보기 후보 아래)으로
    const timeline = $('#mtTimeline', ws)?.closest('.mt-side-section');
    const cards = $$(':scope > .rd-mt-card', main);
    const after = cards[cards.length - 1];
    if (timeline && after && timeline.previousElementSibling !== after) { keep(timeline); after.after(timeline); timeline.classList.add('pcm-main-card'); }
    // 예산 카드: 총예산 · 남은 예산 · 항목별 · 1인 · 엑셀 받기
    const panel = $('.mt-budget-panel', side);
    if (panel) {
      const tx = (id) => $('#' + id)?.textContent.trim() || '0원';
      const n = (v) => Number(String(v).replace(/[^0-9-]/g, '')) || 0;
      const shop = $$('#mtShoppingItems .mt-shopping-total').reduce((a, e) => a + n(e.textContent), 0);
      const spent = n(tx('mtBudgetSpent'));
      const per = (tx('mtBudgetCaption').match(/1인당\s*([\d,]+원)/) || [])[1] || '';
      const html = `<div class="pcm-b-head"><h2>예산</h2><button type="button" class="pcm-b-edit" data-pcm-click="[data-edit-mt-project]">총예산 수정</button></div>
        <div class="pcm-b-total"><span>총예산</span><b>${esc(tx('mtBudgetTotal'))}</b></div>
        <div class="pcm-b-left"><span>남은 예산</span><b class="${n(tx('mtBudgetRemaining')) < 0 ? 'over' : ''}">${esc(tx('mtBudgetRemaining'))}</b></div>
        <div class="pcm-b-row"><span>숙소·기타</span><b>${(spent - shop).toLocaleString('ko-KR')}원</b></div>
        <div class="pcm-b-row"><span>장보기</span><b>${shop.toLocaleString('ko-KR')}원</b></div>
        <div class="pcm-b-row"><span>사용 예정 합계</span><b>${esc(tx('mtBudgetSpent'))}</b></div>
        ${per ? `<div class="pcm-b-row line"><span>1인 현재</span><b>${esc(per)}</b></div>` : ''}
        <button type="button" class="pcm-b-xls" data-pcm-click="[data-mt-budget-export]">예산 엑셀 받기</button>`;
      let box = $('.pcm-budget', panel);
      if (!box) { box = document.createElement('div'); box.className = 'pcm-budget'; box.dataset.pcrMade = '1'; panel.appendChild(box); }
      if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }
      panel.classList.add('pcm-on');
    }
    // MT 도구: 문의 채팅 · 예산 파일
    const links = $('.mt-side-links', side);
    if (links && !$('.pcm-tools-h', links)) { const h = document.createElement('h2'); h.className = 'pcm-tools-h'; h.dataset.pcrMade = '1'; h.textContent = 'MT 도구'; links.prepend(h); }
    if (links && panel && links.previousElementSibling !== panel) { keep(links); panel.after(links); }
  }
  function myMt(view) {
    const ws = $('#mtProjectWorkspace', view);
    if (ws && ws.getClientRects().length) mtDetail(view); else mtList(view);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pcm-click]'); if (!b) return;
    const t = $(b.dataset.pcmClick); if (t) t.click();
  });


  // ===================== 정렬 고르기 (PC): 기본 선택 상자 대신 테마에 맞춘 목록 =====================
  // 실제 값은 원래 <select>에 넣고 change 이벤트를 보내서 기존 정렬 동작 그대로 씀
  const DD_SELECTORS = ['select[data-rd-market-sort]'];
  function dropdowns() {
    DD_SELECTORS.forEach((sel) => $$(sel).forEach((select) => {
      let dd = select.nextElementSibling;
      if (!dd || !dd.classList.contains('pcs-dd')) {
        dd = document.createElement('div'); dd.className = 'pcs-dd'; dd.dataset.pcrMade = '1';
        dd.innerHTML = '<button type="button" class="pcs-dd-btn" aria-haspopup="listbox" aria-expanded="false"><span></span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><ul class="pcs-dd-list" role="listbox" hidden></ul>';
        select.after(dd); select.classList.add('pcs-hidden-select');
        const btn = $('.pcs-dd-btn', dd), list = $('.pcs-dd-list', dd);
        const close = () => { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
        btn.addEventListener('click', (e) => { e.stopPropagation(); const open = list.hidden; $$('.pcs-dd-list').forEach((l) => { l.hidden = true; }); list.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (open) $('[aria-selected=true]', list)?.focus(); });
        list.addEventListener('click', (e) => { const li = e.target.closest('li'); if (!li) return; select.value = li.dataset.value; select.dispatchEvent(new Event('change', { bubbles: true })); select.dispatchEvent(new Event('input', { bubbles: true })); close(); btn.focus(); soon(); });
        list.addEventListener('keydown', (e) => {
          const items = $$('li', list); const i = items.indexOf(document.activeElement);
          if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(items.length - 1, i + 1)]?.focus(); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); items[Math.max(0, i - 1)]?.focus(); }
          else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.activeElement.click(); }
          else if (e.key === 'Escape') { close(); btn.focus(); }
        });
        document.addEventListener('click', (e) => { if (!dd.contains(e.target)) close(); });
      }
      const label = select.options[select.selectedIndex]?.text || '';
      const span = $('.pcs-dd-btn span', dd); if (span.textContent !== label) span.textContent = label;
      const html = [...select.options].map((o) => `<li role="option" tabindex="-1" data-value="${esc(o.value)}" aria-selected="${o.value === select.value}">${esc(o.text)}<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg></li>`).join('');
      const list = $('.pcs-dd-list', dd); if (list.dataset.html !== html) { list.innerHTML = html; list.dataset.html = html; }
    }));
  }


  // ===================== 상품 상세 (PC): 위쪽 경로 줄 =====================
  function productDetail(view) {
    const content = $('#productDetailContent', view); if (!content) return;
    const name = $('.info-panel h1', content)?.textContent.trim() || '';
    const cat = $('.info-panel .eyebrow', content)?.textContent.trim() || '';
    const html = `<button type="button" data-route="market">장보기</button><span aria-hidden="true">›</span>${cat ? `<span>${esc(cat)}</span><span aria-hidden="true">›</span>` : ''}<strong>${esc(name)}</strong>`;
    let crumb = $(':scope > .pcp-crumb', view);
    if (!crumb) { crumb = document.createElement('nav'); crumb.className = 'pcp-crumb'; crumb.setAttribute('aria-label', '현재 위치'); crumb.dataset.pcrMade = '1'; content.before(crumb); }
    if (crumb.dataset.html !== html) { crumb.innerHTML = html; crumb.dataset.html = html; }
  }


  // ===================== 채팅 (PC) =====================
  function chat(view) {
    const head = $(':scope > .page-heading', view);
    if (head) {
      const h1 = $('h1', head); if (h1 && h1.textContent !== '채팅') h1.textContent = '채팅';
      const box = $(':scope>div', head);
      if (box && !$('.pct-cap', box)) { const p = document.createElement('p'); p.className = 'pct-cap'; p.dataset.pcrMade = '1'; p.textContent = '숙소·장보기 사장님, 모티프 고객센터와 나눈 대화를 한곳에서 확인해요.'; box.appendChild(p); }
    }
    const list = $('#chatList', view);
    if (list) {
      const n = $$('.chat-thread', list).length;
      let lh = $(':scope > .pct-list-h', list);
      if (!lh) { lh = document.createElement('div'); lh.className = 'pct-list-h'; lh.dataset.pcrMade = '1'; list.prepend(lh); }
      const t = `<b>대화</b><span>${n}</span>`; if (lh.innerHTML !== t) lh.innerHTML = t;
    }
  }

  function run() {
    if (!mq.matches) { if (homes.size || $('[data-pcr-made]')) restore(); return; }
    footer();
    dropdowns();
    const v = $('main > .view.active'); if (!v || (!VIEWS.includes(v.id) && !['home','myMt','market','storeDetail','productDetail','chat'].includes(v.id))) return;
    obs.disconnect();
    try {
      if (v.id === 'home') home(v);
      else if (v.id === 'myMt') myMt(v);
      else if (v.id === 'productDetail') productDetail(v);
      else if (v.id === 'chat') chat(v);
      else if (v.id === 'recreation') recreation(v);
      else if (v.id === 'activityDetail') activityDetail(v);
      else if (v.id === 'boardDetail') boardDetail(v);
      else if (v.id === 'postDetail') postDetail(v);
    } catch (e) { console.warn('pcr', e); }
    observe();
  }
  let queued = false;
  const soon = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; run(); }); };
  const obs = new MutationObserver(soon);
  function observe() { const m = $('main'); if (m) obs.observe(m, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] }); }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-pcr-game],[data-pcr-recommend]'); if (!t) return;
    if (t.dataset.pcrGame) { gameType = t.dataset.pcrGame; run(); return; }
    // 레크 추천하기: 기존 "새로운 레크레이션 추천하기" 버튼을 그대로 누름(로그인 확인·작성 폼 기존 동작)
    const orig = $('#recreation .page-heading .primary-btn, #recreation [data-open-recreation-form]');
    if (orig) orig.click();
  });
  function start() { run(); observe(); mq.addEventListener('change', soon); addEventListener('popstate', soon); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
