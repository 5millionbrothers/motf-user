(() => {
  const $=(selector,root=document)=>root.querySelector(selector),$$=(selector,root=document)=>[...root.querySelectorAll(selector)],esc=escapeHtml,icon=name=>`<i data-lucide="${name}" aria-hidden="true"></i>`,won=value=>Math.round(Number(value)||0).toLocaleString('ko-KR');
  const ui={section:'',record:'',gathering:'',gatheringType:'전체',query:'',min:2,max:2000,budgetMin:0,budgetMax:100000000,region:'전체',sort:'recent',reference:''};
  let gatherings=[], myGatherings=[], gatheringOwner='', records=[],loadError=false,loading=false,loadVersion=0;
  function locationState(){const query=new URLSearchParams(location.search);ui.section=query.get('section')||'';ui.record=query.get('record')||'';ui.gathering=query.get('gathering')||'';}
  locationState();
  const meal=$('#communityOrderRecommend'),mealDialog=document.createElement('dialog');mealDialog.className='motf-dialog meal-estimate-dialog';mealDialog.setAttribute('aria-labelledby','mealEstimateTitle');mealDialog.innerHTML=`<div class="modal-top"><h2 id="mealEstimateTitle">인원별 추천 주문량</h2><button class="icon-button" data-community-close aria-label="닫기">${icon('x')}</button></div>`;mealDialog.append(meal);document.body.append(mealDialog);
  const renderMeal=renderOrderEstimate;
  const dialog=document.createElement('dialog');dialog.className='motf-dialog';document.body.append(dialog);
  const heading=(title,caption='')=>`<div class="page-heading"><div><p>moTF COMMUNITY</p><h1>${title}</h1>${caption?`<span>${caption}</span>`:''}</div></div>`;
  const back=()=>`<button class="text-button page-back" data-community-section="">${icon('arrow-left')} 커뮤니티</button>`;
  const empty=text=>`<div class="community-empty">${esc(text)}</div>`;
  const segments=(items,attr,current)=>`<div class="community-segments" role="group">${items.map(value=>`<button ${attr}="${value}" aria-pressed="${value===current}">${value}</button>`).join('')}</div>`;
  function gameList(){const list=activities.slice(0,3);return `<div class="community-game-list">${list.map(game=>`<button data-activity-id="${game.id}"><span>${icon(game.mood==='team'?'person-standing':'dices')}</span><span><strong>${esc(game.title)}</strong><small>${esc(game.people)} · ${esc(game.time)}</small></span>${icon('chevron-right')}</button>`).join('')||empty('공개된 레크레이션을 준비하고 있어요.')}</div>`;}
  function gatheringList(){const list=gatherings.filter(row=>ui.gatheringType==='전체'||row.type===ui.gatheringType);return segments(['전체','인원 모집','합동 MT','취향 MT'],'data-local-gathering-type',ui.gatheringType)+`<div class="community-gathering-list">${list.slice(0,ui.section==='together'?200:3).map(row=>`<article><div><span>${row.status==='closed'?'모집 마감':'모집 중'}</span><span>${esc(row.type)}</span><small>${esc(row.seats)}</small></div><button data-local-gathering="${row.id}">${esc(row.title)}</button><p>${esc(row.start)} ~ ${esc(row.end)} <span>${esc(row.region)}</span> ${row.budget?'1인 예상 '+won(row.budget)+'원':'예산 협의'}</p></article>`).join('')||empty(loading?'모집 글을 불러오고 있어요.':'아직 등록된 모집 글이 없어요.')}</div>`;}
  function go(section='',extra={}){ui.section=section;ui.record=extra.record||'';ui.gathering=extra.gathering||'';const params=new URLSearchParams();if(section)params.set('section',section);if(ui.record)params.set('record',ui.record);if(ui.gathering)params.set('gathering',ui.gathering);navigate('community',{params});}
  function filterRecords(){const target=state.mtProjects.find(project=>project.id===ui.reference);return records.filter(row=>row.people>=ui.min&&row.people<=ui.max&&row.budget>=ui.budgetMin&&row.budget<=ui.budgetMax&&(ui.region==='전체'||row.region===ui.region)&&[row.title,row.alias,row.stay,...row.products.map(item=>item.title),...row.games].join(' ').toLowerCase().includes(ui.query.toLowerCase())).sort((a,b)=>ui.sort==='cost'?a.used/a.people-b.used/b.people:ui.sort==='similar'?Math.abs(a.people-(target?.guest_count||32))-Math.abs(b.people-(target?.guest_count||32)):b.date.localeCompare(a.date));}
  function recordList(){const list=filterRecords();return `<div class="catalog-count"><strong>공개 MT 기록 <span>${list.length}</span></strong><span>금액·이용 구성은 기록 당시 기준</span></div><div class="mt-record-list">${list.map(row=>`<article><div class="mt-record-summary"><div><span>${esc(row.region||'지역 미설정')} · ${esc(row.date)}</span><button data-local-record="${row.id}">${esc(row.title)}</button><small>${esc(row.alias)}</small></div><dl><div><dt>인원</dt><dd>${row.people}명</dd></div><div><dt>준비 비용</dt><dd>${won(row.used)}원</dd></div><div><dt>1인당</dt><dd>${won(Math.ceil(row.used/row.people))}원</dd></div></dl></div><div class="mt-record-outline"><span>${icon('bed-double')}<b>숙소</b>${esc(row.stay)}</span><span>${icon('shopping-basket')}<b>장보기</b>${esc(row.products.slice(0,2).map(item=>item.title).join(' · ')||'공개된 상품 없음')}</span><span>${icon('dices')}<b>레크</b>${esc(row.games.join(' · ')||'공개된 레크 없음')}</span></div></article>`).join('')||empty(loading?'MT 기록을 불러오고 있어요.':'조건에 맞는 공개 MT 기록이 없어요.')}</div>`;}
  function rangeControl(name,title,value,min,max,step,unit){return `<label class="record-range-control">${title}<span><input type="number" name="${name}" data-range-number="${name}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${title}">${unit}</span><input type="range" data-record-range="${name}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${title} 슬라이더"></label>`;}
  function recordsPage(){return `${heading('다른 MT 기록','비슷한 인원과 예산의 MT, 숙소부터 장보기·레크까지.')}<section class="community-records">${back()}<form class="record-filter-form" data-record-filter><label class="record-search">이름·준비 내역 검색<span>${icon('search')}<input name="query" maxlength="80" value="${esc(ui.query)}" placeholder="단체 별명, MT 이름, 숙소, 상품, 레크 검색"></span></label><label>지역<select name="region">${['전체','대성리','가평','청평','양평'].map(region=>`<option ${ui.region===region?'selected':''}>${region}</option>`).join('')}</select></label><fieldset class="record-range-pair"><legend>인원 범위</legend>${rangeControl('min','최소 인원',ui.min,2,2000,1,'명')}${rangeControl('max','최대 인원',ui.max,2,2000,1,'명')}</fieldset><fieldset class="record-range-pair"><legend>총예산 범위</legend>${rangeControl('budgetMin','최소 예산',ui.budgetMin,0,100000000,10000,'원')}${rangeControl('budgetMax','최대 예산',ui.budgetMax,0,100000000,10000,'원')}</fieldset><button class="primary">${icon('search')} 검색</button><div class="record-filter-secondary"><label>내 MT와 비슷하게<select data-local-record-reference><option value="">MT 선택</option>${state.mtProjects.map(project=>`<option value="${project.id}" ${ui.reference===project.id?'selected':''}>${esc(project.title)} · ${project.guest_count}명</option>`).join('')}</select></label><label>정렬<select name="sort">${[['recent','최근 기록순'],['similar','현재 인원과 가까운 순'],['cost','1인 비용 낮은 순']].map(([value,label])=>`<option value="${value}" ${ui.sort===value?'selected':''}>${label}</option>`).join('')}</select></label><button class="text-button" type="button" data-record-reset>${icon('rotate-ccw')} 초기화</button></div></form>${recordList()}<p class="record-privacy-note">${icon('shield-check')} 공개에 동의한 항목만 모이는 공간입니다. 연락처·채팅·공지·결제정보는 공개하지 않아요.</p></section>`;}
  function recordDetail(){const row=records.find(row=>row.id===ui.record);if(!row)return heading('공개된 기록을 찾을 수 없어요.')+back();const parts=[['숙소',row.lodging,'stay'],['장보기',row.shopping,'grocery'],['기타 비용',row.other,'other']];return `<article class="record-detail"><button class="text-button page-back" data-community-section="records">${icon('arrow-left')} 다른 MT 기록</button><div class="record-detail-heading"><span>${esc(row.alias)}</span><h1>${esc(row.title)}</h1><p>${row.people}명 · ${esc(row.region||'지역 미설정')} · ${esc(row.date)}</p></div><section class="record-cost-summary"><div><span>준비 비용</span><strong>${won(row.used)}원</strong><small>총예산 ${won(row.budget)}원</small></div><div><span>1인당 준비 비용</span><strong>${won(Math.ceil(row.used/row.people))}원</strong><small>${row.people}명 기준</small></div><div class="meter">${parts.map(([name,amount,key])=>`<span class="${key}-meter" style="width:${amount/Math.max(1,row.used)*100}%" title="${name}"></span>`).join('')}</div><div class="record-cost-parts">${parts.map(([name,amount,key])=>`<span><i class="${key}-meter"></i>${name}<strong>${won(amount)}원</strong></span>`).join('')}</div></section><div class="record-detail-sections"><section><h2>${icon('bed-double')} 숙소</h2><p>${esc(row.stay)}</p></section><section><h2>${icon('shopping-basket')} 장보기</h2>${row.products.length?'<ul>'+row.products.map(item=>`<li>${esc(item.title)} × ${Number(item.quantity)}</li>`).join('')+'</ul>':'<p>공개된 상품 내역이 없어요.</p>'}</section><section><h2>${icon('dices')} 레크</h2><p>${esc(row.games.join(' · ')||'공개된 레크가 없어요.')}</p></section><section><h2>${icon('notebook-pen')} 준비 메모</h2><p>${esc(row.memo||'작성된 공개 메모가 없어요.')}</p></section></div><p class="record-privacy-note">비용은 기록 당시 구성입니다. 현재 판매가나 예약 가능 여부를 보장하지 않습니다.</p></article>`;}
  const reviewLabels = { pending:"검토 대기", approved:"게시 승인", rejected:"수정 필요", legacy:"기존 모집 기록" };
  const benefitLabels = { stay:"숙소", market:"대성공판장" };
  const ownGatherings = () => gatheringOwner === (window.motfCurrentUserId || '') ? myGatherings : [];
  function myGatheringList() {
    if (!window.motfCurrentUserId) return '';
    return `<section class="gathering-own-list"><h2>내 모집글</h2>${ownGatherings().map(row => `
      <button class="gathering-own-item" type="button" data-local-gathering="${esc(row.id)}"><strong>${esc(row.title)}</strong>
      <span>${esc(reviewLabels[row.review_state] || '')}${row.benefit_state === 'requested' ? ' · 혜택 검토 중' : row.benefit_state === 'issued' ? ' · 쿠폰 발급' : ''}</span>
      ${icon('chevron-right')}</button>`).join('') || empty('아직 작성한 모집글이 없어요.')}</section>`;
  }
  function gatheringBenefits(row, published) {
    if (!row.is_author) return '';
    if (row.benefit_state === 'requested') return '<p class="gathering-owner-status">혜택 신청 검토 중</p>';
    if (row.benefit_state === 'declined') return `<p class="gathering-owner-status">혜택 미발급${row.benefit_message ? ' · '+esc(row.benefit_message) : ''}</p>`;
    if (row.benefit_state === 'issued') {
      if (!row.coupon_code) return '<p class="gathering-owner-status">현재 사용할 수 있는 쿠폰이 없습니다.</p>';
      const ends = new Date(new Date(row.coupon_ends).getTime() - 1).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'});
      return `<section class="gathering-benefit"><strong>${esc(benefitLabels[row.benefit_scope])} ${won(row.coupon_amount)}원 할인</strong>
        <span>${ends}까지 · 모집자 계정에서 1회</span><label>결제 할인코드<input readonly value="${esc(row.coupon_code)}"></label>
        <button class="secondary" type="button" data-copy-gathering-coupon>${icon('copy')} 코드 복사</button></section>`;
    }
    const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
    return published && row.review_state === 'approved' && row.end >= today
      ? `<button class="secondary" type="button" data-gathering-benefit="${esc(row.id)}">${icon('ticket')} 모임 확정·혜택 신청</button>` : '';
  }
  function gatheringDetail() {
    const published = gatherings.find(row => row.id === ui.gathering);
    const own = ownGatherings().find(item => item.id === ui.gathering);
    const row = own || published;
    if (!row) return heading(loading ? '모집 글을 불러오고 있어요.' : '모집 글을 찾을 수 없어요.')
      + '<button class="text-button page-back" data-community-section="together">같이 가요</button>';
    const status = published ? (row.status === 'closed' ? '모집 마감' : '모집 중') : (reviewLabels[row.review_state] || '비공개');
    const info = [['일정', `${row.start}${row.time ? ' '+row.time : ''}${row.end !== row.start ? ' ~ '+row.end : ''}`],
      ['만남 장소', [row.region,row.place].filter(Boolean).join(' · ')], ['모집',row.seats],
      ['1인 예상 비용', row.budget ? won(row.budget)+'원' : row.cost ? '0원' : '협의'],
      ['비용에 포함되는 항목',row.cost], ['취소 안내',row.cancellation]];
    const notice = '이 모임은 이용자가 직접 모집·진행합니다. 모티프의 게시 검토는 모집자의 신원, 모임의 안전 또는 참가 확정을 보증하지 않습니다. 참가비 결제·정산은 모티프에서 처리하지 않습니다.';
    return `<article class="gathering-detail"><button class="text-button page-back" data-community-section="together">${icon('arrow-left')} 같이 가요</button>
      <span>${esc(row.type)} · ${esc(status)}</span><h1>${esc(row.title)}</h1>
      <div class="gathering-author"><strong>${esc(row.alias)}</strong><time>${relativeTime(row.created_at)}</time></div>
      <dl>${info.filter(([,value])=>value).map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
      <p class="gathering-body">${esc(row.body)}</p>
      ${own && row.review_message ? `<p class="gathering-owner-status">운영진 안내 · ${esc(row.review_message)}</p>` : ''}
      ${published ? `<div class="gathering-safety"><p>${notice}</p><p>참여 전 일정·비용·취소 조건을 확인하고, 의심스러운 송금 요청은 신고해 주세요.</p></div>` : ''}
      <div class="modal-actions gathering-actions">
        ${published && row.has_chat && row.status === 'open' ? `<button class="primary" type="button" data-gathering-chat="${esc(row.id)}">${icon('arrow-up-right')} 오픈채팅으로 참여 문의</button>` : ''}
        ${published ? `<button class="secondary" type="button" data-gathering-comments="${esc(row.id)}">${icon('message-circle')} 질문·댓글</button>` : ''}
        ${published && !own ? `<button class="text-button" type="button" data-gathering-report="${esc(row.id)}">${icon('flag')} 모집글 신고</button>` : ''}
        ${own ? `<button class="secondary" type="button" data-edit-gathering="${esc(row.id)}">모집글 수정·마감</button>` : ''}
      </div>
      ${own ? gatheringBenefits(row,published) : ''}</article>`;
  }
  function boardPreview([title,description,symbol,key]) {
    const posts=key==='records'?records.slice(0,2).map(row=>({id:row.id,title:row.title,createdAt:row.date})):((communityBoards.find(board=>board.id===key)?.posts)||[]).slice().sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,2);
    return `<article class="community-board-preview"><button class="board-preview-heading" ${key==='records'?'data-community-section="records"':`data-board-id="${key}"`}>${icon(symbol)}<strong>${title}</strong>${icon('chevron-right')}</button><p>${description}</p><div class="board-preview-posts">${posts.map(post=>`<button ${key==='records'?`data-local-record="${post.id}"`:`data-post-id="${post.id}"`}><span>${esc(post.title)}</span><time>${post.createdAt?relativeTime(post.createdAt):''}</time></button>`).join('')||'<span class="board-preview-empty">아직 올라온 글이 없어요.</span>'}</div></article>`;
  }

  /* ===== PC(700px 이상) 커뮤니티: 리디자인(데모) 구성. 휴대폰은 아래 기존 화면 그대로 ===== */
  const pcMedia=matchMedia('(min-width: 700px)');
  const isPC=()=>pcMedia.matches;
  const GAME_TYPES=[['icebreak','아이스브레이킹'],['team','팀 대항'],['solo','개인전']];
  const moodKey=mood=>mood==='icebreak'?'icebreak':mood==='team'?'team':'solo';
  const gameTypeLabel=mood=>GAME_TYPES.find(([key])=>key===moodKey(mood))[1];
  ui.gameType='전체';
  const pcTabs=current=>`<nav class="pcc-tabs" aria-label="커뮤니티 메뉴">${[['home','홈','data-community-section=""'],['recreation','레크','data-route="recreation"'],['together','같이 가요','data-community-section="together"'],['boards','게시판','data-pcc-boards'],['records','다른 MT 기록','data-community-section="records"']].map(([key,label,attr])=>`<button type="button" ${attr} class="${key===current?'on':''}" ${key===current?'aria-current="page"':''}>${label}</button>`).join('')}</nav>`;
  const pcHead=(current,title='커뮤니티',caption='레크 아이디어, 함께 갈 팀, 대성리 현장 소식까지.')=>`<header class="pcc-head"><h1>${title}</h1><p>${caption}</p>${pcTabs(current)}</header>`;
  const pcSide=()=>`<aside class="pcc-side" aria-label="준비 도구"><section class="pcc-card"><h2>인원별 추천 주문량</h2><p>참여 인원과 식사 스타일을 넣으면 고기·주류·음료를 얼마나 사면 될지 알려드려요.</p><button type="button" class="pcc-more" data-local-meal>계산해보기 ›</button></section><section class="pcc-card"><h2>MT 실전 정보</h2><p>대성리 교통·픽업·편의시설처럼 현장에서 필요한 정보를 한곳에서 확인하세요.</p><button type="button" class="pcc-more" data-board-id="field-info">자세히 보기 ›</button></section><section class="pcc-card"><h2>다른 MT 기록</h2><p>비슷한 인원·예산의 MT는 어떻게 준비했을까요?</p><button type="button" class="pcc-more" data-community-section="records">기록 둘러보기 ›</button></section></aside>`;
  const pcEmpty=text=>`<p class="pcc-empty">${esc(text)}</p>`;
  function pcGames(limit){
    const types=GAME_TYPES.filter(([key])=>activities.some(game=>moodKey(game.mood)===key));
    const list=activities.filter(game=>ui.gameType==='전체'||gameTypeLabel(game.mood)===ui.gameType).slice(0,limit);
    const chips=`<div class="pcc-chips" role="group" aria-label="레크 종류">${['전체',...types.map(([,label])=>label)].map(label=>`<button type="button" class="pcc-chip ${ui.gameType===label?'on':''}" data-pcc-game="${label}" aria-pressed="${ui.gameType===label}">${label}</button>`).join('')}</div>`;
    return {chips,cards:list.length?`<div class="pcc-games">${list.map(game=>`<button type="button" class="pcc-game" data-activity-id="${esc(game.id)}"><span class="pcc-tag ${moodKey(game.mood)==='team'?'beige':moodKey(game.mood)==='solo'?'blue':''}">${gameTypeLabel(game.mood)}</span><b>${esc(game.title)}</b><span class="pcc-game-note">${esc(game.note||'')}</span><span class="pcc-game-meta">${esc(game.people)} · ${esc(game.time)}</span></button>`).join('')}</div>`:pcEmpty(activities.length?'이 종류의 레크가 아직 없어요.':'공개된 레크레이션을 준비하고 있어요.')};
  }
  function pcGatherings(limit){
    const list=gatherings.filter(row=>ui.gatheringType==='전체'||row.type===ui.gatheringType).slice(0,limit);
    const chips=`<div class="pcc-chips" role="group" aria-label="모집 종류">${['전체','합동 MT','인원 모집','취향 MT'].map(value=>`<button type="button" class="pcc-chip ${ui.gatheringType===value?'on':''}" data-local-gathering-type="${value}" aria-pressed="${ui.gatheringType===value}">${value}</button>`).join('')}</div>`;
    return chips+(list.length?`<div class="pcc-gatherings">${list.map(row=>`<article class="pcc-gathering"><div class="pcc-g-top"><span class="pcc-tag ${row.status==='closed'?'mute':''}">${row.status==='closed'?'모집 마감':'모집 중'}</span><span class="pcc-g-type">${esc(row.type)}</span><span class="pcc-g-seats">${esc(row.seats||'')}</span></div><button type="button" class="pcc-g-title" data-local-gathering="${esc(row.id)}">${esc(row.title)}</button><p class="pcc-g-meta">${esc(row.start)} ~ ${esc(row.end)} · ${esc(row.region||'')} · ${row.budget?'1인 예상 '+won(row.budget)+'원':'예산 협의'}</p></article>`).join('')}</div>`:pcEmpty(loading?'모집 글을 불러오고 있어요.':'아직 등록된 모집 글이 없어요. 첫 글을 올려보세요.'));
  }
  function pcBoard([title,description,,key]){
    const posts=key==='records'?records.slice(0,1).map(row=>({id:row.id,title:row.title,createdAt:row.date})):((communityBoards.find(board=>board.id===key)?.posts)||[]).slice().sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,1);
    const open=key==='records'?'data-community-section="records"':`data-board-id="${key}"`;
    return `<div class="pcc-board"><div class="pcc-board-top"><b>${title}</b><button type="button" class="pcc-more" ${open}>더보기 ›</button></div><p class="pcc-board-desc">${description}</p>${posts.length?posts.map(post=>`<button type="button" class="pcc-board-post" ${key==='records'?`data-local-record="${esc(post.id)}"`:`data-post-id="${esc(post.id)}"`}><span>${esc(post.title)}</span><time>${post.createdAt?relativeTime(post.createdAt):''}</time></button>`).join(''):'<p class="pcc-board-post none">아직 올라온 글이 없어요.</p>'}</div>`;
  }
  function pcHome(boards){
    const g=pcGames(8);
    return `${pcHead('home')}<div class="pcc-split"><div class="pcc-main">
      <section class="pcc-sec"><div class="pcc-sec-h"><div><h2>추천 레크레이션</h2><p>처음 만난 사이도, 늘 보던 사이도 즐겁게.</p></div><div class="pcc-acts"><button type="button" class="pcc-btn line" data-recommend-game>레크 추천하기</button><button type="button" class="pcc-more" data-route="recreation">전체 보기 ›</button></div></div>${g.chips}${g.cards}</section>
      <section class="pcc-sec"><div class="pcc-sec-h"><div><h2>같이 가요</h2><p>합동 MT, 취향 모임도. 함께할 사람을 찾아보세요.</p></div><div class="pcc-acts"><button type="button" class="pcc-btn dark" data-new-gathering>모집 글쓰기</button><button type="button" class="pcc-more" data-community-section="together">전체 보기 ›</button></div></div>${pcGatherings(3)}</section>
      <section class="pcc-sec" id="pccBoards"><div class="pcc-sec-h"><div><h2>게시판</h2></div></div><div class="pcc-boards">${boards.map(pcBoard).join('')}</div></section>
    </div>${pcSide()}</div>`;
  }
  function pcSectionPage(current,title,caption,body){return `${pcHead(current,title,caption)}<div class="pcc-split"><div class="pcc-main">${body}</div>${pcSide()}</div>`;}
  function pcRender(host,boards){
    let html;
    if(ui.record) html=pcSectionPage('records','다른 MT 기록','비슷한 인원과 예산의 MT, 숙소부터 장보기·레크까지.',`<div class="pcc-detail">${recordDetail()}</div>`);
    else if(ui.gathering) html=pcSectionPage('together','같이 가요','합동 MT, 취향 모임도. 함께할 사람을 찾아보세요.',`<div class="pcc-detail">${gatheringDetail()}</div>`);
    else if(ui.section==='records') html=pcSectionPage('records','다른 MT 기록','비슷한 인원과 예산의 MT, 숙소부터 장보기·레크까지.',`<div class="pcc-records">${recordsPage()}</div>`);
    else if(ui.section==='together') html=pcSectionPage('together','같이 가요','합동 MT, 취향 모임도. 함께할 사람을 찾아보세요.',`<section class="pcc-sec first"><div class="pcc-sec-h"><div><h2>모집 글</h2><p>모집 중인 MT와 모임이에요.</p></div><div class="pcc-acts"><button type="button" class="pcc-btn dark" data-new-gathering>모집 글쓰기</button></div></div>${pcGatherings(200)}</section>${myGatheringList()}`);
    else html=pcHome(boards);
    host.innerHTML=html;host.classList.add('pcc-on');
  }
  function render(){renderMeal();if(currentRoute()!=='community')return;const host=$('#community');host.classList.add('detail-app');const boards=[['나눔장터','남는 준비물을 같은 지역 MT 팀과 나누거나 양도해요.','package-open','market-share'],['대결신청','다른 MT 팀과 함께 족구·피구·레크 대결을 즐겨요.','flag','match'],['현장 정보','교통·픽업·편의시설처럼 현장에서 필요한 정보를 나눠요.','map-pin','field-info'],['다른 MT 기록','비슷한 인원·예산의 MT는 어떻게 준비했을까요?','notebook-tabs','records']];
    const recreationActions=`<button class="secondary" data-recommend-game>${icon('plus')} 레크 추천하기</button><button class="text-button" data-route="recreation">더보기 ${icon('arrow-up-right')}</button>`;
    const gatheringActions=`<button class="secondary" data-new-gathering>${icon('plus')} 모집 글쓰기</button><button class="text-button" data-community-section="together">더보기 ${icon('arrow-up-right')}</button>`;
    if(isPC()){pcRender(host,boards);if(loadError)host.insertAdjacentHTML('beforeend','<div class="community-empty">일부 커뮤니티 정보를 불러오지 못했습니다. <button class="text-button" data-community-retry>다시 시도</button></div>');refreshIcons();window.motfLocalDesign?.adapt();return;}
    host.classList.remove('pcc-on');
    host.innerHTML=ui.record?recordDetail():ui.gathering?gatheringDetail():ui.section==='records'?recordsPage():ui.section==='together'?`${heading('같이 가요')}<section class="community-section-page">${back()}<div class="community-section-heading"><h2>같이 가요</h2><button class="primary" data-new-gathering>모집 글쓰기</button></div>${gatheringList()}${myGatheringList()}</section>`:`${heading('커뮤니티')}<div class="retained-community"><div class="retained-community-tools"><section class="retained-tool community-recreation"><div class="catalog-count"><strong>추천 레크레이션</strong><div class="community-panel-actions">${recreationActions}</div></div><p class="community-panel-caption">처음 만난 사이도, 늘 보던 사이도 즐겁게.</p>${gameList()}</section><section class="retained-tool community-together"><div class="catalog-count"><strong>같이 가요</strong><div class="community-panel-actions">${gatheringActions}</div></div><p class="community-panel-caption">합동 MT, 취향 모임도. 함께할 사람을 찾아보세요.</p>${gatheringList()}</section></div><section class="retained-boards"><h2>게시판</h2><div>${boards.map(boardPreview).join('')}</div></section></div>`;
    if(loadError)host.insertAdjacentHTML('beforeend','<div class="community-empty">일부 커뮤니티 정보를 불러오지 못했습니다. <button class="text-button" data-community-retry>다시 시도</button></div>');refreshIcons();window.motfLocalDesign?.adapt();}
  async function load(force=false) {
    const client=window.motfSupabase;
    if(!client || (loading && !force)) return;
    loading=true;
    const version=++loadVersion, actor=window.motfCurrentUserId || '';
    try {
      const target=ui.gathering;
      const [g,r,m,single]=await Promise.all([client.rpc('get_public_mt_gatherings',{result_limit:200}),
        client.rpc('get_public_mt_records',{result_limit:200}),actor?client.rpc('get_my_mt_gatherings'):{data:[]},
        target?client.rpc('get_public_mt_gatherings',{target_post_id:target,result_limit:1}):{data:[]}]);
      if(version!==loadVersion) return;
      loadError=Boolean(g.error||r.error||m.error);
      if(!g.error) {
        gatherings=g.data||[];
        const extra=single.data?.[0];
        if(extra && !gatherings.some(row=>row.id===extra.id)) gatherings.push(extra);
      }
      if(!r.error) records=r.data||[];
      if(!m.error && actor===(window.motfCurrentUserId||'')) { myGatherings=m.data||[]; gatheringOwner=actor; }
      if(loadError) console.warn('커뮤니티 목록 조회 실패',g.error||r.error||m.error);
    } catch(error) { if(version===loadVersion) loadError=true; console.warn(error); }
    finally { if(version===loadVersion) { loading=false; render(); } }
  }
  function show(html){dialog.innerHTML=`<div class="modal-top"><span class="eyebrow">moTF</span><button class="icon-button" data-community-close aria-label="닫기">${icon('x')}</button></div>${html}`;dialog.showModal();$$('input[type="date"]',dialog).forEach(input=>{input.dataset.savedDate=input.value;});window.motfInitializeDatePickers?.();$$('input[data-saved-date]',dialog).forEach(input=>{const picker=input._flatpickr;if(picker){picker.set('minDate',null);picker.setDate(input.dataset.savedDate,false);picker.config.appendTo=dialog;dialog.append(picker.calendarContainer);}delete input.dataset.savedDate;});refreshIcons();window.dispatchEvent(new CustomEvent('motf:routechange',{detail:{route:currentRoute(),preserveDesignDialogs:true}}));}
  function gatheringForm(id='') {
    motfRequireLogin(() => {
      const row=id ? ownGatherings().find(item=>item.id===id) : {};
      if(!row) return toast('내 모집글 정보를 다시 불러와주세요.');
      show(`<h2>${id?'모집글 수정':'모집글 작성'}</h2><form class="mt-form" data-gathering-form="${esc(id)}">
        <label>제목<input name="title" required minlength="2" maxlength="100" value="${esc(row.title||'')}"></label>
        <div class="form-grid">
          <label>모집 유형<select name="type">${['인원 모집','합동 MT','취향 MT'].map(type=>`<option ${row.type===type?'selected':''}>${type}</option>`).join('')}</select></label>
          <label>작성자 별명<input name="alias" required maxlength="30" value="${esc(row.alias||'')}"></label>
          <label>시작일<input name="start" type="date" required value="${esc(row.start||motfLocalDesign.draft.start)}"></label>
          <label>종료일<input name="end" type="date" required value="${esc(row.end||motfLocalDesign.draft.end)}"></label>
          <label>만나는 시간<input name="time" type="time" data-native-time required value="${esc(row.time||'')}"></label>
          <label>지역<input name="region" maxlength="40" required value="${esc(row.region||'대성리')}"></label>
          <label>만남 장소<input name="place" maxlength="120" required value="${esc(row.place||'')}"></label>
          <label>모집 인원·팀<input name="seats" maxlength="40" required value="${esc(row.seats||'')}" placeholder="예: 4명 모집"></label>
          <label>1인 예상 비용 (무료는 0원)<input name="budget" type="number" min="0" max="10000000" required value="${Number(row.budget||0)}"></label>
          <label>모집 상태<select name="status"><option value="open">모집 중</option><option value="closed" ${row.status==='closed'?'selected':''}>모집 마감</option></select></label>
        </div>
        <label>비용에 포함되는 항목<textarea name="cost" maxlength="500" rows="2" required>${esc(row.cost||'')}</textarea></label>
        <label>취소 및 비용 처리 안내<textarea name="cancellation" maxlength="500" rows="2" required>${esc(row.cancellation||'')}</textarea></label>
        <label>카카오톡 오픈채팅 링크<input name="chat" type="url" maxlength="150" required value="${esc(row.chat||'')}" placeholder="https://open.kakao.com/o/…"></label>
        <label>모집 내용<textarea name="body" maxlength="5000" rows="5" required>${esc(row.body||'')}</textarea></label>
        <label class="checkbox-row"><input type="checkbox" name="acknowledged" required>공개 글과 댓글에 연락처·계좌번호를 올리거나 선입금을 요구하지 않습니다.</label>
        <button class="primary" type="submit">${id?'수정 저장':'운영진 검토 요청'}</button>
      </form>`);
    });
  }
  function moderatedGatheringAction(id, action) {
    motfRequireLogin(() => {
      const report = action === 'report';
      show(`<h2>${report?'모집글 신고':'모임 확정·혜택 신청'}</h2>
        <form class="mt-form" data-gathering-action="${action}" data-gathering-target="${esc(id)}">
        ${report?'<label>신고 사유<textarea name="reason" minlength="5" maxlength="500" rows="4" required></textarea></label>'
          :'<label>이용할 서비스<select name="scope"><option value="stay">숙소 예약</option><option value="market">대성공판장 주문</option></select></label><p>신청하면 모집이 마감됩니다. 운영진 검토 후 이 모집글에서 코드 발급 여부를 확인할 수 있어요.</p>'}
        <button class="primary" type="submit">${report?'신고 접수':'모집 마감 및 신청'}</button></form>`);
    });
  }
  async function mountSharing(project){let host=$('#localMtRecordSharing');if(!host){host=document.createElement('section');host.id='localMtRecordSharing';host.className='local-record-share';$('.mt-project-main')?.append(host);}host.innerHTML=`<button class="mt-record-share-link" data-open-record-share="${project.id}" ${project.is_owner===false?'disabled':''}>${icon('notebook-tabs')}<span><strong>다른 MT에 준비 기록 공유</strong><small>완료한 MT에서 공개할 항목을 선택하고 동의해요.</small></span>${icon('chevron-right')}</button>`;}
  async function shareForm(id){const project=state.mtProject;if(project.id!==id||project.is_owner===false)return;if(project.status!=='completed')return toast('완료한 MT에서 공개 항목을 선택할 수 있어요.');const{data,error}=await motfSupabase.from('mt_record_shares').select('*').eq('project_id',id).maybeSingle();if(error)return toast('기록 공유 설정을 불러오지 못했습니다.');show(`<h2>다른 MT에 준비 기록 공유</h2><form class="mt-form" data-record-share="${id}" data-share-id="${data?.id||''}"><label>공개할 단체 별명<input name="alias" required maxlength="30" value="${esc(data?.alias||'익명 단체')}"></label><label>기록 제목<input name="title" required minlength="2" maxlength="100" value="${esc(data?.title||`${project.guest_count}명이 함께한 MT 준비 기록`)}"></label><p class="mt-form-note">기본 공개: 인원, 지역, 종료일, 총예산과 비용 합계. 원래 단체명, 연락처·채팅·공지·결제정보는 공개하지 않아요.</p><fieldset class="record-share-fields"><legend>추가로 공개할 항목</legend>${[['stay','선택한 숙소 이름'],['shopping','장보기 상품과 수량'],['games','내 MT에 추가한 레크레이션']].map(([key,label])=>`<label><input name="fields" type="checkbox" value="${key}" ${data?.fields?.includes(key)?'checked':''}>${label}</label>`).join('')}</fieldset><label>공개 메모<textarea name="memo" maxlength="2000" rows="3">${esc(data?.memo||'')}</textarea></label><label class="record-share-consent"><input type="checkbox" name="consent" required><span>위 항목이 공개되고, 이후 변경 내용도 반영되는 데 동의합니다.</span></label><button class="primary">동의하고 기록 공개</button>${data?.is_public?`<button class="text-button" type="button" data-record-withdraw="${data.id}">공개 동의 철회하기</button>`:''}</form>`);}
  document.addEventListener('click',async event=>{
    const button=event.target.closest('button');if(!button)return;
    if(button.hasAttribute('data-community-section'))return go(button.dataset.communitySection);
    if(button.hasAttribute('data-pcc-game')){ui.gameType=button.dataset.pccGame;render();return;}
    if(button.hasAttribute('data-pcc-boards')){if(currentRoute()!=='community'||ui.section||ui.record||ui.gathering){go('');setTimeout(()=>$('#pccBoards')?.scrollIntoView({behavior:'smooth',block:'start'}),120);}else $('#pccBoards')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
    if(button.hasAttribute('data-local-gathering-type')){ui.gatheringType=button.dataset.localGatheringType;render();return;}
    if(button.hasAttribute('data-local-record'))return go('records',{record:button.dataset.localRecord});
    if(button.hasAttribute('data-local-gathering'))return go('together',{gathering:button.dataset.localGathering});
    if(button.hasAttribute('data-new-gathering'))return gatheringForm();
    if(button.hasAttribute('data-recommend-game')){motfRequireLogin(()=>{navigate('recreation');$('#recreation [data-open-recreation-form]').click();});return;}
    if(button.hasAttribute('data-edit-gathering'))return gatheringForm(button.dataset.editGathering);
    if(button.hasAttribute('data-gathering-benefit'))return moderatedGatheringAction(button.dataset.gatheringBenefit,'benefit');
    if(button.hasAttribute('data-gathering-report'))return moderatedGatheringAction(button.dataset.gatheringReport,'report');
    if(button.hasAttribute('data-gathering-chat'))return motfRequireLogin(async()=>{
      const id=button.dataset.gatheringChat;
      button.disabled=true;
      try {
        const {data,error}=await motfSupabase.rpc('get_mt_gathering_chat',{target_post_id:id});
        if(error)throw error;
        const url=safeExternalUrl(data);
        if(!/^https:\/\/open[.]kakao[.]com\/o\/[A-Za-z0-9]{2,80}$/.test(url))throw new Error('오픈채팅 링크를 확인할 수 없습니다.');
        location.assign(url);
      }catch(error){toast(error.message||'채팅방을 열지 못했습니다.');}
      finally{button.disabled=false;}
    });
    if(button.hasAttribute('data-copy-gathering-coupon')){
      const input=$('input[readonly]',button.closest('.gathering-benefit'));
      try { await navigator.clipboard.writeText(input.value); toast('할인코드를 복사했어요.'); }
      catch { input.focus(); input.select(); }
      return;
    }
    if(button.hasAttribute('data-community-close'))return button.closest('dialog').close();
    if(button.hasAttribute('data-community-retry'))return load();
    if(button.hasAttribute('data-record-reset')){Object.assign(ui,{query:'',min:2,max:2000,budgetMin:0,budgetMax:100000000,region:'전체',sort:'recent',reference:''});render();return;}
    if(button.hasAttribute('data-local-meal')){renderMeal();mealDialog.showModal();return;}
    if(button.hasAttribute('data-open-record-share'))return shareForm(button.dataset.openRecordShare);
    if(button.hasAttribute('data-record-withdraw')){button.disabled=true;try{const{error}=await motfSupabase.from('mt_record_shares').update({is_public:false,published_by:motfCurrentUserId,updated_at:new Date().toISOString()}).eq('id',button.dataset.recordWithdraw);if(error)throw error;dialog.close();await load();toast('기록 공개 동의를 철회했어요.');}catch(error){toast(error.message);}finally{button.disabled=false;}return;}
    if(button.hasAttribute('data-gathering-comments')){const id=button.dataset.gatheringComments;motfRequireLogin(async()=>{const[p,c]=await Promise.all([motfSupabase.from('community_posts').select('*').eq('id',id).single(),motfSupabase.from('community_comments').select('*').eq('post_id',id).order('created_at')]);if(p.error||c.error)return toast('댓글을 불러오지 못했습니다.');const board=communityBoards.find(board=>board.id==='together');const post={id,title:p.data.title,body:p.data.body,authorId:p.data.author_id,authorName:p.data.author_name,createdAt:p.data.created_at,likes:0,comments:(c.data||[]).map(row=>({id:row.id,userId:row.user_id,parentCommentId:row.parent_comment_id,replyTo:row.parent_user_id,createdAt:row.created_at,body:row.body}))};board.posts=board.posts.filter(row=>row.id!==id).concat(post);state.activeBoardId='together';state.activePostId=id;navigate('postDetail');void window.motfLoadCommunityReactions?.('post',[id]);});}
  });
  document.addEventListener('change',event=>{if(event.target.matches('[data-local-record-reference]')){const project=state.mtProjects.find(project=>project.id===event.target.value);ui.reference=project?.id||'';if(project){ui.min=Math.max(2,project.guest_count-10);ui.max=project.guest_count+10;ui.sort='similar';}render();}});
  document.addEventListener('input',event=>{const el=event.target,form=el.closest('[data-record-filter]');if(!form)return;if(el.hasAttribute('data-record-range')){form.elements[el.dataset.recordRange].value=el.value;}if(el.hasAttribute('data-range-number')){form.querySelector(`[data-record-range="${el.dataset.rangeNumber}"]`).value=el.value;}});
  document.addEventListener('submit',async event=>{const form=event.target;if(form.matches('[data-record-filter]')){event.preventDefault();const data=new FormData(form);const min=Number(data.get('min')),max=Number(data.get('max')),budgetMin=Number(data.get('budgetMin')),budgetMax=Number(data.get('budgetMax'));if(min>max||budgetMin>budgetMax)return toast('최댓값은 최솟값보다 크거나 같아야 합니다.');Object.assign(ui,{query:String(data.get('query')).trim(),min,max,budgetMin,budgetMax,region:data.get('region'),sort:data.get('sort')});render();return;}
    if(!form.matches('[data-gathering-form],[data-gathering-action],[data-record-share]'))return;event.preventDefault();const button=$('[type="submit"],button.primary',form),data=new FormData(form);if(button.disabled)return;button.disabled=true;
    try{let error;
      if(form.matches('[data-gathering-form]')){
        if(data.get('end')<data.get('start'))throw new Error('종료일은 시작일보다 빠를 수 없어요.');
        const payload=Object.fromEntries(data);
        const chat=new URL(payload.chat);
        if(chat.protocol==='https:'&&chat.hostname==='open.kakao.com'&&!chat.port&&!chat.username&&!chat.password)payload.chat=chat.origin+chat.pathname;
        const result=await motfSupabase.rpc('save_mt_gathering',{payload,target_post_id:form.dataset.gatheringForm||null});
        error=result.error;
        if(!error && result.data){dialog.close();await load(true);go('together',{gathering:result.data});toast('모집글을 저장했어요. 새 글과 주요 변경은 운영진 검토 후 공개돼요.');}
      }else if(form.matches('[data-gathering-action]')){
        const report=form.dataset.gatheringAction==='report';
        const target_post_id=form.dataset.gatheringTarget;
        const result=await motfSupabase.rpc(report?'report_mt_gathering':'request_mt_gathering_benefit',
          report?{target_post_id,reason:data.get('reason')}:{target_post_id,target_scope:data.get('scope')});
        error=result.error;
        if(!error){dialog.close();await load(true);toast(report?'신고가 접수됐어요.':'모집을 마감하고 혜택을 신청했어요.');}
      }
      else{if(!data.has('consent'))throw new Error('공개 동의가 필요합니다.');const payload={published_by:motfCurrentUserId,alias:String(data.get('alias')).trim(),title:String(data.get('title')).trim(),memo:String(data.get('memo')).trim(),fields:data.getAll('fields'),consented_at:new Date().toISOString(),is_public:true,updated_at:new Date().toISOString()};const client=motfSupabase.from('mt_record_shares');const result=form.dataset.shareId?await client.update(payload).eq('id',form.dataset.shareId):await client.insert({...payload,project_id:form.dataset.recordShare});error=result.error;if(!error){dialog.close();await load();toast('선택한 항목으로 MT 기록을 공개했어요.');}}
      if(error)throw error;
    }catch(error){console.warn(error);toast(error.message||'저장하지 못했습니다.');}finally{button.disabled=false;}
  });
  window.motfCommunityDesign={render,load,mountSharing};window.addEventListener('motf:routechange',event=>{if(event.detail?.preserveDesignDialogs)return;dialog.close();mealDialog.close();if(event.detail?.route==='community'){locationState();render();load();}});window.addEventListener('popstate',()=>{locationState();render();});window.addEventListener('motf:auth-ready',()=>load(true));
  const market=$('#marketIntro');new MutationObserver(()=>{const body=$('.market-intro-body',market);if(body&&!$('[data-local-meal]',body))body.insertAdjacentHTML('beforeend','<button class="text-button" data-local-meal>'+icon('calculator')+' 추천 주문량 보기</button>');}).observe(market,{childList:true,subtree:true});
  pcMedia.addEventListener('change',()=>{if(currentRoute()==='community')render();});
  renderMeal();setTimeout(load,600);
})();
