const money = (value) => `${Number(value).toLocaleString("ko-KR")}원`;
const formatPhone = (value = "") => {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 11);
  if (digits.startsWith("02")) {
    if (digits.length <= 2) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    if (digits.length <= 10) return `${digits.slice(0, 2)}-${digits.slice(2, digits.length - 4)}-${digits.slice(-4)}`;
  }
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
};
const parseMoneyInput = (value = "") => Number(String(value || "").replace(/[^0-9]/g, "")) || 0;
const formatMoneyInput = (value = "") => {
  const amount = parseMoneyInput(value);
  return amount ? amount.toLocaleString("ko-KR") : "";
};
const formatDateTime = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};
function formatMarketPickup(date, time) {
  if (!date && !time) return "수령 일시 확인 필요";
  return [date || "날짜 미기록", String(time || "").slice(0, 5)].filter(Boolean).join(" ");
}

window.motfValidMarketPickup = function validMarketPickup(date, time) {
  return window.MotfStayBookingWindow.valid(date) && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
    && Date.parse(`${date}T${time}:00+09:00`) > Date.now();
};
const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "'": "&#39;",
  '"': "&quot;",
}[character]));
window.motfEscapeHtml = escapeHtml;
const catalogLabel = value => {
  const text = document.createElement("textarea");
  text.innerHTML = String(value ?? "");
  return escapeHtml(text.value);
};
window.motfCatalogLabel = catalogLabel;

const TOSS_CLIENT_KEYS = {
  stay: window.MOTF_CONFIG?.TOSS_STAY_CLIENT_KEY?.trim() || window.MOTF_CONFIG?.TOSS_CLIENT_KEY?.trim() || "",
  market: window.MOTF_CONFIG?.TOSS_MARKET_CLIENT_KEY?.trim() || "",
};
let activeTossPaymentWindow = null;
const PENDING_PAYMENT_STORAGE_KEY = "motf.pendingPayment";
const MAX_SINGLE_PAYMENT_AMOUNT = 10_000_000;
const PAYMENT_LIMIT_MESSAGE = "단건 결제는 10,000,000원까지 가능합니다. 숙박 일정이나 주문 수량을 조정해주세요.";
const DEFAULT_STAY_REGION = "가평";
const DEFAULT_STAY_PEOPLE = 10;
const LAUNCH_STAY_REGION = "가평";
const MOZART_STAY_ID = "50e5c710-3310-4eaa-8f09-9f7c768ff066";
const MOZART_SATURDAY_RATE_ROOMS = new Set([
  "5667ef8e-e75c-455f-88c3-caa00a556054", "f1fcc0a1-9e7d-4604-a249-bf5692175d41",
  "28b1ade5-1d61-4f15-9c24-8ae915f79dd2", "aef1a0d3-fede-4c8f-8066-ec5928f3a961",
]);
const DAESUNG_MARKET_INTRO = "단체 행사에 필요한 고기, 쌈채소, 주류, 음료 등의 식자재를 합리적인 가격에 구매할 수 있는 지역 공판장입니다! 현장 수령 시 상황에 따라 숙소까지 픽업이 가능할 수 있습니다.";

function normalizeStayRegion(value = "", address = "") {
  const region = String(value || "").trim();
  const locationText = `${region} ${String(address || "")}`.replace(/\s+/g, " ").trim();
  if (/가평|대성리/.test(locationText)) return LAUNCH_STAY_REGION;
  return region || "지역 미정";
}
window.motfNormalizeStayRegion = normalizeStayRegion;

let NAVER_MAP_KEY_ID = window.MOTF_CONFIG?.NAVER_MAP_KEY_ID?.trim() || "";
const NAVER_MAP_SCRIPT_ID = "motf-naver-map-sdk";
let naverMapPromise = null;

const mapState = {
  stays: { map: null, markers: [], infoWindow: null, version: 0 },
  market: { map: null, markers: [], infoWindow: null, version: 0 },
};

const photo = (id, params = "auto=format&fit=crop&w=1200&q=82") =>
  `https://images.unsplash.com/${id}?${params}`;

let stays = [
  {
    id: "river",
    name: "가평 리버사이드 펜션",
    region: "가평",
    price: 720000,
    maxPeople: 40,
    rating: 4.8,
    reviews: 128,
    distance: "가평역 차량 12분",
    location: { lat: 37.8314, lng: 127.5098 },
    detailTags: ["seaside", "convenience", "barbecue", "screen", "karaoke", "pool"],
    roomCount: 5,
    bathCount: 4,
    image: photo("photo-1564013799919-ab600027ffc6"),
    images: [
      photo("photo-1564013799919-ab600027ffc6"),
      photo("photo-1510798831971-661eb04b3739"),
      photo("photo-1505693416388-ac5ce068fe85"),
    ],
    intro: "강변 데크와 넓은 바베큐장을 갖춘 30명대 MT 팀용 단체 펜션입니다.",
    amenities: ["대형 바베큐장", "노래방", "세미나실", "주차 8대", "빔프로젝터", "취사 가능"],
    fees: ["바베큐 숯/그릴 120,000원", "기준 32명 초과 시 1인 20,000원", "얼리 체크인 시간당 50,000원"],
    policy: ["숙박 7일 전 100% 환불", "3일 전 50% 환불", "당일 취소 환불 불가", "시설 파손 시 실비 정산"],
    rooms: [
      {
        name: "단체동 A",
        capacity: "24~32명",
        price: 720000,
        image: photo("photo-1505693416388-ac5ce068fe85"),
        features: ["온돌방 3", "화장실 3", "거실형"],
      },
      {
        name: "별채 B",
        capacity: "12~18명",
        price: 430000,
        image: photo("photo-1613490493576-7fde63acd811"),
        features: ["복층", "개별 바베큐", "조용한 위치"],
      },
      {
        name: "전체 대관",
        capacity: "35~40명",
        price: 980000,
        image: photo("photo-1600585154340-be6161a56a0c"),
        features: ["독채", "운동장", "세미나실 포함"],
      },
    ],
  },
  {
    id: "pine",
    name: "양평 숲속 스테이",
    region: "양평",
    price: 930000,
    maxPeople: 48,
    rating: 4.7,
    reviews: 94,
    distance: "양평역 차량 18분",
    location: { lat: 37.4918, lng: 127.4877 },
    detailTags: ["valley", "barbecue", "screen", "karaoke", "field", "convenience"],
    roomCount: 6,
    bathCount: 4,
    image: photo("photo-1449158743715-0a90ebb6d2d8"),
    images: [
      photo("photo-1449158743715-0a90ebb6d2d8"),
      photo("photo-1600607687939-ce8a6c25118c"),
      photo("photo-1523217582562-09d0def993a6"),
    ],
    intro: "넓은 잔디 마당과 독립 강당이 있어 신입생 OT와 학과 MT에 잘 맞습니다.",
    amenities: ["독립 강당", "잔디 마당", "족구장", "주방 2개", "방송 장비", "버스 진입 가능"],
    fees: ["강당 이용 150,000원", "침구 추가 1세트 8,000원", "기준 40명 초과 시 1인 18,000원"],
    policy: ["숙박 10일 전 100% 환불", "5일 전 70% 환불", "2일 전 30% 환불", "소음 민원 발생 시 이용 제한"],
    rooms: [
      {
        name: "메인 하우스",
        capacity: "30~40명",
        price: 930000,
        image: photo("photo-1600607687920-4e2a09cf159d"),
        features: ["방 6", "화장실 4", "강당 인접"],
      },
      {
        name: "숲동",
        capacity: "15~22명",
        price: 560000,
        image: photo("photo-1500530855697-b586d89ba3ee"),
        features: ["테라스", "개별 주방", "조용한 위치"],
      },
      {
        name: "전체 대관",
        capacity: "42~48명",
        price: 1250000,
        image: photo("photo-1600607688969-a5bfcd646154"),
        features: ["단독 행사", "강당 포함", "버스 주차"],
      },
    ],
  },
  {
    id: "campus",
    name: "강촌 캠퍼스 리조트",
    region: "강촌",
    price: 1450000,
    maxPeople: 70,
    rating: 4.6,
    reviews: 211,
    distance: "강촌역 도보 9분",
    location: { lat: 37.8056, lng: 127.6341 },
    detailTags: ["station", "convenience", "screen", "mic", "field"],
    roomCount: 10,
    bathCount: 8,
    image: photo("photo-1601918774946-25832a4be0d6"),
    images: [
      photo("photo-1601918774946-25832a4be0d6"),
      photo("photo-1600566753190-17f0baa2a6c3"),
      photo("photo-1596394516093-501ba68a0ba6"),
    ],
    intro: "역에서 가까운 대형 리조트형 숙소로 50명 이상 대규모 행사에 적합합니다.",
    amenities: ["대강당", "음향 장비", "편의점 인접", "엘리베이터", "객실 분리", "관리자 상주"],
    fees: ["대강당 250,000원", "음향 장비 80,000원", "기준 60명 초과 시 1인 15,000원"],
    policy: ["숙박 14일 전 100% 환불", "7일 전 50% 환불", "3일 전 20% 환불", "분리수거 미준수 시 청소비 발생"],
    rooms: [
      {
        name: "캠퍼스홀 패키지",
        capacity: "45~60명",
        price: 1450000,
        image: photo("photo-1596394516093-501ba68a0ba6"),
        features: ["객실 10", "대강당", "조식 선택"],
      },
      {
        name: "스탠다드 단체",
        capacity: "30~44명",
        price: 1030000,
        image: photo("photo-1560448204-e02f11c3d0e2"),
        features: ["객실 7", "소강당", "역 인접"],
      },
      {
        name: "전체 플로어",
        capacity: "61~70명",
        price: 1720000,
        image: photo("photo-1566073771259-6a8506099945"),
        features: ["층 단독", "운영실", "야간 담당자"],
      },
    ],
  },
  {
    id: "station",
    name: "대성리 스테이션 하우스",
    region: "대성리",
    price: 580000,
    maxPeople: 30,
    rating: 4.5,
    reviews: 57,
    distance: "대성리역 도보 6분",
    location: { lat: 37.6842, lng: 127.3794 },
    detailTags: ["station", "convenience", "barbecue", "screen", "outdoor"],
    roomCount: 3,
    bathCount: 2,
    image: photo("photo-1522708323590-d24dbb6b0267"),
    images: [
      photo("photo-1522708323590-d24dbb6b0267"),
      photo("photo-1493809842364-78817add7ffb"),
      photo("photo-1507089947368-19c1da9775ae"),
    ],
    intro: "작은 학생회와 동아리 MT가 쓰기 좋은 역세권 숙소입니다.",
    amenities: ["역 도보권", "루프탑", "개별 바베큐", "보드게임", "주차 4대", "편의점 3분"],
    fees: ["루프탑 바베큐 90,000원", "침구 추가 1세트 7,000원", "기준 24명 초과 시 1인 16,000원"],
    policy: ["숙박 7일 전 100% 환불", "4일 전 60% 환불", "1일 전 20% 환불", "야외 소음 22시 이후 제한"],
    rooms: [
      {
        name: "루프탑 단체룸",
        capacity: "20~24명",
        price: 580000,
        image: photo("photo-1493809842364-78817add7ffb"),
        features: ["방 3", "루프탑", "역 인접"],
      },
      {
        name: "복층룸",
        capacity: "14~18명",
        price: 390000,
        image: photo("photo-1507089947368-19c1da9775ae"),
        features: ["복층", "개별 취사", "소규모"],
      },
      {
        name: "전체 대관",
        capacity: "25~30명",
        price: 720000,
        image: photo("photo-1600585152220-90363fe7e115"),
        features: ["독채", "루프탑 포함", "주차 4대"],
      },
    ],
  },
];

const legacyDemoStores = [
  {
    id: "daesung-market",
    name: "대성 공판장",
    region: "가평",
    type: "숙소 배송·매장 픽업 가능",
    rating: 4.9,
    location: { lat: 37.6844, lng: 127.3797 },
    image: photo("photo-1542838132-92c53300491e"),
    intro: DAESUNG_MARKET_INTRO,
    products: [
      {
        id: "daesung-water-500",
        category: "주류/음료",
        name: "생수 500ml",
        unit: "20병 묶음",
        price: 9000,
        origin: "국내 유통",
        image: photo("photo-1523362628745-0c100150b504"),
        detail: "단체 MT 식사용과 이동 중 음용으로 준비하기 좋은 기본 생수 묶음입니다.",
      },
      {
        id: "daesung-pork-belly",
        category: "식재료",
        name: "국내산 삼겹살",
        unit: "1kg",
        price: 18900,
        origin: "돼지고기 국내산",
        image: photo("photo-1602470520998-f4a52199a3d6"),
        detail: "바비큐용으로 손질된 냉장 삼겹살입니다. 인원수에 맞춰 수량을 조절해 주문할 수 있습니다.",
      },
      {
        id: "daesung-pork-neck",
        category: "식재료",
        name: "목살 바비큐용",
        unit: "1kg",
        price: 17900,
        origin: "돼지고기 국내산",
        image: photo("photo-1551028150-64b9f398f678"),
        detail: "삼겹살과 함께 구성하기 좋은 바비큐용 목살 상품입니다.",
      },
      {
        id: "daesung-vegetables",
        category: "식재료",
        name: "쌈채소 세트",
        unit: "10인분",
        price: 12000,
        origin: "국내산",
        image: photo("photo-1540420773420-3366772f4999"),
        detail: "상추, 깻잎 등 바비큐 식사에 필요한 기본 쌈채소 구성입니다.",
      },
      {
        id: "daesung-paper-plate",
        category: "일회용품",
        name: "일회용 접시",
        unit: "50개입",
        price: 3500,
        origin: "국내 유통",
        image: photo("photo-1589365278144-c9e705f843ba"),
        detail: "단체 식사 준비에 필요한 기본 일회용 접시입니다.",
      },
      {
        id: "daesung-cup-chopstick",
        category: "일회용품",
        name: "일회용 컵·젓가락 세트",
        unit: "50인 세트",
        price: 6000,
        origin: "국내 유통",
        image: photo("photo-1627989580309-bfaf3e58af6f"),
        detail: "컵과 젓가락을 함께 준비할 수 있는 MT 단체용 기본 세트입니다.",
      },
    ],
  },
];

const activities = [];

const communityBoards = [
  {
    id: "market-share",
    title: "나눔장터",
    description: "남는 고기, 술, 일회용품을 같은 지역 MT 팀에게 나눔하거나 양도해요.",
    posts: [],
  },
  {
    id: "match",
    title: "대결신청",
    description: "족구, 피구, 장기자랑, 레크레이션 대결을 같은 지역 MT 팀에게 신청해요.",
    posts: [],
  },
  {
    id: "field-info",
    title: "현장 정보",
    description: "픽업, 택시, 편의점, 날씨, 소음 규칙처럼 현장에서 필요한 정보를 공유해요.",
    posts: [],
  },
  { id:"together", title:"같이 가요", description:"합동 MT와 취향 모임에 함께할 사람을 찾아요.", posts:[] },
];

// 실제 승인된 공판장과 공개 상품만 catalog.js에서 채웁니다.
let stores = [];

const state = {
  selectedStay: stays[0],
  selectedRoom: stays[0].rooms[0],
  selectedStore: null,
  selectedProduct: null,
  activeCategory: "전체",
  marketQuery: "",
  stayBudgetOverride: null,
  cart: [],
  directPurchase: null,
  reservations: [],
  orders: [],
  reviews: [],
  reviewSummaries: {},
  reviewScope: "all",
  reviewTargets: [],
  stayPage: 1,
  staysPerPage: 5,
  mtProjects: [],
  mtProjectMode: "list",
  mtDirectoryFilter: "mine",
  mtCandidates: ["station", "river", "pine"],
  mtCandidateRecords: stays.filter((stay) => ["station", "river", "pine"].includes(String(stay.id))),
  mtProject: {
    id: null,
    title: "",
    organization_name: "",
    region: "대성리",
    starts_on: "2026-08-14",
    ends_on: "2026-08-15",
    guest_count: 32,
    status: "planning",
    estimated_budget: 2500000,
    items: [], itinerary: [], notices: [],
  },
  publicCandidateStays: [],
  catalogError: "",
  catalogLoading: true,
  chats: [
    {
      id: "river-chat",
      title: "가평 리버사이드 펜션",
      subtitle: "바베큐장, 체크인 문의",
      messages: [
        { from: "admin", text: "moTF가 예약 규칙과 결제 내역을 함께 확인하는 중개 채팅입니다.", read: true },
        { from: "user", text: "6월 12일 32명인데 바베큐장 18시부터 이용 가능할까요?", read: true },
        { from: "owner", text: "가능합니다. 숯과 그릴 포함이면 120,000원이 추가됩니다.", read: false },
      ],
    },
    {
      id: "market-chat",
      title: "대성 공판장",
      subtitle: "수령 시간, 상품 문의",
      messages: [
        { from: "admin", text: "공판장 주문은 수령 시간과 품목을 함께 확인해 주세요.", read: true },
        { from: "owner", text: "대성리 인근 숙소는 사전 협의 후 배송 가능합니다.", read: false },
      ],
    },
  ],
  activeChatId: "river-chat",
  rating: 10,
  activeBoardId: "market-share",
  activeActivityId: "bingo",
  activePostId: "share-soju",
  pendingPayment: null,
  paymentResult: null,
  stayAvailability: {
    key: "",
    loadingKey: "",
    unavailableOfferingIds: new Set(),
  },
  publicStayCalendar: { businessId: "", blocks: [], loading: false },
  platformEvents: [],
  homepageCards: [],
  homeCarouselManaged: false,
  eventFilter: "all",
  selectedEvent: null,
  gallery: { images: [], index: 0, alt: "" },
  pendingMtCandidateId: "",
  selectedUsageIds: new Set(),
  pointAccount: { balance: 0, lifetimeEarned: 0, lifetimeUsed: 0 },
  pointHistory: [],
  checkoutBenefitPreview: { stay: null, market: null },
  checkoutBenefitContext: { stay: "", market: "" },
  favoriteStayIds: loadLocalFavoriteStayIds(),
  favoriteLoadedForUser: "",
  favoriteEventIds: new Set(),
  favoriteEventsLoadedForUser: "",
};

window.motfCatalogRegionNames = null;
window.motfServiceRegions = [];
window.motfApplyCatalog = function applyCatalog(nextStays, nextStores, options = {}) {
  const route = currentRoute();
  if (Array.isArray(nextStays)) {
    const currentParams = new URLSearchParams(window.location.search);
    const requestedStayId = currentParams.get("stay") || state.selectedStay?.id;
    const requestedRoomId = currentParams.get("room") || state.selectedRoom?.id;
    stays = nextStays.map((stay) => ({
      ...stay,
      region: normalizeStayRegion(stay.region, stay.distance),
    }));
    window.motfCatalogRegionNames = [...new Set(stays.flatMap(stay =>
      Array.isArray(stay.regions) ? stay.regions : [stay.region]
    ).filter(name => name && name !== "지역 미정"))];
    if (!window.motfRegionSyncReady) window.motfServiceRegions = window.motfCatalogRegionNames;
    window.dispatchEvent(new Event("motf:catalog-regions"));
    const regionSelect = qs("#stayRegion");
    if (regionSelect) {
      const selectedRegion = regionSelect.value;
      const regions = window.motfServiceRegions || [DEFAULT_STAY_REGION, '대성리'];
      regionSelect.innerHTML = regions.map((region) => `<option value="${escapeHtml(region)}">${escapeHtml(region)}</option>`).join("");
      regionSelect.value = regions.includes(selectedRegion) ? selectedRegion : (regions[0] || "");
    }
    if (["stayDetail", "roomDetail", "booking"].includes(route)) applyRouteSelection(route);
    else setStaySelection(requestedStayId, requestedRoomId);
  }
  if (Array.isArray(nextStores)) {
    const selectedId = state.selectedProduct?.id;
    stores = nextStores;
    const selected = selectedId ? findProduct(selectedId) : null;
    state.selectedStore = selected?.store || stores[0] || null;
    state.selectedProduct = selected?.product || groupProductVariants(stores[0]?.products || [])[0] || null;
    if (route === "productDetail") applyRouteSelection(route);
    state.cart = [];
  }
  state.catalogLoading = false;
  state.catalogError = options.error ? "catalog_load_failed" : "";
  if (route === "home") renderHome();
  if (route === "stays") renderStays();
  if (route === "stayDetail") renderStayDetail();
  if (route === "roomDetail") renderRoomDetail();
  if (route === "booking") renderBooking();
  if (route === "market") renderStores();
  if (route === "storeDetail") renderStoreDetail();
  if (route === "productDetail") renderProductDetail();
};

window.motfGetReservationDraft = function getReservationDraft() {
  if (!state.selectedStay || !state.selectedRoom) return null;
  const requestDetails = [
    stayDateRangeLabel(),
    `체크인 ${qs("#bookingCheckIn").value}`,
    `체크아웃 ${qs("#bookingCheckOut").value}`,
    `시설 이용 ${qs("#bookingFacility").value}`,
    qs("#bookingMemo").value.trim(),
  ].filter(Boolean).join(" / ");
  return {
    business_id: state.selectedStay.id,
    offering_id: state.selectedRoom.id,
    customer_name: qs("#bookingName").value.trim(),
    group_name: qs("#bookingOrg").value.trim() || null,
    contact_phone: formatPhone(qs("#bookingPhone").value) || null,
    event_date: qs("#stayCheckInDate").value,
    check_out_date: qs("#stayCheckOutDate").value,
    guest_count: Number(qs("#bookingPeople").value),
    request_memo: requestDetails || null,
  };
};

window.motfApplyLaunchContent = function applyLaunchContent(events = [], cards = [], social = {}) {
  state.platformEvents = Array.isArray(events) ? events : [];
  const requestedEventId = new URLSearchParams(window.location.search).get("event") || initialLocationParams.get("event");
  if (requestedEventId) {
    state.selectedEvent = state.platformEvents.find((event) => String(event.id) === String(requestedEventId)) || state.selectedEvent;
  }
  if (state.selectedEvent) {
    state.selectedEvent = state.platformEvents.find((event) => String(event.id) === String(state.selectedEvent.id)) || state.selectedEvent;
  }
  state.homepageCards = Array.isArray(cards) ? cards : [];
  state.homeCarouselManaged = social.homeCarouselManaged === true;
  const instagram = qs("[data-social-instagram]");
  if (instagram) instagram.dataset.url = social.instagram_url || "";
  if (currentRoute() === "home") renderHome();
  if (currentRoute() === "events") renderEvents();
  if (currentRoute() === "eventDetail") renderEventDetail();
};

window.motfGetRefundAccountDraft = function getRefundAccountDraft() {
  return {
    bank: qs("#bookingRefundBank")?.value || "",
    account_number: String(qs("#bookingRefundAccount")?.value || "").replace(/\D/g, ""),
    holder_name: qs("#bookingRefundHolder")?.value.trim() || "",
    phone: formatPhone(qs("#bookingPhone")?.value || window.motfCurrentUserProfile?.phone || "") || null,
    consent_at: new Date().toISOString(),
  };
};

window.motfApplyRefundAccount = function applyRefundAccount(account) {
  if (!account) return;
  if (qs("#bookingRefundBank")) qs("#bookingRefundBank").value = account.bank || "";
  if (qs("#bookingRefundAccount")) qs("#bookingRefundAccount").value = account.account_number || "";
  if (qs("#bookingRefundHolder")) qs("#bookingRefundHolder").value = account.holder_name || "";
};

function marketCheckoutItems() {
  return state.directPurchase || state.cart;
}

window.motfGetMarketOrderDraft = function getMarketOrderDraft() {
  const checkoutItems = marketCheckoutItems();
  const items = checkoutItems.map((cartItem) => {
    const found = findProduct(cartItem.productId);
    return {
      offering_id: found.product.id,
      quantity: cartItem.qty,
    };
  });
  return {
    business_id: checkoutItems.length ? findProduct(checkoutItems[0].productId)?.store.id : null,
    customer_name: window.motfCurrentUserProfile?.full_name || "이용자",
    contact_phone: window.motfCurrentUserProfile?.phone || null,
    pickup_place: "대성공판장",
    pickup_date: qs("#pickupDate").value,
    pickup_time: qs("#pickupTime").value,
    request_memo: qs("#pickupMemo").value.trim() || null,
    contains_alcohol: checkoutItems.some((item) => isAlcoholProduct(findProduct(item.productId)?.product || {})),
    items,
  };
};


window.motfStartPreparedPayment = function startPreparedPayment(intent, draft) {
  const type = intent.kind;
  const isStay = type === "stay";
  const isExtraCharge = type === "extra_charge";
  const amount = Number(intent.amount);
  const originalAmount = Number(intent.original_amount || intent.amount);
  if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_SINGLE_PAYMENT_AMOUNT || originalAmount > MAX_SINGLE_PAYMENT_AMOUNT) {
    throw new Error(PAYMENT_LIMIT_MESSAGE);
  }
  const pointsUsed = Number(intent.points_used || 0);
  const couponDiscount = Number(intent.coupon_discount || 0);
  state.pendingPayment = {
    type,
    title: isStay ? "숙소 예약" : isExtraCharge ? "숙소 추가 이용금" : "MT 장보기 주문",
    itemName: intent.order_name,
    amount,
    originalAmount,
    pointsUsed,
    couponDiscount,
    orderId: intent.order_id,
    userId: window.motfCurrentUserId || "",
    organizationId: draft.organization_id || null,
    customerName: draft.customer_name || window.motfCurrentUserProfile?.full_name || "이용자",
    customerPhone: draft.contact_phone || window.motfCurrentUserProfile?.phone || "",
    customerEmail: window.motfCurrentUserEmail || "",
    stayName: isStay ? state.selectedStay.name : isExtraCharge ? draft.stay_name : undefined,
    roomName: isStay ? state.selectedRoom.name : isExtraCharge ? draft.offering_name : undefined,
    storeName: isStay || isExtraCharge ? undefined : state.selectedStore.name,
    location: isStay ? state.selectedStay.distance : isExtraCharge ? undefined : "대성공판장 매장 픽업",
    date: isStay ? draft.event_date : isExtraCharge ? draft.event_date : undefined,
    checkOutDate: isStay ? draft.check_out_date : isExtraCharge ? draft.check_out_date : undefined,
    people: isStay ? draft.guest_count : isExtraCharge ? draft.guest_count : undefined,
    pickupDate: isStay || isExtraCharge ? undefined : draft.pickup_date,
    pickupTime: isStay || isExtraCharge ? undefined : draft.pickup_time,
    lines: [
      ...(draft.organization_id ? [["예약 소속", draft.group_name || "단체"]] : []),
      ...(isStay ? [["숙박일", `${draft.event_date} ~ ${draft.check_out_date}`]] : []),
      ...(isExtraCharge ? [["연결 예약", draft.offering_name || "숙소 예약"], ["추가 이용 항목", draft.items_label || "추가 이용금"]] : []),
      ...(!isStay && !isExtraCharge ? [["수령 일시", formatMarketPickup(draft.pickup_date, draft.pickup_time)]] : []),
      [isStay ? "객실 기본금" : isExtraCharge ? "추가 이용금" : "상품 금액", originalAmount],
      ...(isStay ? [["추가금", "숙소 현장 결제"]] : []),
      ...(couponDiscount ? [["할인코드", -couponDiscount]] : []),
      ...(pointsUsed ? [["포인트 사용", -pointsUsed]] : []),
    ],
  };
  savePendingPayment(state.pendingPayment);
  routeParents.payment = isStay ? "stays" : isExtraCharge ? "myUsage" : "market";
  navigate("payment");
};

window.motfApplyMyTransactions = function applyMyTransactions(reservations, orders) {
  state.reservations = reservations;
  state.orders = orders;
  renderMypage();
};

window.motfApplyPointData = function applyPointData(account = {}, ledger = []) {
  state.pointAccount = {
    balance: Number(account.balance || 0),
    lifetimeEarned: Number(account.lifetime_earned || 0),
    lifetimeUsed: Number(account.lifetime_used || 0),
  };
  state.pointHistory = Array.isArray(ledger) ? ledger : [];
  renderPointHistory();
};

window.motfApplyCheckoutBenefitPreview = function applyCheckoutBenefitPreview(kind, preview) {
  if (!Object.prototype.hasOwnProperty.call(state.checkoutBenefitPreview, kind)) return;
  state.checkoutBenefitPreview[kind] = preview ? { ...preview } : null;
  state.checkoutBenefitContext[kind] = preview ? checkoutPreviewContextKey(kind) : "";
  if (kind === "stay" && currentRoute() === "booking") renderBooking();
  if (kind === "market" && currentRoute() === "cart") renderCart();
};

window.motfAddCommunityPost = function addCommunityPost(post) {
  const board = communityBoards.find((item) => item.id === post.boardId) || communityBoards[0];
  board.posts.unshift({ id: post.id, title: post.title, body: post.body, likes: 0, comments: [], media: post.media || "", authorId: post.authorId, authorName: "익명", createdAt: post.createdAt });
  state.activeBoardId = board.id;
  state.activePostId = post.id;
  renderBoardDetail();
};

window.motfApplyCommunityData = function applyCommunityData(posts, comments) {
  if (!Array.isArray(posts)) return;
  const commentsByPost = (comments || []).reduce((map, item) => {
    const list = map.get(item.post_id) || [];
    list.push({ id: item.id, body: item.body, userId: item.user_id, replyTo: item.parent_user_id || null, createdAt: item.created_at });
    map.set(item.post_id, list); return map;
  }, new Map());
  communityBoards.forEach((board) => {
    const remote = posts.filter((post) => post.board_key === board.id).map((post) => ({
      id: post.id, title: post.title, body: post.body, authorId: post.author_id,
      authorName: post.author_name || "익명",
      createdAt: post.created_at, media: post.media_urls?.length ? `첨부 ${post.media_urls.length}` : "",
      comments: commentsByPost.get(post.id) || [],
    }));
    board.posts = remote;
  });
  if (currentRoute() === "community") renderCommunity();
  if (currentRoute() === "home") renderHome();
  if (currentRoute() === "boardDetail") renderBoardDetail();
  if (currentRoute() === "postDetail") renderPostDetail();
  void loadCommunityReactions("post", posts.map(post => post.id));
};

window.motfApplyRecreationActivities = function applyRecreationActivities(rows = []) {
  const next = (Array.isArray(rows) ? rows : []).map((item) => {
    const min = Number(item.people_min || 0);
    const max = Number(item.people_max || 0);
    const spaces = Array.isArray(item.spaces) ? item.spaces : [];
    const media = [...new Set((Array.isArray(item.media_urls) ? item.media_urls : []).map(safeExternalUrl).filter(Boolean))];
    const images = media.filter(url => recreationMediaKind(url) === "image");
    const cover = safeExternalUrl(item.cover_image_url) || images[0] || "";
    const exampleImages = [...new Set((Array.isArray(item.example_image_urls) ? item.example_image_urls : []).map(safeExternalUrl).filter(Boolean))];
    const video = safeExternalUrl(item.example_video_url) || media.find(url => recreationMediaKind(url) === "video") || "";
    return {
      id: item.id,
      title: item.title,
      people: min && max ? `${min}~${max}명` : max ? `최대 ${max}명` : "인원 협의",
      space: spaces.includes("indoor") && spaces.includes("outdoor") ? "any" : (spaces[0] || "any"),
      mood: item.play_type || "team",
      time: item.duration_minutes ? `${item.duration_minutes}분` : "시간 협의",
      note: item.summary || "운영팀 추천 레크레이션",
      media: media.length ? `자료 ${media.length}개` : "진행 안내",
      image: cover || photo("photo-1517048676732-d65bc937f952"),
      cover,
      attachmentImages: images.filter(url => url !== cover && !exampleImages.includes(url)),
      exampleQuestions: item.example_questions || "",
      exampleImages,
      mediaUrls: media,
      scriptExample: item.script_example || "",
      exampleVideoUrl: video,
      scriptFileUrl: safeExternalUrl(item.script_file_url),
      likes: 0,
      comments: [],
      detail: item.instructions || item.summary || "상세 진행 방법은 운영팀 안내를 확인해주세요.",
    };
  });
  activities.splice(0, activities.length, ...next);
  if (next.length && !next.some((item) => String(item.id) === String(state.activeActivityId))) state.activeActivityId = next[0].id;
  if (currentRoute() === "recreation") renderRecreation();
  if (currentRoute() === "activityDetail") renderActivityDetail();
  void loadCommunityReactions("activity", next.map(item => item.id));
};

window.motfClearUserScopedState = function clearUserScopedState() {
  state.directPurchase = null;
  state.cart = [];
  state.reservations = [];
  state.orders = [];
  state.mtProjects = [];
  state.mtProjectMode = "list";
  state.mtCandidates = [];
  state.mtCandidateRecords = [];
  state.mtProject = {
    id: null,
    title: "",
    organization_name: "",
    region: "가평",
    starts_on: "",
    ends_on: "",
    guest_count: 10,
    status: "planning",
    estimated_budget: 0,
    items: [],
    itinerary: [],
    notices: [],
  };
  state.selectedUsageIds.clear();
  state.pendingPayment = null;
  state.favoriteStayIds = new Set();
  state.favoriteLoadedForUser = "";
  state.favoriteEventIds = new Set();
  state.favoriteEventsLoadedForUser = "";
  clearPendingPayment();
  if (currentRoute() === "myMt") renderMyMt();
  if (currentRoute() === "myUsage" || currentRoute() === "mypage") renderMypage();
};

const routeParents = {
  home: "home",
  eventDetail: "events",
  stayDetail: "stays",
  roomDetail: "stays",
  booking: "stays",
  storeDetail: "market",
  productDetail: "market",
  cart: "market",
  payment: "",
  paymentResult: "",
  recreation: "community",
  activityDetail: "community",
  boardDetail: "community",
  postDetail: "community",
  myUsage: "mypage",
  organizations: "mypage",
  myAccount: "mypage",
  myGuide: "mypage",
  budgetPreview: "myUsage",
  review: "mypage",
  businessInfo: "home",
  terms: "home",
  privacy: "home",
  refundPolicy: "home",
  partnerInquiry: "home",
  feedback: "home",
  complete: "",
};

const appRoutes = new Set([
  "home",
  "events",
  "eventDetail",
  "myMt",
  "organizations",
  "stays",
  "stayDetail",
  "roomDetail",
  "booking",
  "market",
  "storeDetail",
  "productDetail",
  "cart",
  "payment",
  "paymentResult",
  "community",
  "recreation",
  "activityDetail",
  "boardDetail",
  "postDetail",
  "chat",
  "mypage",
  "myUsage",
  "myAccount",
  "myGuide",
  "budgetPreview",
  "review",
  "businessInfo",
  "terms",
  "privacy",
  "refundPolicy",
  "partnerInquiry",
  "feedback",
  "complete",
]);

const routePaths = {
  home: "/",
  events: "/events",
  eventDetail: "/events/detail",
  myMt: "/my-mt",
  organizations: "/organizations",
  stays: "/stays",
  stayDetail: "/stays/detail",
  roomDetail: "/stays/room",
  booking: "/stays/booking",
  market: "/market",
  storeDetail: "/market/store",
  productDetail: "/market/product",
  cart: "/market/cart",
  payment: "/payment",
  paymentResult: "/payment/result",
  community: "/community",
  recreation: "/community/recreation",
  activityDetail: "/community/recreation/detail",
  boardDetail: "/community/board",
  postDetail: "/community/post",
  chat: "/chat",
  mypage: "/mypage",
  myUsage: "/mypage/usage",
  myAccount: "/mypage/account",
  myGuide: "/mypage/guide",
  budgetPreview: "/mypage/budget",
  review: "/mypage/review",
  businessInfo: "/business-info",
  terms: "/terms",
  privacy: "/privacy",
  refundPolicy: "/refund-policy",
  partnerInquiry: "/partner-inquiry",
  feedback: "/feedback",
  complete: "/complete",
};

const pathRoutes = Object.entries(routePaths).reduce((routes, [route, path]) => {
  routes[path] = route;
  return routes;
}, { "/index.html": "home" });
const initialLocationPath = window.location.pathname.replace(/\/+$/, "") || "/";
const initialLocationParams = new URLSearchParams(window.location.search);

const legacyRouteAliases = {
  mySupport: "mypage",
};

const routeHistory = [];
let appHistoryDepth = 0;
const qs = (selector) => document.querySelector(selector);
const qsa = (selector) => [...document.querySelectorAll(selector)];
const FAVORITE_STAYS_STORAGE_KEY = "motf.favoriteStays.v1";
const MARKET_GUIDE_SESSION_KEY = "motf.marketGuide.seen";

function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

window.__motfRefreshIcons = refreshIcons;

function toast(message) {
  const el = qs("#toast");
  el.textContent = message;
  el.classList.add("show");
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => el.classList.remove("show"), 2200);
}

function loadFavoriteStayIds() {
  return new Set(state.favoriteStayIds || []);
}

function saveFavoriteStayIds(ids) {
  state.favoriteStayIds = new Set([...ids].map(String));
  window.localStorage.setItem(FAVORITE_STAYS_STORAGE_KEY, JSON.stringify([...ids]));
}

function loadLocalFavoriteStayIds() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(FAVORITE_STAYS_STORAGE_KEY) || "[]");
    return new Set(Array.isArray(saved) ? saved.map(String) : []);
  } catch {
    return new Set();
  }
}

function isFavoriteStay(stayId) {
  return loadFavoriteStayIds().has(String(stayId));
}

function isSupabaseUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || ""));
}

async function loadFavoriteStaysFromDatabase(force = false) {
  const userId = window.motfCurrentUserId || "";
  const client = window.motfSupabase;
  if (!userId || !client) {
    state.favoriteStayIds = loadLocalFavoriteStayIds();
    state.favoriteLoadedForUser = "";
    return;
  }
  if (!force && state.favoriteLoadedForUser === userId) return;
  const { data, error } = await client
    .from("user_favorite_stays")
    .select("business_id")
    .eq("user_id", userId);
  if (error) {
    console.warn("찜한 숙소를 불러오지 못했습니다.", error);
    state.favoriteStayIds = loadLocalFavoriteStayIds();
    state.favoriteLoadedForUser = "";
    return;
  }
  state.favoriteStayIds = new Set((data || []).map((item) => String(item.business_id)));
  state.favoriteLoadedForUser = userId;
}

function refreshFavoriteViews() {
  const route = currentRoute();
  if (route === "home") renderHomePicks();
  if (route === "stays") renderStays();
  if (route === "stayDetail") renderStayDetail();
  if (route === "mypage") renderMypage();
}

async function toggleFavoriteStay(stayId) {
  const userId = window.motfCurrentUserId || "";
  const client = window.motfSupabase;
  if (!userId || !client) {
    throw new Error("로그인 후 찜 기능을 이용할 수 있어요.");
  }
  if (!isSupabaseUuid(stayId)) {
    throw new Error("실제 등록된 숙소만 찜할 수 있어요.");
  }
  await loadFavoriteStaysFromDatabase();
  const ids = loadFavoriteStayIds();
  const key = String(stayId);
  const { data, error } = await client.rpc("toggle_favorite_stay", { target_business_id: key });
  if (error) throw error;
  const nextFavorite = Boolean(Array.isArray(data) ? data[0] : data);
  if (nextFavorite) ids.add(key);
  else ids.delete(key);
  state.favoriteStayIds = ids;
  state.favoriteLoadedForUser = userId;
  return nextFavorite;
}

async function loadFavoriteEventsFromDatabase(force = false) {
  const userId = window.motfCurrentUserId || "";
  const client = window.motfSupabase;
  if (!userId || !client) {
    state.favoriteEventIds = new Set();
    state.favoriteEventsLoadedForUser = "";
    return;
  }
  if (!force && state.favoriteEventsLoadedForUser === userId) return;
  const { data, error } = await client.from("user_favorite_events").select("event_id").eq("user_id", userId);
  if (error) {
    console.warn("MOriginal 즐겨찾기를 불러오지 못했습니다.", error);
    return;
  }
  state.favoriteEventIds = new Set((data || []).map((item) => String(item.event_id)));
  state.favoriteEventsLoadedForUser = userId;
}

async function toggleFavoriteEvent(eventId) {
  const userId = window.motfCurrentUserId || "";
  const client = window.motfSupabase;
  if (!userId || !client) throw new Error("로그인 후 즐겨찾기할 수 있어요.");
  await loadFavoriteEventsFromDatabase();
  const key = String(eventId);
  const active = state.favoriteEventIds.has(key);
  const query = active
    ? client.from("user_favorite_events").delete().eq("user_id", userId).eq("event_id", key)
    : client.from("user_favorite_events").insert({ user_id: userId, event_id: key });
  const { error } = await query;
  if (error) throw error;
  if (active) state.favoriteEventIds.delete(key);
  else state.favoriteEventIds.add(key);
  return !active;
}

function favoriteStayButton(stay, compact = false) {
  const active = isFavoriteStay(stay.id);
  return `<button class="favorite-stay-button ${active ? "active" : ""} ${compact ? "compact" : ""}" type="button" data-toggle-favorite-stay="${stay.id}" aria-pressed="${active}" aria-label="${escapeHtml(stay.name)} ${active ? "찜 해제" : "찜하기"}"><i data-lucide="heart"></i>${compact ? "" : `<span>${active ? "찜 해제" : "찜하기"}</span>`}</button>`;
}

async function shareOrCopy({ title, text, url, successMessage = "공유 링크를 복사했습니다." }) {
  const shareData = { title, text, url };
  if (navigator.share) {
    try {
      await navigator.share(shareData);
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast(successMessage);
  } catch {
    window.prompt("아래 링크를 복사해서 공유해주세요.", url);
  }
}

function stayShareUrl(stay) {
  return `${window.location.origin}/stays/detail?stay=${encodeURIComponent(stay.id)}`;
}

function setStaySelection(stayId, roomId) {
  state.selectedStay = stays.find((stay) => String(stay.id) === String(stayId)) || null;
  const rooms = state.selectedStay?.rooms || [];
  state.selectedRoom = roomId
    ? rooms.find((room) => String(room.id) === String(roomId)) || null
    : rooms[0] || null;
}

function openStayDetail(stayId) {
  if (!stays.some(stay => String(stay.id) === String(stayId))) {
    toast("현재 볼 수 없는 숙소입니다. 목록을 다시 확인해주세요.");
    return false;
  }
  setStaySelection(stayId);
  navigate("stayDetail", {params: new URLSearchParams({stay: stayId})});
  return true;
}

function applyRouteSelection(route) {
  const currentParams = new URLSearchParams(window.location.search);
  const routePath = routePaths[route] || "/";
  const params = currentParams.toString()
    ? currentParams
    : (initialLocationPath === routePath ? initialLocationParams : currentParams);
  if (["stayDetail", "roomDetail", "booking"].includes(route)) {
    const stayId = currentParams.get("stay");
    const roomId = currentParams.get("room");
    setStaySelection(stayId, route === "stayDetail" ? null : roomId);
    if (route !== "stayDetail" && !roomId) state.selectedRoom = null;
  }
  if (route === "eventDetail") {
    const eventId = params.get("event");
    if (eventId) state.selectedEvent = state.platformEvents.find((item) => String(item.id) === String(eventId)) || state.selectedEvent;
  }
  if (route === "productDetail") {
    const productId = currentParams.get("product");
    if (productId) {
      const found = findProduct(productId);
      state.selectedProduct = found?.product || null;
      if (found) state.selectedStore = found.store;
    }
  }
}

function maybeShowMarketGuide() {
  if (window.innerWidth >= 1024 && window.motfDesktopUI) return window.motfDesktopUI.showMarketGuide();
  const dialog = qs("#marketGuideDialog");
  if (!dialog || dialog.open || window.sessionStorage.getItem(MARKET_GUIDE_SESSION_KEY)) return;
  window.sessionStorage.setItem(MARKET_GUIDE_SESSION_KEY, "1");
  window.setTimeout(() => {
    if (currentRoute() === "market") {
      dialog.showModal?.();
      refreshIcons();
    }
  }, 180);
}

function currentRoute() {
  return qs(".view.active")?.id || "home";
}

function routeFromLocation() {
  const normalizedPath = window.location.pathname.replace(/\/+$/, "") || "/";
  const params = new URLSearchParams(window.location.search);
  if (normalizedPath === "/community" && params.get("section") === "recreation") {
    window.history.replaceState({ ...window.history.state, route:"recreation" }, "", routePaths.recreation);
    return "recreation";
  }
  const hashRoute = window.location.hash.replace(/^#!/, "").replace("#", "");
  if (appRoutes.has(hashRoute)) return hashRoute;
  const queryRoute = params.get("route");
  const resolvedQueryRoute = legacyRouteAliases[queryRoute] || queryRoute;
  if (appRoutes.has(resolvedQueryRoute)) return resolvedQueryRoute;
  return pathRoutes[normalizedPath] || "home";
}

function routeUrl(route, optionParams = null) {
  const path = routePaths[route] || "/";
  const params = optionParams instanceof URLSearchParams
    ? new URLSearchParams(optionParams)
    : new URLSearchParams();
  const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";
  const initialParam = (name) => initialLocationPath === path && currentPath === path ? initialLocationParams.get(name) : "";
  const selectedStayId = state.selectedStay?.id || "";
  const selectedRoomId = state.selectedRoom?.id || "";
  if (route === "stayDetail" && !params.has("stay") && selectedStayId) params.set("stay", selectedStayId);
  if (route === "roomDetail" || route === "booking") {
    if (!params.has("stay") && selectedStayId) params.set("stay", selectedStayId);
    if (!params.has("room") && selectedRoomId) params.set("room", selectedRoomId);
  }
  if (route === "eventDetail" && !params.has("event") && (initialParam("event") || state.selectedEvent?.id)) params.set("event", initialParam("event") || state.selectedEvent.id);
  if (route === "productDetail" && !params.has("product") && state.selectedProduct?.id) params.set("product", state.selectedProduct.id);
  const query = params.toString();
  return `${window.location.origin}${path}${query ? `?${query}` : ""}`;
}

function preservePendingMtInvite() {
  const inviteCode = new URLSearchParams(window.location.search).get("invite");
  if (inviteCode) window.sessionStorage.setItem("motf.pendingMtInvite", inviteCode.trim().toUpperCase());
}

function updateBrowserRoute(route, options = {}) {
  if (options.updateHistory === false) return;
  const method = options.replace ? "replaceState" : "pushState";
  const previous = window.history.state || {};
  const historyEntry = { route };
  if (["stays", "stayDetail", "roomDetail"].includes(route)) {
    const context = options.mtStayContext || previous.mtStayContext;
    if (context) historyEntry.mtStayContext = context;
  }
  window.history[method](historyEntry, "", routeUrl(route, options.params));
  if (!options.replace) appHistoryDepth += 1;
}

function replaceBrowserRoute(route) {
  window.history.replaceState({ route }, "", routeUrl(route));
}

function navigate(route, options = {}) {
  if (route === "budgetPreview" && window.motfOpenBudgetPreview) {
    const project = currentRoute() === "myMt" && state.mtProjectMode === "detail" ? state.mtProject : null;
    window.motfOpenBudgetPreview(project?.final_reservation_id ? [project.final_reservation_id] : [...state.selectedUsageIds], project ? { project } : {});
    return;
  }
  if (!appRoutes.has(route)) route = "home";
  if (route !== "market") qs("#marketGuideDialog")?.close();
  const previousRoute = currentRoute();
  if (options.record !== false && previousRoute && previousRoute !== route) {
    routeHistory.push(previousRoute);
    if (routeHistory.length > 30) routeHistory.shift();
  }
  const entry = window.history.state;
  const restoreMt = options.updateHistory === false && entry?.mtWorkspaceId
    && entry.mtWorkspaceId === state.mtProject?.id && entry.mtWorkspaceUser === window.motfCurrentUserId;
  if (route === "myMt" && options.keepMtWorkspace !== true && !restoreMt) state.mtProjectMode = "list";
  else if (route === "myMt" && restoreMt) state.mtProjectMode = "detail";
  Object.entries(mapState).forEach(([kind, entry]) => {
    if (route !== kind) {
      entry.version += 1;
      entry.map?.stop();
    }
  });
  qsa(".view").forEach((view) => view.classList.toggle("active", view.id === route));
  document.body.dataset.currentRoute = route;
  const activeNav = routeParents[route] ?? route;
  qsa(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.route === activeNav));
  updateBrowserRoute(route, options);
  if (route === "stays") {
    const context = options.mtStayContext || (options.updateHistory === false ? mtStaySearchContext() : null);
    if (context) applyMtStaySearch(context);
  }
  renderRoute(route);
  window.dispatchEvent(new CustomEvent("motf:routechange", {
    detail: { route, previousRoute },
  }));
  if (options.scroll !== false) {
    window.scrollTo({ top: 0, behavior: "auto" });
  }
  refreshIcons();
}

function goBack(fallbackRoute = "home") {
  if (appHistoryDepth > 0) {
    window.history.back();
    return;
  }
  const previousRoute = routeHistory.pop() || fallbackRoute || "home";
  navigate(previousRoute, { record: false, replace: true });
}

function renderRoute(route) {
  applyRouteSelection(route);
  if (route === "home") renderHome();
  if (route === "events") renderEvents();
  if (route === "eventDetail") renderEventDetail();
  if (route === "myMt") renderMyMt();
  if (route === "stays") renderStays();
  if (route === "stayDetail") renderStayDetail();
  if (route === "roomDetail") renderRoomDetail();
  if (route === "booking") renderBooking();
  if (route === "market") renderStores();
  if (route === "storeDetail") renderStoreDetail();
  if (route === "productDetail") renderProductDetail();
  if (route === "cart") renderCart();
  if (route === "payment") renderPayment();
  if (route === "paymentResult") renderPaymentResult();
  if (route === "community") renderCommunity();
  if (route === "recreation") {
    qs("#recreation")?.classList.remove("compose-mode");
    const recreationForm = qs("#activitySubmitForm");
    if (recreationForm) { recreationForm.hidden = true; recreationForm.classList.remove("full-page-compose"); }
    renderRecreation();
  }
  if (route === "activityDetail") renderActivityDetail();
  if (route === "boardDetail") renderBoardDetail();
  if (route === "postDetail") renderPostDetail();
  if (route === "chat") renderChat();
  if (route === "mypage") renderMypage();
  if (route === "myUsage") renderMypage();
  if (route === "review") renderReviews();
  if (route === "market") maybeShowMarketGuide();
}

const homeStories = [
  {
    category: "moTF PICK",
    title: "MT에서 미친 텐션 끌어올리는 게임을 원한다면?",
    summary: "moTF 엄선 뜨거워지는 게임들",
    image: photo("photo-1529156069898-49953e39b3ac", "auto=format&fit=crop&w=1200&q=84"),
    route: "recreation",
    featured: true,
  },
  {
    category: "장보기 가이드",
    title: "50명 MT, 얼마나 사야 되지?",
    summary: "moTF 데이터로 보는 평균 주문량",
    image: photo("photo-1529193591184-b1d58069ecdd", "auto=format&fit=crop&w=900&q=82"),
    route: "community",
    section: "orderRecommend",
  },
  {
    category: "게시판 모음",
    title: "새로운 경험을 하고 싶다면?",
    summary: "교통 정보부터 현장 나눔까지",
    image: photo("photo-1527529482837-4698179dc6ce", "auto=format&fit=crop&w=900&q=82"),
    route: "community",
    section: "boards",
  },
];

const launchCommunityBoards = () => communityBoards;

const marketBundleImages = [
  photo("photo-1544025162-d76694265947", "auto=format&fit=crop&w=1000&q=84"),
  photo("photo-1510812431401-41d2bd2722f3", "auto=format&fit=crop&w=1000&q=84"),
  photo("photo-1612929633738-8fe44f7ec841", "auto=format&fit=crop&w=1000&q=84"),
];

function renderHome() {
  if (window.motfLocalDesign) return window.motfLocalDesign.render();
  renderHomePicks();
  renderHomeEvents();
  renderHomeCardNews();
  renderHomeMarketPicks();
  renderHomeStories();
  syncStaySearchPanel(qs("#home") || document);
  window.motfHomeDesign?.render({ cards: state.homepageCards, events: state.platformEvents });
}

function effectiveEventStatus(event) {
  const now = Date.now();
  const starts = new Date(event.starts_at).getTime();
  const opens = new Date(event.application_opens_at).getTime();
  const closes = new Date(event.application_closes_at).getTime();
  if (["draft", "cancelled", "completed"].includes(event.status)) return event.status;
  if (Number.isFinite(starts) && now >= new Date(event.ends_at).getTime()) return "completed";
  if (event.status === "closed" || now >= closes || Number(event.application_count) >= Number(event.capacity)) return "closed";
  if (now >= opens) return "open";
  return "scheduled";
}

function eventStatusLabel(status) {
  return { open: "신청 중", scheduled: "곧 신청", closed: "신청 마감", completed: "진행 종료", cancelled: "취소" }[status] || "준비 중";
}

function formatEventDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "일정 확인 중";
  return new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

function safeExternalUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : "";
  } catch {
    return "";
  }
}

function recreationMediaKind(url) {
  const pathname = new URL(url).pathname;
  if (/\.(png|jpe?g|jfif|webp|gif)$/i.test(pathname)) return "image";
  if (/\.(mp4|webm|mov)$/i.test(pathname)) return "video";
  return "file";
}

function eventCard(event, featured = false) {
  const status = effectiveEventStatus(event);
  const formUrl = status === "open" ? safeExternalUrl(event.google_form_url) : "";
  const favorite = state.favoriteEventIds.has(String(event.id));
  return `<article class="platform-event-card original-program event-card-${status} ${featured ? "featured" : ""}">
    <button class="event-photo" type="button" data-event-id="${event.id}" aria-label="${escapeHtml(event.title)} 상세 보기"><img src="${escapeHtml(event.poster_url)}" alt="${escapeHtml(event.title)} 포스터" loading="lazy" /><span>${eventStatusLabel(status)}</span></button>
    <div class="original-program-copy"><small class="original-program-date">${formatEventDate(event.starts_at)} · ${escapeHtml(event.venue_name || "장소 공개 예정")}</small><button class="home-card-title" type="button" data-event-id="${event.id}">${escapeHtml(event.title)}</button><p>${escapeHtml(event.short_description || "")}</p><div class="original-program-meta"><strong>${money(event.price_per_person)} <small>/ 1인</small></strong><span>${Number(event.application_count || 0).toLocaleString()} / ${Number(event.capacity).toLocaleString()}명</span><button type="button" class="icon-button event-favorite-button ${favorite ? "active" : ""}" data-toggle-favorite-event="${event.id}" aria-label="${escapeHtml(event.title)} ${favorite ? "관심 해제" : "관심 저장"}" title="${favorite ? "관심 해제" : "관심 저장"}" aria-pressed="${favorite}"><i data-lucide="bookmark"></i></button></div>${formUrl?`<a class="primary original-apply" href="${escapeHtml(formUrl)}" target="_blank" rel="noopener noreferrer">참가 신청<i data-lucide="arrow-up-right"></i></a>`:`<span class="original-program-state">${status === "scheduled" ? `${formatEventDate(event.application_opens_at)} 신청 시작` : eventStatusLabel(status)}</span>`}</div>
  </article>`;
}

function renderHomeEvents() {
  const container = qs("#homeEventPicks");
  if (!container) return;
  const visible = state.platformEvents.filter((event) => !["draft", "cancelled"].includes(event.status)).slice(0, 3);
  container.innerHTML = visible.length
    ? visible.map((event, index) => eventCard(event, index === 0)).join("")
    : `<div class="empty-state compact"><strong>첫 MOriginal을 준비하고 있어요.</strong><span>신청 일정이 정해지면 가장 먼저 공개할게요.</span></div>`;
  refreshIcons();
}

function renderHomeCardNews() {
  const section = qs(".home-card-news");
  const container = qs("#homeCardNews");
  if (!section || !container) return;
  const cards = state.homepageCards.filter((card) => card.placement === "card_news");
  section.hidden = !cards.length;
  container.innerHTML = cards.map((card) => `<a class="home-news-card ${card.placement === "promotion" ? "is-promotion" : "is-card-news"}" href="${escapeHtml(card.link_url || "#")}" ${card.link_url ? 'target="_blank" rel="noopener noreferrer"' : ""}><img src="${card.image_url}" alt="" /><span><small>${escapeHtml(card.placement === "promotion" ? "프로모션" : "CARD NEWS")}</small><strong>${escapeHtml(card.title)}</strong><b>${escapeHtml(card.subtitle || card.link_label || "자세히 보기")}</b></span></a>`).join("");
}

function renderEvents() {
  const container = qs("#eventDirectory");
  if (!container) return;
  const filtered = state.platformEvents.filter((event) => {
    const status = effectiveEventStatus(event);
    return !["draft", "cancelled"].includes(status) && (state.eventFilter === "all" || status === state.eventFilter);
  });
  qsa('[data-event-filter]').forEach(button=>{const active=button.dataset.eventFilter===state.eventFilter;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));});
  container.innerHTML = filtered.length ? filtered.map((event) => eventCard(event, event.is_featured)).join("") : `<div class="page-empty event-empty"><i data-lucide="calendar-days"></i><h2>${state.platformEvents.some(event=>!["draft","cancelled"].includes(event.status))?'해당 상태의 모리지널이 없어요.':'새로운 모리지널을 준비하고 있어요.'}</h2><p>${state.platformEvents.some(event=>!["draft","cancelled"].includes(event.status))?'다른 모집 상태도 살펴보세요.':'일정이 확정되면 이곳에서 안내할게요.'}</p></div>`;
  refreshIcons();
}

function renderEventDetail() {
  const event = state.selectedEvent;
  const container = qs("#eventDetailContent");
  if (!container) return;
  if (!event) { container.innerHTML = '<div class="empty-state">이벤트를 찾을 수 없습니다.</div>'; return; }
  const status = effectiveEventStatus(event);
  const formUrl = status === "open" ? safeExternalUrl(event.google_form_url) : "";
  const promoVideoUrl = safeExternalUrl(event.promo_video_url);
  const canApply = Boolean(formUrl);
  const favorite = state.favoriteEventIds.has(String(event.id));
  const timeline = Array.isArray(event.timeline) ? event.timeline : [];
  const highlights = Array.isArray(event.highlights) ? event.highlights : [];
  container.innerHTML = `<article class="event-detail-hero"><img src="${event.poster_url}" alt="${escapeHtml(event.title)} 포스터" /><div><span class="event-status ${status}">${eventStatusLabel(status)}</span><p class="eyebrow">moTF ORIGINAL</p><h1>${escapeHtml(event.title)}</h1><p>${escapeHtml(event.description || event.short_description)}</p><dl><div><dt>일정</dt><dd>${formatEventDate(event.starts_at)}</dd></div><div><dt>장소</dt><dd>${escapeHtml(event.venue_name || "공개 예정")}</dd></div><div><dt>참가비</dt><dd>${money(event.price_per_person)} / 1인</dd></div><div><dt>정원</dt><dd>${event.application_count || 0} / ${event.capacity}명</dd></div></dl><div class="event-detail-actions"><button type="button" class="secondary-btn event-favorite-button ${favorite ? "active" : ""}" data-toggle-favorite-event="${event.id}" aria-pressed="${favorite}"><i data-lucide="bookmark"></i>${favorite ? "관심 일정 저장됨" : "관심 일정 저장"}</button>${canApply ? `<a class="primary-btn event-apply-button" href="${escapeHtml(formUrl)}" target="_blank" rel="noopener noreferrer"><i data-lucide="external-link"></i>신청 중 · 구글폼 열기</a>` : `<button class="primary-btn event-apply-button" disabled>${status === "scheduled" ? `${formatEventDate(event.application_opens_at)} 오픈` : eventStatusLabel(status)}</button>`}${promoVideoUrl ? `<a class="secondary-btn event-video-button" href="${escapeHtml(promoVideoUrl)}" target="_blank" rel="noopener noreferrer"><i data-lucide="play-circle"></i>홍보 영상 보기</a>` : ""}</div></div></article>
    ${highlights.length ? `<section class="event-detail-section"><p class="eyebrow">HIGHLIGHT</p><h2>이번 MT에서 만날 것들</h2><div class="event-highlight-list">${highlights.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</div></section>` : ""}
    ${timeline.length ? `<section class="event-detail-section"><p class="eyebrow">TIMELINE</p><h2>진행 일정</h2><ol class="event-timeline">${timeline.map((item) => `<li><time>${escapeHtml(item.time || "")}</time><div><strong>${escapeHtml(item.title || "")}</strong><span>${escapeHtml(item.description || "")}</span></div></li>`).join("")}</ol></section>` : ""}`;
  refreshIcons();
}

function renderHomePicks() {
  const container = qs("#homeStayPicks");
  if (!container) return;
  if (state.catalogLoading) {
    container.innerHTML = Array.from({ length: 3 }, () => `<article class="home-stay-pick catalog-skeleton" aria-hidden="true"><span></span><div><i></i><i></i><i></i></div></article>`).join("");
    return;
  }
  if (state.catalogError) {
    container.innerHTML = `<div class="empty-state catalog-error"><i data-lucide="cloud-off"></i><strong>숙소 정보를 불러오지 못했습니다.</strong><span>잠시 후 다시 시도해주세요.</span></div>`;
    refreshIcons();
    return;
  }
  const homeStays = (window.motfRankStayExposure ? window.motfRankStayExposure(stays, "home") : stays).slice(0, 3);
  container.innerHTML = homeStays.map((stay) => {
    const estimate = estimateMtStayCost(stay);
    const highlights = (stay.highlights?.length ? stay.highlights : stay.amenities || []).slice(0, 3);
    const reviewSummary = stayReviewSummary(stay);
    return `
    <article class="home-stay-pick">
      <button class="home-stay-pick-main" type="button" data-stay-id="${stay.id}" aria-label="${escapeHtml(stay.name)} 상세 보기">
        <img src="${stay.image}" alt="${escapeHtml(stay.name)}" />
        <span class="home-stay-pick-body">
          <small>${escapeHtml(stay.region)} · 최대 ${stay.maxPeople}명</small>
          <strong>${escapeHtml(stay.name)}</strong>
          <span class="home-stay-features">${Array.from({ length: 3 }, (_, index) => highlights[index]
            ? `<b>${escapeHtml(highlights[index])}</b>`
            : '<b class="feature-placeholder" aria-hidden="true">&nbsp;</b>').join("")}</span>
          <span class="home-card-price">
            <span class="home-card-price-label">${estimate.people}명 예상 총액</span>
            <span class="home-card-price-value"><strong>${money(estimate.total).replace(/원$/, "")}</strong><span>원</span></span>
          </span>
        </span>
      </button>
      <button class="home-mt-save" type="button" data-add-mt-candidate="${stay.id}" aria-label="${escapeHtml(stay.name)} 내 MT에 담기" title="내 MT에 담기"><i data-lucide="folder-plus"></i></button>
      <button class="home-stay-review-link" type="button" data-stay-review-id="${stay.id}" aria-label="${escapeHtml(stay.name)} 리뷰 바로 보기">
        ${reviewSummary.count
          ? `<span class="home-stay-review-rating"><i data-lucide="star"></i><b>${reviewSummary.rating.toFixed(1)}</b><em>/ 5</em></span>`
          : `<span class="home-stay-review-new"><i data-lucide="star"></i>첫 리뷰를 기다려요</span>`}
        <strong>${reviewSummary.count ? `리뷰 ${reviewSummary.count}개` : "첫 리뷰를 기다리고 있어요"}</strong>
        <i data-lucide="chevron-right"></i>
      </button>
    </article>
  `}).join("");
  window.requestAnimationFrame(() => {
    const canScroll = container.scrollWidth > container.clientWidth + 2;
    qsa("[data-home-stay-scroll]").forEach((button) => { button.hidden = !canScroll; });
  });
  refreshIcons();
}

function renderHomeStories() {
  const container = qs("#homeStoryGrid");
  if (!container) return;
  const picks = state.homepageCards.filter((card) => card.is_active !== false && card.placement === "hero");
  const legacyPick = picks.find((card) => !card.home_slot);
  const stories = homeStories.map((story, index) => {
    const pick = picks.find((card) => Number(card.home_slot) === index + 1) || (index === 0 ? legacyPick : null);
    return pick ? { ...story, title:pick.title||story.title, summary:pick.subtitle||story.summary, image:pick.image_url||story.image, externalUrl:safeExternalUrl(pick.link_url) } : story;
  });
  container.innerHTML = stories.map((story) => `
    <${story.externalUrl ? "a" : "button"} class="home-story-card ${story.featured ? "featured" : ""}" ${story.externalUrl ? `href="${escapeHtml(story.externalUrl)}" target="_blank" rel="noopener noreferrer"` : `type="button" data-route="${story.route}" ${story.section ? `data-community-section="${story.section}"` : ""}`}>
      <img src="${story.image}" alt="" />
      <span class="home-story-copy">
        <small>${escapeHtml(story.category)}</small>
        <strong>${escapeHtml(story.title)}</strong>
        <span>${escapeHtml(story.summary)}</span>
      </span>
    </${story.externalUrl ? "a" : "button"}>
  `).join("");
  refreshIcons();
}

function renderHomeMarketPicks() {
  const container = qs("#homeMarketPicks");
  if (!container) return;
  const picks = homeMarketProducts();
  if (!picks.length) {
    container.innerHTML = `<div class="empty-state compact catalog-error"><strong>제휴 마트 상품을 준비하고 있어요.</strong><span>상품이 공개되면 이곳에서 바로 확인할 수 있습니다.</span></div>`;
    return;
  }
  container.innerHTML = picks.map(({ product, store }) => `
    <article class="home-stay-pick home-market-pick"><button class="home-stay-pick-main" type="button" data-product-id="${product.id}">
      <img class="${productImageClass(product)}" src="${product.image}" alt="${escapeHtml(product.name)}" />
      <span class="home-stay-pick-body home-market-pick-body">
        <small>${escapeHtml(store.name)} · ${product.variants.length > 1 ? `${product.variants.length}개 옵션` : escapeHtml(product.unit || "상품")}</small>
        <strong>${escapeHtml(product.name)}</strong>
        <span class="home-stay-features">
          <b>${escapeHtml(product.category || "기타")}</b>
          <b>${product.isBundle ? `${product.bundleProductIds?.length || 1}종 구성` : escapeHtml(product.origin || "원산지 상세 확인")}</b>
          <b>${product.isAlcohol ? "성인 인증 필요" : "장바구니 주문"}</b>
        </span>
        <span class="home-card-price home-market-card-price">${productPriceMarkup(product)}</span>
      </span>
    </button><button class="home-mt-save" type="button" data-add-mt-shopping="${product.id}" aria-label="${escapeHtml(product.name)} 내 MT에 담기" title="내 MT에 담기"><i data-lucide="folder-plus"></i></button></article>
  `).join("");
  window.requestAnimationFrame(() => {
    const canScroll = container.scrollWidth > container.clientWidth + 2;
    qsa("[data-home-market-scroll]").forEach((button) => {
      button.disabled = !canScroll;
      button.setAttribute("aria-disabled", String(!canScroll));
    });
  });
}

function scrollToCommunitySection(section = "") {
  const target = section === "boards"
    ? qs("#communityBoardSection")
    : section === "orderRecommend"
      ? qs("#communityOrderRecommend")
      : null;
  if (!target) return;
  [80, 220].forEach((delay) => {
    window.setTimeout(() => {
      target.scrollIntoView({ behavior: delay > 100 ? "auto" : "smooth", block: "start" });
    }, delay);
  });
}

function hasNaverMapKey() {
  return Boolean(NAVER_MAP_KEY_ID);
}

function loadNaverMaps() {
  if (window.naver?.maps) return Promise.resolve(window.naver.maps);
  if (!hasNaverMapKey()) {
    return Promise.reject(new Error("네이버 지도 Client ID가 아직 비어 있습니다."));
  }
  if (naverMapPromise) return naverMapPromise;

  naverMapPromise = new Promise((resolve, reject) => {
    const existingScript = document.getElementById(NAVER_MAP_SCRIPT_ID);
    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(window.naver.maps), { once: true });
      existingScript.addEventListener("error", () => reject(new Error("네이버 지도 스크립트를 불러오지 못했습니다.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.id = NAVER_MAP_SCRIPT_ID;
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(NAVER_MAP_KEY_ID)}`;
    script.async = true;
    script.onload = () => {
      if (window.naver?.maps) {
        resolve(window.naver.maps);
      } else {
        reject(new Error("네이버 지도 SDK가 준비되지 않았습니다."));
      }
    };
    script.onerror = () => reject(new Error("네이버 지도 스크립트를 불러오지 못했습니다."));
    document.head.appendChild(script);
  });

  return naverMapPromise;
}

function mapPanel(kind) {
  return qs(`[data-map-kind="${kind}"]`);
}

function setMapStatus(kind, message) {
  const status = mapPanel(kind)?.querySelector("[data-map-status]");
  if (status) {
    status.textContent = message;
    status.hidden = !message;
  }
}

function mapItems(kind, matches) {
  return matches.map((item) => ({
    id: item.id,
    name: item.name,
    region: item.region,
    line: kind === "stays" ? `최대 ${item.maxPeople}명` : item.type,
    amount: kind === "stays" ? `예상 총액 ${money(estimateMtStayCost(item).total)}` : `상품 ${item.products.length}개`,
    markerLabel: kind === "stays" ? money(estimateMtStayCost(item).total) : item.name,
    markerSubLabel: kind === "stays" ? item.name : item.type,
    location: item.location,
  }));
}

function fallbackMarker(item, kind, index) {
  const markerClass = ["marker-a", "marker-b", "marker-c", "marker-d"][index % 4];
  const dataAttr = kind === "stays" ? `data-stay-id="${item.id}"` : `data-store-id="${item.id}"`;
  return `<button class="map-marker ${markerClass}" ${dataAttr}>${escapeHtml(item.markerLabel)}<br /><span>${escapeHtml(item.markerSubLabel)}</span></button>`;
}

function renderFallbackMap(kind, matches, statusMessage) {
  const panel = mapPanel(kind);
  if (!panel) return;
  const fallback = panel.querySelector("[data-map-fallback]");
  const items = mapItems(kind, matches);

  panel.classList.remove("map-ready");
  fallback.innerHTML = `
    <div class="map-grid"></div>
    ${
      items.length
        ? items.map((item, index) => fallbackMarker(item, kind, index)).join("")
        : `<div class="map-empty">조건에 맞는 ${kind === "stays" ? "숙소" : "장보기 제휴처"}가 없습니다.</div>`
    }
  `;
  setMapStatus(kind, statusMessage);
}

function clearNaverMarkers(kind) {
  mapState[kind].markers.forEach((marker) => marker.setMap(null));
  mapState[kind].markers = [];
  mapState[kind].infoWindow?.close();
}

function openListingFromMap(kind, itemId) {
  if (kind === "stays") {
    openStayDetail(itemId);
    return;
  }

  state.selectedStore = stores.find((store) => store.id === itemId) || stores[0];
  state.activeCategory = "전체";
  navigate("storeDetail");
}

function markerContent(item, kind) {
  return `
    <div class="naver-map-marker ${kind === "market" ? "market" : ""}">
      ${escapeHtml(item.markerLabel)}
      <span>${escapeHtml(item.markerSubLabel)}</span>
    </div>
  `;
}

function infoContent(item, kind) {
  const action = kind === "stays" ? "숙소 상세로 이동" : "장보기 상품 보기";
  return `
    <div class="naver-map-info">
      <strong>${item.name}</strong>
      <div>${item.line} · ${item.amount}</div>
      <div>${action}</div>
    </div>
  `;
}

function drawNaverMap(kind, matches, maps) {
  const panel = mapPanel(kind);
  const canvas = panel?.querySelector(".naver-map-canvas");
  if (!panel || !canvas || !canvas.offsetWidth || !canvas.offsetHeight) return;

  const items = mapItems(kind, matches).filter((item) => item.location);
  const fallbackCenter = kind === "stays" ? { lat: 37.7465, lng: 127.5065 } : { lat: 37.7108, lng: 127.5452 };
  const firstLocation = items[0]?.location || fallbackCenter;
  const center = new maps.LatLng(firstLocation.lat, firstLocation.lng);

  if (!mapState[kind].map) {
    mapState[kind].map = new maps.Map(canvas, {
      center,
      zoom: items.length <= 1 ? 11 : 10,
      mapDataControl: false,
      scaleControl: false,
    });
    mapState[kind].infoWindow = new maps.InfoWindow({ borderWidth: 0, disableAnchor: true });
  }

  const map = mapState[kind].map;
  map.stop();
  map.autoResize();
  clearNaverMarkers(kind);
  panel.classList.add("map-ready");
  setMapStatus(kind, "");

  if (!items.length) {
    map.setCenter(center);
    map.setZoom(10);
    return;
  }

  const bounds = new maps.LatLngBounds();
  items.forEach((item) => {
    const position = new maps.LatLng(item.location.lat, item.location.lng);
    bounds.extend(position);
    const marker = new maps.Marker({
      position,
      map,
      title: item.name,
      icon: {
        content: markerContent(item, kind),
        size: new maps.Size(122, 58),
        anchor: new maps.Point(61, 58),
      },
    });

    maps.Event.addListener(marker, "click", () => {
      mapState[kind].infoWindow.setContent(infoContent(item, kind));
      mapState[kind].infoWindow.open(map, marker);
      window.setTimeout(() => openListingFromMap(kind, item.id), 450);
    });
    mapState[kind].markers.push(marker);
  });

  if (items.length === 1) {
    map.setCenter(center);
    map.setZoom(12);
  } else {
    map.fitBounds(bounds);
  }

  window.setTimeout(() => {
    if (canvas.offsetWidth && canvas.offsetHeight && currentRoute() === kind) map.autoResize();
  }, 0);
}

async function renderListingMap(kind, matches) {
  mapState[kind].version += 1;
  const version = mapState[kind].version;
  const waitingMessage = hasNaverMapKey() ? "네이버 지도 불러오는 중" : "지도 연결을 확인하고 있습니다";
  renderFallbackMap(kind, matches, waitingMessage);

  if (!hasNaverMapKey()) return;

  try {
    const maps = await loadNaverMaps();
    if (mapState[kind].version !== version || currentRoute() !== kind) return;
    drawNaverMap(kind, matches, maps);
  } catch (error) {
    if (mapState[kind].version !== version) return;
    renderFallbackMap(kind, matches, "지도를 불러오지 못해 위치만 표시합니다");
  }
}

function getStayDetailFilters() {
  return {
    tags: qsa("[data-stay-filter]:checked").map((input) => input.value),
    minRooms: Number(qs("#stayMinRooms")?.value || 0),
  };
}

function stayMatchesDetailFilters(stay, filters) {
  const tags = stay.detailTags || [];
  const tagsOk = filters.tags.every((tag) => {
    const amenity = STANDARD_AMENITIES.find(([key]) => key === tag);
    return amenity ? stayAmenity(stay, ...amenity).available : tags.includes(tag);
  });
  const roomsOk = Number(stay.roomCount || 0) >= filters.minRooms;
  return tagsOk && roomsOk;
}

function stayBudgetLimit() {
  const range = qs("#stayPrice");
  return state.stayBudgetOverride ?? (Number(range.value) === Number(range.max) ? null : Number(range.value));
}

function syncStayBudgetControls(force = false) {
  const range = qs("#stayPrice"), field = qs("#stayBudgetAmount");
  if (!range || !field) return;
  const limit = stayBudgetLimit();
  const displayed = limit ?? Number(range.max);
  if (force || document.activeElement !== field) field.value = displayed.toLocaleString("ko-KR");
  qs("#stayPriceLabel").textContent = limit === null ? "원 이상" : "원 이하";
  range.setAttribute("aria-valuetext", limit === null ? "예산 제한 없음" : `${money(limit)} 이하`);
  const fill = (Number(range.value) - Number(range.min)) / (Number(range.max) - Number(range.min));
  range.style.setProperty("--mp-fill", `${fill * 100}%`);
}

function getStayMatches() {
  normalizeStaySearchDates();
  ensureStayAvailability();
  const region = qs("#stayRegion").value;
  const people = Number(qs("#stayPeople").value || 0);
  const maxPrice = stayBudgetLimit();
  const detailFilters = getStayDetailFilters();
  return stays.filter((stay) => {
    const regionOk = region === "전체" || (Array.isArray(stay.regions) ? stay.regions.includes(region) : stay.region === region || region === '대성리' && String(stay.distance || '').includes('대성리'));
    const priceOk = maxPrice === null || stayDisplayPrice(stay) <= maxPrice;
    return regionOk && stay.maxPeople >= people && priceOk && stayMatchesDetailFilters(stay, detailFilters) && stayHasAvailableRoom(stay);
  });
}

function renderStays() {
  normalizeStaySearchDates();
  ensureStayAvailability();
  syncStayBudgetControls();
  const detailFilters = getStayDetailFilters();
  const activeDetailFilterCount = detailFilters.tags.length + (detailFilters.minRooms > 0 ? 1 : 0);
  const detailFilterButton = qs("[data-toggle-stay-filters]");
  if (detailFilterButton) {
    detailFilterButton.classList.toggle("active", activeDetailFilterCount > 0);
    detailFilterButton.innerHTML = `<i data-lucide="sliders-horizontal"></i>세부필터${activeDetailFilterCount ? ` ${activeDetailFilterCount}` : ""}`;
  }
  if (state.catalogLoading) {
    qs("#stayCount").textContent = "";
    qs("#stayList").innerHTML = Array.from({ length: state.staysPerPage || 5 }, () => `<article class="listing-card stay-listing-card catalog-skeleton" aria-hidden="true"><span></span><div><i></i><i></i><i></i></div></article>`).join("");
    qs("#stayPagination").innerHTML = "";
    renderListingMap("stays", []);
    syncStaySearchPanel();
    return;
  }
  const matches = getStayMatches();
  const pageSize = Math.max(1, Number(state.staysPerPage || 4));
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  state.stayPage = Math.min(Math.max(1, Number(state.stayPage || 1)), pageCount);
  const pageStart = (state.stayPage - 1) * pageSize;
  const visibleMatches = matches.slice(pageStart, pageStart + pageSize);
  qs("#stayCount").textContent = `${matches.length}개 숙소`;
  qs("#stayList").innerHTML = state.catalogError
    ? `<div class="empty-state catalog-error"><i data-lucide="cloud-off"></i><strong>숙소 정보를 불러오지 못했습니다.</strong><span>잠시 후 다시 시도해주세요.</span></div>`
    : matches.length
    ? visibleMatches.map(stayCard).join("")
    : `<div class="empty-state">조건에 맞는 숙소가 없습니다. 인원이나 예산을 넓혀보세요.</div>`;
  renderStayPagination(matches.length, pageCount);
  renderListingMap("stays", matches);
  syncStaySearchPanel();
  refreshIcons();
}

function stayCard(stay) {
  const availableCount = availableRoomsForStay(stay).length;
  const estimate = estimateMtStayCost(stay);
  const reviewSummary = stayReviewSummary(stay);
  const selected = state.mtCandidateRecords.some((candidate) => String(candidate.businessId || candidate.business_id) === String(stay.id));
  return `
    <article class="catalog-stay retained-stay-card" data-stay-card-id="${stay.id}">
      <button class="catalog-stay-photo" data-stay-id="${stay.id}" aria-label="${escapeHtml(stay.name)} 상세 보기"><img src="${escapeHtml(stay.image)}" alt="${escapeHtml(stay.name)} 사진" loading="lazy"></button>
      <div class="retained-stay-copy">
        <div class="catalog-tags"><span>${escapeHtml(stay.region)}</span><span>최대 ${stay.maxPeople}명</span><span>${availableCount}/${stay.rooms.length} 객실 가능</span></div>
        <button class="catalog-stay-name" data-stay-id="${stay.id}">${catalogLabel(stay.name)}</button>
        ${stay.address ? `<p class="stay-card-address">${catalogLabel(stay.address)}</p>` : ""}
        <button class="stay-review-chip" type="button" data-stay-review-id="${stay.id}" aria-label="${escapeHtml(stay.name)} 리뷰 보기"><i data-lucide="star"></i>${reviewRatingLabel(reviewSummary)}</button>
      </div>
      <div class="catalog-stay-bottom retained-stay-price"><strong>${money(estimate.total)}<span>${estimate.people}명 예상 총액</span></strong><div><button class="secondary candidate-button ${selected?'active':''}" data-add-mt-candidate="${stay.id}"><i data-lucide="${selected?'check':'folder-plus'}"></i>${selected?'담김':'내 MT에 담기'}</button><button class="text-button" data-stay-id="${stay.id}">바로 예약 <i data-lucide="chevron-right"></i></button><button class="icon-button" data-open-chat="${escapeHtml(stay.name)}" aria-label="숙소 문의"><i data-lucide="message-circle"></i></button></div></div>
    </article>
  `;
}

function uniqueImages(images) {
  return [...new Set(images.filter(Boolean))];
}

function stayGalleryImages(stay) {
  return uniqueImages([
    stay.image,
    ...stay.images,
  ]);
}

function roomGalleryImages(_stay, room) {
  return uniqueImages([
    room?.image,
    ...safeArray(room?.images),
  ]);
}

function dashList(items) {
  return `<ul class="dash-list">${items.map((item) => `<li>${item}</li>`).join("")}</ul>`;
}

function safeArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim()) return value.split(/[,\n]/).map((item) => item.trim()).filter(Boolean);
  return [];
}

function renderStayPagination(total, pageCount) {
  const container = qs("#stayPagination");
  if (!container) return;
  if (!total || pageCount <= 1) {
    container.innerHTML = "";
    container.hidden = true;
    return;
  }
  container.hidden = false;
  const pages = [];
  for (let page = 1; page <= pageCount; page += 1) {
    const nearCurrent = Math.abs(page - state.stayPage) <= 1;
    if (page === 1 || page === pageCount || nearCurrent) pages.push(page);
  }
  const pageTokens = pages.flatMap((page, index) => {
    const previous = pages[index - 1];
    return index > 0 && page - previous > 1 ? ["ellipsis", page] : [page];
  });
  container.innerHTML = `
    <button type="button" data-stay-page="${state.stayPage - 1}" aria-label="이전 페이지" ${state.stayPage <= 1 ? "disabled" : ""}><i data-lucide="chevron-left"></i></button>
    ${pageTokens.map((page) => page === "ellipsis"
      ? '<span class="stay-pagination-ellipsis" aria-hidden="true">...</span>'
      : `<button type="button" data-stay-page="${page}" class="${page === state.stayPage ? "active" : ""}" aria-label="${page}페이지" ${page === state.stayPage ? 'aria-current="page"' : ""}>${page}</button>`).join("")}
    <button type="button" data-stay-page="${state.stayPage + 1}" aria-label="다음 페이지" ${state.stayPage >= pageCount ? "disabled" : ""}><i data-lucide="chevron-right"></i></button>`;
}

const STANDARD_AMENITIES = [
  ["barbecue", "야외바베큐"], ["pool", "수영장"], ["karaoke", "노래방/마이크"],
  ["screen", "TV/화면"], ["field", "야외운동장"], ["parking", "주차"],
  ["pickup", "픽업"], ["wifi", "와이파이"], ["kitchen", "취사시설"],
];

function amenityDescription(detail, available) {
  if (!detail) return available ? "이용 가능" : "제공되지 않음";
  const p = detail.params || {};
  const includedRooms = Array.isArray(p.included_rooms) ? p.included_rooms.join(", ") : p.included_rooms;
  const equipment = {
    soccer: "축구 골대", basketball: "농구 골대", footvolley: "족구장",
    soccer_ball: "축구공", basketball_ball: "농구공", footvolley_ball: "족구공",
  };
  const parts = {
    barbecue: [p.capacity && `최대 ${p.capacity}명`, p.setup, p.price && `${money(p.price)}`],
    karaoke: [p.available_until && `${p.available_until}까지`, p.mic_count && `마이크 ${p.mic_count}개`, includedRooms],
    field: [(p.equipment || []).map((key) => equipment[key] || key).join(", ")],
    pool: [p.open_start && p.open_end && `${p.open_start}~${p.open_end}`, p.capacity && `최대 ${p.capacity}명`, p.price && money(p.price)],
    screen: [includedRooms, p.ports, p.price && money(p.price)],
    wifi: [p.note],
    parking: [p.spaces != null && `승용차 ${p.spaces}대`, p.bus_allowed && "대형버스 진입 가능"],
    pickup: [p.place, p.hours, p.price && money(p.price)],
  }[detail.key] || [];
  if (detail.detail) parts.push(detail.detail);
  return parts.filter(Boolean).join(" · ") || (available ? "이용 가능" : "제공되지 않음");
}

function stayAmenity(stay, key, label, room = null) {
  const details = [...(room?.amenityDetails || []), ...(stay.amenityDetails || [])];
  const detail = details.find(item => item?.key === key || item?.label === label);
  const available = detail ? detail.available !== false && detail.available !== "false"
    : (stay.detailTags || []).some(tag => ({ outdoor: "barbecue", mic: "karaoke" }[tag] || tag) === key);
  return { detail, available };
}

function amenityChecklist(stay, room = null) {
  const rows = STANDARD_AMENITIES.map(([key, label]) => {
    const { detail, available } = stayAmenity(stay, key, label, room);
    const description = amenityDescription(detail, available);
    return { available, label, description: /화장실|욕실/.test(description) ? "이용 가능" : description };
  });
  rows.sort((a, b) => Number(b.available) - Number(a.available));
  return `<ul class="amenity-checklist">${rows.map((item) => `<li class="${item.available ? "available" : "unavailable"}"><i data-lucide="${item.available ? "check" : "x"}"></i><span><strong>${escapeHtml(item.label)}</strong><small>${escapeHtml(item.description)}</small></span></li>`).join("")}</ul>`;
}

function stayFacilitySection(stay, desktop) {
  return `<section class="stay-facility-showcase ${desktop ? "stay-desktop-only" : "stay-mobile-only"}">
    <div class="section-toolbar"><div><p class="eyebrow">FACILITIES</p><h2>단체 이용 시설</h2><span>${desktop ? "시설 이용 조건이나 요금 등 자세한 사항은 숙소에 문의해주세요." : "강당·바베큐장 등은 일별 수용 인원이 달라 예약 전 확인이 필요합니다."}</span></div><button class="secondary-btn" data-open-chat="${stay.name}"><i data-lucide="message-circle"></i>이용 가능 여부 문의</button></div>
    ${amenityChecklist(stay)}
    <p class="facility-onsite-note"><i data-lucide="info"></i>모티프에서는 객실 기본금만 결제합니다. 추가 인원·부대시설 요금은 현장에서 확인 후 숙소 현장에서 직접 결제합니다.</p>
  </section>`;
}

function hideBathroomMentions(description) {
  return String(description || "").split(/(?<=[.!?])\s+|\n/).filter(line => !/화장실|욕실/.test(line)).join("\n").trim();
}

function stayRefundDetails(stay) {
  const rules = window.MotfStayRefundPolicy.describe(stay?.refundPolicy);
  if (!rules.length) return '<p>이 숙소에 적용되는 취소·환불 규정은 예약 전에 숙소에 확인해주세요.</p>';
  return `${dashList(rules)}<p class="stay-policy-note">해당 숙소의 취소·환불 규정입니다. 숙소 귀책·불가항력 등에는 관계 법령과 적용 기준이 우선합니다.</p>`;
}

function roomCapacityMax(room) {
  if (Number(room?.maxPeople) > 0) return Number(room.maxPeople);
  const match = String(room?.capacity || "").match(/(\d+)\D*$/);
  return match ? Number(match[1]) : 0;
}

function roomDetailFacts(stay, room) {
  const features = safeArray(room?.features).filter(item => !/화장실|욕실/.test(item));
  return [
    ["정원", room?.capacity || "확인 필요"],
    ["객실 금액", roomPriceLabel(stay, room)],
    ["숙소 위치", `${stay?.region || "지역 확인 필요"} · ${stay?.distance || "거리 확인 필요"}`],
    ["공간 구성", features.length ? features.join(" · ") : "객실 구성은 예약 전 사장님에게 확인해주세요."],
  ];
}

function renderStayGallery(images, alt, expanded = false) {
  if (!images.length) return '<div class="empty-state">등록된 사진을 준비하고 있어요.</div>';
  const visibleCount = 5;
  const visible = images.slice(0, visibleCount);
  return `
    <div class="stay-photo-layout ${expanded ? "expanded" : "room-gallery-layout"}">
      <button class="stay-main-photo" type="button" data-open-gallery="0"><img src="${visible[0]}" alt="${alt} 대표 사진" /></button>
      <div class="stay-side-photos">
        ${visible.slice(1).map((src, index) => `<button type="button" data-open-gallery="${index + 1}"><img src="${src}" alt="${alt} 추가 사진 ${index + 1}" />${index === visible.length - 2 && images.length > visibleCount ? `<b>사진 전체보기 +${images.length - visibleCount}</b>` : ""}</button>`).join("")}
      </div>
    </div>
  `;
}

(function injectRoomGroupStyles() {
  if (document.getElementById("motfRoomGroupStyles")) return;
  const style = document.createElement("style");
  style.id = "motfRoomGroupStyles";
  style.textContent = `
    .room-site-picker { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 4px; }
    .room-site-chip { display: inline-flex; flex-direction: column; gap: 2px; min-width: 96px; padding: 9px 12px; border: 1px solid var(--line, #dcdcd2); border-radius: 10px; background: var(--white, #fff); color: var(--ink, #222); text-decoration: none; line-height: 1.3; }
    .room-site-chip strong { font-size: 14px; }
    .room-site-chip small { font-size: 12px; color: var(--muted, #6b6b63); }
    .room-site-chip:hover { border-color: var(--olive, #5b6b3a); }
    .room-site-chip.active { border-color: var(--olive, #5b6b3a); box-shadow: inset 0 0 0 1px var(--olive, #5b6b3a); background: var(--paper, #f7f6f0); }
    .room-site-chip.sold-out { opacity: .45; pointer-events: none; }
    .room-group-stock, .room-group-note { margin: 6px 0 0; font-size: 13px; color: var(--muted, #6b6b63); }
    .room-group-stock strong, .room-group-note strong { color: var(--olive, #5b6b3a); font-size: 15px; }
    @media (max-width: 699px) {
      .room-site-picker { flex-wrap: nowrap; overflow-x: auto; margin-inline: -2px; padding: 2px 2px 6px; scrollbar-width: none; }
      .room-site-chip { flex: 0 0 auto; min-width: 88px; }
    }`;
  document.head.append(style);
})();

function roomGroupInfo(room) {
  const group = room?.detailSections?.roomGroup;
  const name = String(group?.name || "").trim();
  return name ? { name, mode: group.mode === "pool" ? "pool" : "pick" } : null;
}

function stayRoomEntries(stay) {
  const entries = [];
  const groups = new Map();
  safeArray(stay?.rooms).forEach((room, index) => {
    const info = roomGroupInfo(room);
    if (!info) { entries.push({ type: "room", room, index }); return; }
    let group = groups.get(info.name);
    if (!group) {
      group = { type: "group", name: info.name, mode: info.mode, members: [] };
      groups.set(info.name, group);
      entries.push(group);
    }
    group.members.push({ room, index });
  });
  return entries;
}

function roomGroupMembers(stay, room) {
  const info = roomGroupInfo(room);
  if (!info) return [];
  return safeArray(stay?.rooms).filter((item) => roomGroupInfo(item)?.name === info.name);
}

function firstAvailableGroupRoom(stay, rooms) {
  return rooms.find((room) => !isRoomUnavailable(room, stay)) || rooms[0];
}

function ensurePoolRoomSelection() {
  const stay = state.selectedStay;
  const room = state.selectedRoom;
  if (!stay || !room || roomGroupInfo(room)?.mode !== "pool" || !isRoomUnavailable(room, stay)) return;
  const next = roomGroupMembers(stay, room).find((item) => !isRoomUnavailable(item, stay));
  if (!next) return;
  state.selectedRoom = next;
  const route = currentRoute();
  if (route === "roomDetail" || route === "booking") {
    window.history.replaceState(window.history.state, "", routeUrl(route, new URLSearchParams({ stay: stay.id, room: next.id })));
  }
}

function stayRoomListHtml(stay) {
  return stayRoomEntries(stay).map((entry, position) => entry.type === "group"
    ? roomGroupCard(entry, position, stay)
    : roomOptionCard(entry.room, entry.index, stay, position)).join("");
}

function roomGroupCard(group, position, stay) {
  const rooms = group.members.map((member) => member.room);
  const available = rooms.filter((room) => !isRoomUnavailable(room, stay));
  const lead = firstAvailableGroupRoom(stay, rooms);
  const leadIndex = stay.rooms.indexOf(lead);
  const soldOut = !available.length;
  const features = safeArray(lead?.features).filter(item => !/화장실|욕실/.test(item));
  const href = escapeHtml(routeUrl("roomDetail", new URLSearchParams({ stay: stay.id, room: lead.id })));
  const priceText = roomPriceLabel(stay, lead);
  return `
    <article class="room-option-card room-group-card ${soldOut ? "sold-out" : ""}" data-room-id="${escapeHtml(lead.id)}" data-room-group-mode="${group.mode}">
      <a class="room-option-photo" href="${href}" data-room-index="${leadIndex}"><img src="${escapeHtml(lead.image)}" alt="${catalogLabel(group.name)} 상세 정보"></a>
      <div class="room-option-body">
        <div>
          <p class="eyebrow">객실 유형 ${position + 1}</p>
          <h3><a class="room-option-title" href="${href}" data-room-index="${leadIndex}">${catalogLabel(group.name)}</a></h3>
          <p class="muted">${escapeHtml(lead.capacity || "")} · ${priceText}</p>
        </div>
        <div class="detail-meta">${features.map((feature) => `<span class="pill">${feature}</span>`).join("")}</div>
        <div class="room-option-actions"><button class="text-button" data-add-mt-candidate="${stay.id}" data-preferred-room="${lead.id}" ${soldOut ? "disabled" : ""}><i data-lucide="folder-plus"></i>내 MT 담기</button></div>
      </div>
    </article>
  `;
}

function roomOptionCard(room, index, stay, position = index) {
  const unavailable = isRoomUnavailable(room, stay);
  const features = safeArray(room?.features).filter(item => !/화장실|욕실/.test(item));
  const href = escapeHtml(routeUrl("roomDetail", new URLSearchParams({ stay: stay.id, room: room.id })));
  return `
    <article class="room-option-card ${unavailable ? "sold-out" : ""}" data-room-id="${escapeHtml(room.id)}">
      <a class="room-option-photo" href="${href}" data-room-index="${index}"><img src="${escapeHtml(room.image)}" alt="${catalogLabel(room.name)} 상세 정보"></a>
      <div class="room-option-body">
        <div>
          <p class="eyebrow">객실 유형 ${position + 1}</p>
          <h3><a class="room-option-title" href="${href}" data-room-index="${index}">${catalogLabel(room.name)}</a></h3>
          <p class="muted">${room.capacity} · ${roomPriceLabel(stay, room)}</p>
        </div>
        <div class="mini-detail-grid">
          ${roomDetailFacts(stay, room)
            .map(
              ([label, value]) => `
                <div class="mini-detail-block">
                  <strong>${label}</strong>
                  <span>- ${value}</span>
                </div>
              `
            )
            .join("")}
        </div>
        <div class="detail-meta">${features.map((feature) => `<span class="pill">${feature}</span>`).join("")}</div>
        <div class="room-option-actions"><button class="text-button" data-add-mt-candidate="${stay.id}" data-preferred-room="${room.id}" ${unavailable ? "disabled" : ""}><i data-lucide="folder-plus"></i>내 MT 담기</button></div>
      </div>
    </article>
  `;
}

function matchingStayReviews(stay) {
  return state.reviews.filter((review) => review.type === "stay" && String(review.businessId || "") === String(stay?.id || ""));
}

function stayReviewSummary(stay) {
  const stored = state.reviewSummaries[String(stay?.id || "")];
  if (stored && Number(stored.count) > 0) {
    return { rating: Number(stored.rating) || 0, count: Number(stored.count) || 0 };
  }
  const reviews = matchingStayReviews(stay);
  if (!reviews.length) return { rating: 0, count: 0 };
  const average = reviews.reduce((sum, review) => sum + Number(review.score || 0), 0) / reviews.length / 2;
  return { rating: Math.round(average * 10) / 10, count: reviews.length };
}

function reviewRatingLabel(summary = {}) {
  return `${Number(summary.rating || 0).toFixed(1)}/5.0 (${Number(summary.count || 0).toLocaleString("ko-KR")})`;
}

function businessReviewSummary(business) {
  const stored = state.reviewSummaries[String(business?.id || "")];
  if (stored) return stored;
  const rows = state.reviews.filter(row => String(row.businessId) === String(business?.id));
  return { count: rows.length, rating: rows.length ? rows.reduce((sum,row) => sum + Number(row.score || 0)/2,0)/rows.length : 0 };
}

function formatReviewDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}

function stayReviewPreviewCard(review) {
  const score5 = Math.max(0, Math.min(5, Number(review.score || 0) / 2));
  return `
    <article class="stay-review-card">
      <div class="stay-review-card-head">
        <span class="review-score">${renderStarPreview(review.score)}<b>${score5.toFixed(1)}</b></span>
        <time datetime="${escapeHtml(review.createdAt || "")}">${escapeHtml(formatReviewDate(review.createdAt))}</time>
      </div>
      <p>${escapeHtml(review.text || "작성된 내용이 없습니다.")}</p>
      ${Array.isArray(review.tags) && review.tags.length ? `<div class="stay-review-tags">${review.tags.slice(0, 4).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div>` : ""}
      <strong>${escapeHtml(review.author || "moTF 이용자")}</strong>
    </article>`;
}

function renderStayDetail() {
  ensureStayAvailability();
  const stay = state.selectedStay;
  if (!stay) {
    qs("#stayDetailContent").innerHTML = `
      <div class="empty-state">
        <h2>숙소 정보를 불러오지 못했습니다</h2>
        <p>목록에서 숙소를 다시 선택해주세요.</p>
        <button class="secondary-btn" type="button" data-route="stays">숙소 목록으로</button>
      </div>
    `;
    refreshIcons();
    return;
  }
  const gallery = stayGalleryImages(stay);
  state.gallery = { images: gallery, index: 0, alt: stay.name };
  const insight = stayReviewInsight(stay);
  const stayReviews = matchingStayReviews(stay);
  const reviewSummary = stayReviewSummary(stay);
  const fullIntro = hideBathroomMentions(stay.fullIntro || stay.intro);
  const policy = stay.rooms?.[0]?.detailSections?.stayPolicy;
  qs("#stayDetailContent").innerHTML = `
    <section class="stay-detail-top">
      <div>
        <p class="eyebrow">${stay.region} · ${stay.distance}</p>
        <h1 class="stay-detail-title">${stay.name}</h1>
        <p class="stay-detail-intro stay-mobile-only">${hideBathroomMentions(stay.intro)}</p>
        ${fullIntro ? `<details class="stay-description-more ${stay.fullIntro && stay.fullIntro !== stay.intro ? "" : "stay-desktop-only"}"><summary>숙소 소개 더보기</summary><p>${fullIntro}</p></details>` : ""}
        <div class="detail-meta">
          <span class="pill success">최대 ${stay.maxPeople}명</span>
          <span class="pill">방 ${stay.roomCount}개</span>
          <button class="stay-detail-review-summary" type="button" data-scroll-stay-reviews><i data-lucide="star"></i>${reviewRatingLabel(reviewSummary)}</button>
        </div>
        ${stay.phone ? `<a class="business-phone" href="tel:${String(stay.phone).replace(/[^0-9+]/g,"")}"><i data-lucide="phone"></i>전화 문의 ${escapeHtml(stay.phone)}</a>` : ""}
      </div>
      <div class="button-row">
        <button class="secondary-btn" data-open-chat="${stay.name}"><i data-lucide="messages-square"></i>사장님과 채팅</button>
        <button class="primary-btn" data-add-mt-candidate="${stay.id}"><i data-lucide="folder-plus"></i>내 MT에 담기</button>
        <button class="icon-button stay-share" type="button" data-share-stay="${stay.id}" title="숙소 공유" aria-label="숙소 공유"><i data-lucide="share-2"></i></button>
      </div>
    </section>

    <section class="stay-gallery-section">
      ${renderStayGallery(gallery, stay.name, true)}
    </section>

    ${stayFacilitySection(stay, false)}

    <section>
      ${renderStaySearchPanel("이 숙소 예약 조건")}
    </section>

    <section class="public-availability-section">
      <div class="section-toolbar"><div><p class="eyebrow">예약 현황</p><h2>객실 예약 달력</h2><span>숙박일 3개월 전 1일 00:00(한국시간) 오픈 · 연박은 숙박일이 모두 열리면 예약할 수 있어요.</span></div><button class="secondary-btn" type="button" data-toggle-public-calendar><i data-lucide="calendar-days"></i>예약 달력 보기</button></div>
      <div id="publicStayCalendarWrap" hidden>
        <div id="publicStayCalendar" class="public-stay-calendar"><div class="empty-state">예약 현황을 확인하는 중입니다.</div></div>
        <div id="publicCalendarDayDetail" class="public-calendar-day-detail">확인할 날짜를 선택해주세요.</div>
      </div>
    </section>

    <section>
      <div class="section-toolbar">
        <h2>객실 유형 및 타입</h2>
        <span>객실을 누르면 상세 정보로 이동합니다</span>
      </div>
      <div class="room-list-vertical">
        ${stayRoomListHtml(stay)}
      </div>
    </section>

    ${stayFacilitySection(stay, true)}
    <section id="stayReviewsSection" class="stay-reviews-section" aria-labelledby="stayReviewsTitle">
      <header class="stay-reviews-heading">
        <h2 id="stayReviewsTitle">이용 후기</h2>
        <div class="stay-reviews-score-block">
          <i data-lucide="star"></i>
          <strong>${reviewRatingLabel(reviewSummary)}</strong>
        </div>
      </header>
      ${insight ? `<div class="stay-review-insight"><i data-lucide="users-round"></i><div><strong>후기에서 꼽은 쾌적 인원 ${insight.min}~${insight.max}명</strong><span>후기 ${insight.count}개 기준</span></div></div>` : ""}
      ${stayReviews.length
        ? `<div class="stay-review-preview-grid">${stayReviews.slice(0, 6).map(stayReviewPreviewCard).join("")}</div>${stayReviews.length > 6 ? `<button class="secondary-btn stay-review-more" type="button" data-route="review"><i data-lucide="list"></i>리뷰 전체 보기</button>` : ""}`
        : '<div class="stay-review-empty"><i data-lucide="message-square-text"></i><span>아직 등록된 리뷰가 없습니다.</span></div>'}
    </section>

    <div class="detail-sections detail-sections-bottom">
      <section class="info-panel stay-mobile-only">
        <h2>편의시설</h2>
        <p>상단 단체 이용 시설에서 제공 여부와 세부 조건을 확인해주세요.</p>
      </section>
      <section class="info-panel stay-policy-panel">
        <h2>추가요금</h2>
        ${dashList(safeArray(stay.fees).filter(fee => !/화장실|욕실/.test(fee)))}
        <p class="stay-policy-note">추가요금은 사이트 결제금액에 포함되지 않으며, 숙소에서 직접 결제합니다.</p>
      </section>
      <section class="info-panel stay-policy-panel">
        <h2>환불 및 규칙</h2>
        ${policy ? `<p>${escapeHtml(policy.kind || "숙소")} · 입실 ${escapeHtml(policy.checkin)} / 퇴실 ${escapeHtml(policy.checkout)}</p>
          ${policy.notice ? `<p style="white-space:pre-line">${escapeHtml(policy.notice)}</p>` : ""}` : ""}
        ${stayRefundDetails(stay)}
      </section>
    </div>
  `;
  loadPublicStayCalendar(stay);
  refreshIcons();
}

function stayReviewInsight(stay) {
  const matching = state.reviews.filter((review) => String(review.businessId || "") === String(stay.id) && review.comfortablePeopleMin && review.comfortablePeopleMax);
  if (!matching.length) return null;
  const average = (key) => Math.round(matching.reduce((sum, review) => sum + Number(review[key] || 0), 0) / matching.length);
  return { min: average("comfortablePeopleMin"), max: average("comfortablePeopleMax"), count: matching.length };
}

function renderPublicStayCalendar(stay) {
  const container = qs("#publicStayCalendar");
  if (!container || state.selectedStay?.id !== stay.id) return;
  const blocks = state.publicStayCalendar.blocks || [];
  const today = new Date(`${window.MotfStayBookingWindow.limits().today}T00:00:00`);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  container.innerHTML = Array.from({ length: 4 }, (_, monthOffset) => {
    const first = new Date(monthStart.getFullYear(), monthStart.getMonth() + monthOffset, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    const blanks = Array.from({ length: first.getDay() }, () => '<span class="calendar-empty" aria-hidden="true"></span>').join("");
    const days = Array.from({ length: last.getDate() }, (_, dayIndex) => {
      const date = new Date(first.getFullYear(), first.getMonth(), dayIndex + 1);
      const key = localDateKey(date);
      const blockedIds = new Set(blocks.filter((block) => key >= block.start_date && key < block.end_date).map((block) => String(block.offering_id)));
      const soldOut = stay.rooms.length > 0 && blockedIds.size >= stay.rooms.length;
      const past = date < today;
      return `<button type="button" class="calendar-date ${blockedIds.size ? "booked" : "available"} ${soldOut ? "sold-out" : ""}" data-inspect-calendar-date="${key}" ${past ? "disabled" : ""}><span>${date.getDate()}</span>${blockedIds.size ? `<small>${blockedIds.size}실 예약</small>` : ""}</button>`;
    }).join("");
    return `<section class="availability-month"><h3>${first.getFullYear()}년 ${first.getMonth() + 1}월</h3><div class="calendar-weekdays"><span>일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span>토</span></div><div class="calendar-month-grid">${blanks}${days}</div></section>`;
  }).join("");
}

function showPublicCalendarDay(stay, dateKey) {
  const detail = qs("#publicCalendarDayDetail");
  if (!detail) return;
  const blockedIds = new Set((state.publicStayCalendar.blocks || [])
    .filter((block) => dateKey >= block.start_date && dateKey < block.end_date)
    .map((block) => String(block.offering_id)));
  const occupied = (stay.rooms || []).filter((room) => blockedIds.has(String(room.id)));
  detail.innerHTML = `<strong>${escapeHtml(dateKey)} 예약 현황</strong><span>${occupied.length ? `예약된 객실: ${occupied.map((room) => escapeHtml(room.name)).join(", ")}` : "예약된 객실이 없습니다."}</span>`;
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

async function loadPublicStayCalendar(stay) {
  const client = window.motfSupabase;
  if (!client || !stay?.id || String(stay.id).length < 20) {
    state.publicStayCalendar = { businessId: String(stay?.id || ""), blocks: [], loading: false };
    renderPublicStayCalendar(stay);
    return;
  }
  if (state.publicStayCalendar.loading && state.publicStayCalendar.businessId === String(stay.id)) return;
  state.publicStayCalendar = { businessId: String(stay.id), blocks: [], loading: true };
  const windowDates = window.MotfStayBookingWindow.limits();
  const { data, error } = await client.rpc("get_public_stay_calendar", {
    target_business_id: stay.id,
    range_start: `${windowDates.today.slice(0, 7)}-01`,
    range_end: windowDates.lastCheckout,
  });
  state.publicStayCalendar = { businessId: String(stay.id), blocks: error ? [] : (data || []), loading: false };
  renderPublicStayCalendar(stay);
}

function renderRoomDetail() {
  ensureStayAvailability();
  ensurePoolRoomSelection();
  const stay = state.selectedStay;
  const room = state.selectedRoom;
  if (!stay || !room) {
    qs("#roomDetailContent").innerHTML = `
      <div class="empty-state">
        <h2>객실 정보를 불러오지 못했습니다</h2>
        <p>숙소 상세 화면에서 객실을 다시 선택해주세요.</p>
        <button class="secondary-btn" type="button" data-route="stays">숙소 목록으로</button>
      </div>
    `;
    refreshIcons();
    return;
  }
  const roomFeatures = safeArray(room.features).filter(item => !/화장실|욕실/.test(item));
  const stayFees = safeArray(stay.fees).filter(fee => !/화장실|욕실/.test(fee));
  const rateBlocked = isRoomRateBlocked(stay, room);
  const unavailable = isRoomUnavailable(room, stay);
  const gallery = roomGalleryImages(stay, room);
  state.gallery = { images: gallery, index: 0, alt: `${stay.name} ${room.name}` };
  const maxPeople = roomCapacityMax(room);
  const selectedPrice = rateBlocked ? "선택 날짜 예약 불가" : money(bookingBaseRoomFee(stay, room));
  const group = roomGroupInfo(room);
  const groupRooms = group ? roomGroupMembers(stay, room) : [];
  const groupAvailable = groupRooms.filter((item) => !isRoomUnavailable(item, stay)).length;
  const groupHtml = !group ? "" : group.mode === "pool"
    ? `<p class="room-group-note"><strong>${groupAvailable}</strong> / ${groupRooms.length}자리 예약 가능 · 자리 번호는 비어 있는 자리로 자동 배정돼요.</p>`
    : `<div class="room-site-picker" role="list" aria-label="${escapeHtml(group.name)} 자리 선택">${groupRooms.map((item) => {
        const itemUnavailable = isRoomUnavailable(item, stay);
        const siteHref = escapeHtml(routeUrl("roomDetail", new URLSearchParams({ stay: stay.id, room: item.id })));
        return `<a role="listitem" class="room-site-chip ${item === room ? "active" : ""} ${itemUnavailable ? "sold-out" : ""}" href="${siteHref}" data-room-index="${stay.rooms.indexOf(item)}" ${item === room ? 'aria-current="true"' : ""}><strong>${catalogLabel(item.name)}</strong><small>${itemUnavailable ? "예약 마감" : roomPriceLabel(stay, item)}</small></a>`;
      }).join("")}</div>`;
  qs("#roomDetailContent").innerHTML = `
    <section class="room-detail-hero">
      <div>
        <p class="eyebrow">${stay.name}${group ? ` · ${catalogLabel(group.name)}` : ""}</p>
        <h1 class="room-detail-title">${group?.mode === "pool" ? catalogLabel(group.name) : room.name}</h1>
        <p>${room.capacity || "정원 확인 필요"}${roomFeatures.length ? ` · ${roomFeatures.slice(0, 3).join(" · ")}` : ""}</p>
        ${groupHtml}
      </div>
      <aside class="room-reserve-card">
        <span>선택 일정 기본 숙박비</span>
        <strong>${selectedPrice}</strong>
        <p>최대 ${maxPeople || stay.maxPeople}명까지 선택 가능</p>
        <button class="primary-btn" ${unavailable ? "disabled" : `data-route="booking"`}><i data-lucide="${unavailable ? "ban" : "calendar-check"}"></i>${rateBlocked ? "예약 불가" : unavailable ? "선택 날짜 품절" : "바로 예약하기"}</button>
        <button class="secondary-btn" data-add-mt-candidate="${stay.id}" data-preferred-room="${room.id}" ${unavailable ? "disabled" : ""}><i data-lucide="folder-plus"></i>내 MT에 담기</button>
      </aside>
    </section>

    <section class="stay-gallery-section">
      ${renderStayGallery(gallery, room.name)}
    </section>

    <section>
      ${renderStaySearchPanel("이 객실 예약 조건")}
    </section>

    <div class="room-detail-grid">
      <section class="info-panel">
        <h2>객실 세부사항</h2>
        ${dashList([
          `정원 ${room.capacity}`,
          rateBlocked ? selectedPrice : `선택 일정 기본 숙박비 ${selectedPrice}`,
          roomFeatures.length ? `객실 장점: ${roomFeatures.slice(0, 3).join(" · ")}` : "객실 구성은 예약 전 사장님에게 확인해주세요.",
          `체크인 ${escapeHtml(room.detailSections?.stayPolicy?.checkin || "15:00")} 이후, 체크아웃 ${escapeHtml(room.detailSections?.stayPolicy?.checkout || "11:00")} 이전`,
        ])}
      </section>
      <section class="info-panel">
        <h2>인원 규정</h2>
        ${dashList([
          room.basePeople ? `기준 인원 ${room.basePeople}명 · 최대 ${room.maxPeople || maxPeople}명` : `최대 ${room.maxPeople || maxPeople || stay.maxPeople}명`,
          room.extraPersonFee ? `기준 인원 초과 시 1인당 ${money(room.extraPersonFee)} · 현장 확인 후 현장 결제` : "추가 인원 요금은 숙소에 확인해주세요. 발생하는 추가금은 현장 확인 후 현장 결제합니다.",
          "미성년자 단체 이용은 대표자 확인이 필요합니다.",
        ])}
      </section>
      <section class="info-panel">
        <h2><span class="stay-mobile-only">포함 편의시설</span><span class="stay-desktop-only">부대시설 안내</span></h2>
        ${amenityChecklist(stay, room)}
        <p class="stay-desktop-only">시설 이용 조건이나 요금 등 자세한 사항은 숙소에 문의해주세요.</p>
      </section>
      <section class="info-panel stay-policy-panel">
        <h2>추가요금</h2>
        ${dashList(stayFees.slice(0, 3))}
        <p class="stay-policy-note">추가요금은 사이트 결제금액에 포함되지 않으며, 숙소에서 직접 결제합니다.</p>
        <div class="stay-policy-block"><h2>환불 및 규칙</h2>${stayRefundDetails(stay)}</div>
      </section>
    </div>
  `;
  refreshIcons();
}

function dateInSeasonRanges(dateText, ranges = []) {
  return ranges.some((range) => range?.start_date && range?.end_date && dateText >= range.start_date && dateText <= range.end_date);
}

function roomPriceForDate(stay, room, dateText) {
  const prices = room.seasonalPrices || {};
  const day = new Date(`${dateText}T00:00:00Z`).getUTCDay();
  const configuredWeekendDays = room.detailSections?.weekendDays;
  const weekend = Array.isArray(configuredWeekendDays)
    ? configuredWeekendDays.map(Number).includes(day)
    : stay?.id === MOZART_STAY_ID && MOZART_SATURDAY_RATE_ROOMS.has(room.id) ? day === 6 : [5, 6].includes(day);
  const season = dateInSeasonRanges(dateText, stay.peakSeasonRanges) ? "peak"
    : dateInSeasonRanges(dateText, stay.shoulderSeasonRanges) ? "shoulder" : "offseason";
  const key = `${season}${weekend ? "Weekend" : "Weekday"}`;
  return Number(prices[key] ?? room.price) || 0;
}

function isRoomRateBlocked(stay, room, checkIn = qs("#stayCheckInDate")?.value, checkOut = qs("#stayCheckOutDate")?.value) {
  if (stay?.id !== MOZART_STAY_ID || !room || !checkIn || !checkOut) return false;
  const dates = window.MotfStayBookingWindow;
  if (!dates.valid(checkIn) || !dates.valid(checkOut)) return true;
  for (let day = checkIn; day < checkOut; day = dates.shiftDay(day, 1)) {
    if (roomPriceForDate(stay, room, day) === 999999) return true;
  }
  return false;
}

window.motfIsSelectedRoomRateBlocked = () => isRoomRateBlocked(state.selectedStay, state.selectedRoom);

function roomPriceLabel(stay, room) {
  if (stay?.id !== MOZART_STAY_ID) return money(room?.price || 0);
  return isRoomRateBlocked(stay, room) ? "선택 날짜 예약 불가" : money(bookingBaseRoomFee(stay, room));
}

function bookingBaseRoomFee(stay, room) {
  const start = qs("#stayCheckInDate")?.value;
  const end = qs("#stayCheckOutDate")?.value;
  if (!start || !end || start >= end) return Number(room.price) || 0;
  let cursor = new Date(`${start}T12:00:00`);
  const last = new Date(`${end}T12:00:00`);
  let total = 0;
  while (cursor < last) {
    total += roomPriceForDate(stay, room, formatDateInput(cursor));
    cursor = addDays(cursor, 1);
  }
  return total;
}

function bookingNightCount() {
  const start = new Date(`${qs("#stayCheckInDate")?.value || ""}T12:00:00`);
  const end = new Date(`${qs("#stayCheckOutDate")?.value || ""}T12:00:00`);
  const nights = Math.round((end.getTime() - start.getTime()) / 86400000);
  return Number.isFinite(nights) && nights > 0 ? nights : 1;
}

function checkoutPreviewContextKey(kind) {
  const scope = window.motfGetOrganizationId?.() || "personal";
  if (kind === "stay") {
    return [
      scope,
      state.selectedStay?.id || "",
      state.selectedRoom?.id || "",
      qs("#stayCheckInDate")?.value || "",
      qs("#stayCheckOutDate")?.value || "",
      Math.max(1, Number(qs("#bookingPeople")?.value || selectedStayPeople())),
    ].join("|");
  }
  return scope + "|" + marketCheckoutItems()
    .map((item) => `${item.productId}:${Math.max(1, Number(item.qty || 1))}`)
    .sort()
    .join("|");
}

function bookingAmount() {
  const stay = state.selectedStay;
  const room = state.selectedRoom;
  const people = Math.max(1, Number(qs("#bookingPeople")?.value || selectedStayPeople()));
  const basePeople = Number(room.basePeople || room.maxPeople || roomCapacityMax(room) || people);
  const extraPeople = Math.max(0, people - basePeople);
  const extraPersonTotal = extraPeople * Number(room.extraPersonFee || 0);
  const roomFee = bookingBaseRoomFee(stay, room);
  return {
    roomFee,
    nights: bookingNightCount(),
    extraPeople,
    extraPersonTotal,
    total: roomFee,
  };
}

function renderBooking() {
  ensureStayAvailability();
  ensurePoolRoomSelection();
  const stay = state.selectedStay;
  const room = state.selectedRoom;
  const form = qs("#bookingForm");
  form.hidden = !stay || !room;
  if (!stay || !room) {
    qs("#bookingSummary").innerHTML = '<p>예약할 객실을 다시 선택해주세요.</p><button class="secondary-btn" type="button" data-route="stays">숙소 목록으로</button>';
    return;
  }
  if (isRoomRateBlocked(stay, room)) {
    form.hidden = true;
    qs("#bookingSummary").innerHTML = '<p>선택한 날짜에는 이 객실을 예약할 수 없어요.</p><button class="secondary-btn" type="button" data-route="stayDetail">다른 객실·날짜 선택</button>';
    return;
  }
  const unavailable = isRoomUnavailable(room, stay);
  const values = staySearchValues();
  const bookingPeopleInput = qs("#bookingPeople");
  bookingPeopleInput.max = room.maxPeople || roomCapacityMax(room) || stay.maxPeople;
  bookingPeopleInput.value = Math.min(Number(bookingPeopleInput.max), values.people);
  syncStaySearchPanel(qs("#bookingForm"));
  const update = () => {
    applyStaySearchField("people", qs("#bookingPeople").value);
    const amount = bookingAmount();
    const benefit = state.checkoutBenefitContext.stay === checkoutPreviewContextKey("stay")
      ? state.checkoutBenefitPreview.stay
      : null;
    const couponDiscount = Number(benefit?.applied_coupon_discount || 0);
    const pointsUsed = Number(benefit?.applied_points || 0);
    const payableAmount = benefit ? Number(benefit.payable_amount ?? amount.total) : amount.total;
    const exceedsPaymentLimit = amount.total > MAX_SINGLE_PAYMENT_AMOUNT || payableAmount > MAX_SINGLE_PAYMENT_AMOUNT;
    qs("#bookingSummary").innerHTML = `
      <div class="summary-line"><span>${stay.name}</span><strong>${room.name}</strong></div>
      <div class="summary-line"><span>숙박일</span><strong>${stayDateRangeLabel().replace("숙박일 ", "")}</strong></div>
      <div class="summary-line"><span>예약 인원</span><strong>${qs("#bookingPeople").value}명</strong></div>
      <div class="summary-line"><span>기본 숙박비 (${amount.nights}박)</span><strong>${money(amount.roomFee)}</strong></div>
      ${couponDiscount ? `<div class="summary-line benefit-discount"><span>${escapeHtml(benefit.coupon_name || "할인코드")}</span><strong>-${money(couponDiscount)}</strong></div>` : ""}
      ${pointsUsed ? `<div class="summary-line benefit-discount"><span>포인트 사용</span><strong>-${pointsUsed.toLocaleString("ko-KR")}P</strong></div>` : ""}
      ${amount.extraPeople ? `<div class="summary-line"><span>추가 인원 ${amount.extraPeople}명</span><strong>숙소 현장 결제</strong></div>` : ""}
      <div class="summary-line"><span>부대시설 이용금</span><strong>숙소 현장 결제</strong></div>
      ${unavailable ? `<div class="summary-line"><span>예약 가능 여부</span><strong>선택 날짜 품절</strong></div>` : ""}
      ${exceedsPaymentLimit ? `<div class="summary-line payment-limit-warning"><span>결제 한도</span><strong>최대 ${money(MAX_SINGLE_PAYMENT_AMOUNT)}</strong></div>` : ""}
      <div class="separate-charge-note"><i data-lucide="info"></i><span>모티프에서는 객실 기본금만 결제합니다. 추가 인원·바비큐 등 부대시설 요금은 현장에서 확인 후 숙소 현장에서 직접 결제합니다. 사이트에서 별도 결제하지 않습니다.</span></div>
      <details class="stay-description-more stay-policy-panel"><summary>숙소 취소·환불 규정</summary>${stayRefundDetails(stay)}</details>
      <div class="summary-line total"><span>지금 결제할 금액</span><strong>${money(payableAmount)}</strong></div>
    `;
    const submitButton = qs('#bookingForm [type="submit"]');
    if (submitButton) {
      submitButton.disabled = unavailable || exceedsPaymentLimit;
      submitButton.innerHTML = unavailable
        ? '<i data-lucide="ban"></i>선택 날짜 품절'
        : exceedsPaymentLimit
          ? '<i data-lucide="ban"></i>1천만 원 결제 한도 초과'
          : '<i data-lucide="credit-card"></i>결제하기';
      refreshIcons();
    }
  };
  update();
  ["#bookingPeople", "#bookingFacility"].forEach((selector) => {
    qs(selector).oninput = update;
    qs(selector).onchange = update;
  });
}

function marketProductCategories(products) {
  const preferred = ["MT 세트", "정육", "채소·농산물", "즉석밥", "라면", "과자·안주", "음료", "주류", "김치·반찬", "통조림·가공식품", "조미료·소스", "숙취해소", "일회용품", "생활용품", "식재료", "주류/음료", "냉동식품", "기타"];
  const available = [...new Set(products.map(product => product.category || "기타"))];
  return ["전체", ...preferred.filter(category => available.includes(category)), ...available.filter(category => !preferred.includes(category))];
}

function marketSearchField() {
  return `<label class="market-product-search"><i data-lucide="search" aria-hidden="true"></i><input type="search" maxlength="80" data-market-search aria-label="상품 검색" placeholder="상품 검색" value="${escapeHtml(state.marketQuery)}"></label>`;
}

function marketProductResults(store) {
  const normalize = value => String(value || "").normalize("NFKC").toLocaleLowerCase("ko-KR").replace(/\s+/g, "");
  const terms = state.marketQuery.trim().split(/\s+/).map(normalize).filter(Boolean);
  const selected = state.activeCategory;
  const products = selected === "전체" ? store.products : store.products.filter(product => product.category === selected);
  const groups = groupProductVariants(products).filter(group => !terms.length || group.variants.some(product => {
    const text = normalize([product.name, product.variantLabel, product.manufacturer, product.category].filter(Boolean).join(" "));
    return terms.every(term => text.includes(term));
  }));
  if (groups.length) return groups.map(productCard).join("");
  const message = terms.length ? "검색 결과가 없습니다." : selected === "전체" ? "등록된 상품이 아직 없습니다." : "이 분류에 등록된 상품이 없습니다.";
  return `<div class="empty-state catalog-error" role="status"><strong>${message}</strong></div>`;
}

function renderStores() {
  const intro = qs("#marketIntro");
  const productSection = qs("#marketProducts");
  if (!stores.length) {
    state.selectedStore = null;
    state.selectedProduct = null;
    intro.innerHTML = state.catalogLoading ? '<div class="empty-state" role="status">마트 정보를 불러오고 있어요.</div>'
      : state.catalogError ? '<div class="empty-state catalog-error" role="alert">마트 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</div>'
      : `<div class="empty-state catalog-error"><i data-lucide="store"></i><strong>현재 공개된 제휴 마트가 없습니다.</strong><span>입점 승인과 상품 등록이 완료되면 이곳에 표시됩니다.</span></div>`;
    productSection.innerHTML = "";
    updateCartBadge();
    refreshIcons();
    return;
  }
  const store = stores.find((item) => item.id === state.selectedStore?.id) || stores[0];
  state.selectedStore = store;
  ensureMarketBundleProducts(store);
  const categories = marketProductCategories(store.products);
  if (!categories.includes(state.activeCategory)) state.activeCategory = "전체";
  intro.innerHTML = `
    ${stores.length > 1 ? `<nav class="market-store-tabs" aria-label="제휴 마트 선택">${stores.map((item) => `<button type="button" class="category-tab ${item.id === store.id ? "active" : ""}" data-market-select="${item.id}">${escapeHtml(item.name)}</button>`).join("")}</nav>` : ""}
    <section class="market-intro retained-merchant">
      <img src="${store.image}" alt="${store.name} 매장 사진" />
      <div class="market-intro-body">
        <p class="eyebrow">${store.region || ""} 제휴 마트</p>
        <h2>${store.name}</h2>
        <button class="market-mobile-details text-link" type="button" data-market-info>공판장 정보 <i data-lucide="chevron-right"></i></button>
        <p>${store.intro || ""}</p>
        <div class="detail-meta">
          <span class="pill">${reviewRatingLabel(businessReviewSummary(store))}</span>
          <span class="pill success">${store.type || "제휴 마트"}</span>
          <span class="pill warning">주류 성인 인증</span>
        </div>
        <div class="button-row">
          <button class="secondary-btn" type="button" data-local-meal><i data-lucide="calculator"></i>추천 주문량 보기</button>
          <button class="secondary-btn" data-open-chat="${store.name}"><i data-lucide="messages-square"></i>장보기 문의</button>
          <button class="ghost-btn" data-route="review" data-review-scope="market"><i data-lucide="star"></i>장보기 리뷰</button>
        </div>
        <button class="text-button merchant-info-link" type="button" data-market-info>매장·배송 안내 <i data-lucide="chevron-right"></i></button>
      </div>
    </section>
  `;
  productSection.innerHTML = `
    <div class="section-toolbar market-page-toolbar">
      <div><p class="eyebrow">제휴 마트 등록 상품</p><h2>상품 둘러보기</h2></div>
      ${marketSearchField()}
    </div>
    <div class="category-tabs">
      ${categories.map((cat) => `<button class="category-tab ${cat === state.activeCategory ? "active" : ""}" data-category="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`).join("")}
    </div>
    <div class="product-grid" data-market-results>${marketProductResults(store)}</div>
  `;
  updateCartBadge();
  refreshIcons();
}

function storeCard(store) {
  const people = Number(qs("#marketPeople").value || 32);
  const porkKg = people * 300 / 1000;
  return `
    <article class="listing-card">
      <img src="${store.image}" alt="${store.name} 사진" />
      <div class="listing-body">
        <div>
          <div class="listing-meta">
            <span class="pill">${store.region}</span>
            <span class="pill success">${store.type || "제휴 마트"}</span>
            <span class="pill">${reviewRatingLabel(businessReviewSummary(store))}</span>
          </div>
          <h3>${store.name}</h3>
          <p>${store.intro || ""}</p>
          <p class="muted">${people}명 기준 고기 추천량 약 ${porkKg}kg</p>
        </div>
        <div class="listing-actions">
          <span class="price">${productCatalogCountLabel(store.products)}</span>
          <button class="primary-btn" data-store-id="${store.id}"><i data-lucide="shopping-bag"></i>상품 보기</button>
          <button class="ghost-btn" data-open-chat="${store.name}"><i data-lucide="message-circle"></i>문의</button>
        </div>
      </div>
    </article>
  `;
}

function renderStoreDetail() {
  const store = state.selectedStore;
  if (!store) {
    qs("#storeDetailContent").innerHTML = `<div class="empty-state catalog-error"><strong>마트 정보를 찾을 수 없습니다.</strong><button class="primary-btn" type="button" data-route="market">마트 목록으로</button></div>`;
    refreshIcons();
    return;
  }
  ensureMarketBundleProducts(store);
  const categories = marketProductCategories(store.products);
  if (!categories.includes(state.activeCategory)) state.activeCategory = "전체";
  qs("#storeDetailContent").innerHTML = `
    <div class="store-header">
      <img src="${store.image}" alt="${store.name} 매장 사진" />
      <div>
        <p class="eyebrow">${store.region} · ${store.type || "제휴 마트"}</p>
        <h1>${store.name}</h1>
        <p>${store.intro || ""}</p>
        <div class="detail-meta">
          <span class="pill">${reviewRatingLabel(businessReviewSummary(store))}</span>
          <span class="pill success">장바구니/바로구매</span>
          <span class="pill warning">주류 성인 인증</span>
        </div>
        <div class="button-row">
          <button class="secondary-btn" data-open-chat="${store.name}"><i data-lucide="messages-square"></i>장보기 문의</button>
        </div>
      </div>
    </div>
    <div class="section-toolbar market-page-toolbar"><h2>상품 둘러보기</h2>${marketSearchField()}</div>
    <div class="category-tabs">
      ${categories.map((cat) => `<button class="category-tab ${cat === state.activeCategory ? "active" : ""}" data-category="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`).join("")}
    </div>
    <div class="product-grid" data-market-results>${marketProductResults(store)}</div>
  `;
  refreshIcons();
}

function normalizedProductGroupToken(value) {
  return String(value || "").trim().toLocaleLowerCase("ko-KR").replace(/\s+/g, " ");
}

function productGroupIdentity(product) {
  if (product.isBundle) return `bundle:${product.id}`;
  if (product.groupKey) return `configured:${normalizedProductGroupToken(product.groupKey)}`;
  return `catalog:${normalizedProductGroupToken(product.name)}:${normalizedProductGroupToken(product.manufacturer)}`;
}

function groupProductVariants(products = []) {
  const grouped = new Map();
  products.forEach((product) => {
    const key = productGroupIdentity(product);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(product);
  });
  return [...grouped.values()].map((variants) => {
    let selected = variants.find(item => item.detailSections?.isDefaultVariant === true);
    if (!selected && variants.some(item => /삼겹|목살/.test(item.name || ''))) {
      selected = variants.filter(item => /냉동/.test([item.variantLabel,item.detailSections?.temperature,item.detail].filter(Boolean).join(' ')))
        .sort((a,b) => Number(a.price) - Number(b.price))[0];
    }
    const representative = selected || variants[0];
    return { ...representative, name: representative.cardName || representative.name, variants };
  });
}

function productVariants(product) {
  if (!product) return [];
  const current = state.selectedStore?.products || [];
  const source = current.some(item => item.id === product.id) ? current : findProduct(product.id)?.store?.products || [];
  const key = productGroupIdentity(product);
  const variants = Array.isArray(product.variants) && product.variants.length
    ? product.variants : source.filter((item) => productGroupIdentity(item) === key);
  const options = variants.length ? variants : [product];
  if (!/삼겹|목살/.test(product.name || '')) return options;
  const frozen = item => /냉동/.test([item.variantLabel,item.detailSections?.temperature,item.detail].filter(Boolean).join(' '));
  return [...options].sort((a,b) => Number(frozen(b)) - Number(frozen(a)));
}

function homeMarketProducts() {
  return stores.flatMap(store => {
    ensureMarketBundleProducts(store);
    const groups = groupProductVariants(store.products.filter(product => product.price > 0 && product.stockQuantity !== 0)).filter(product => !product.isBundle);
    const configured = Array.isArray(store.homeProductIds) ? store.homeProductIds : [];
    const chosen = configured.map(id => groups.find(product => product.variants.some(variant => variant.id === id))).filter(Boolean);
    if (!Array.isArray(store.homeProductIds)) {
      ['삼겹', '목살', '참이슬', '테라'].forEach(name => {
        const product = groups.find(item => item.name.includes(name));
        if (product) chosen.push(product);
      });
    }
    const unique = [...new Map([...chosen,...groups].map(product => [productGroupIdentity(product),product])).values()];
    return unique.map(product => ({product,store}));
  }).slice(0,4);
}

function productCatalogCountLabel(products = []) {
  const groups = groupProductVariants(products);
  return groups.length === products.length ? `상품 ${groups.length}개` : `상품 ${groups.length}종 · ${products.length}개 옵션`;
}

function productPriceLabel(product) {
  const variants = productVariants(product);
  const prices = variants.map((item) => Number(item.price) || 0);
  const minimum = Math.min(...prices);
  const maximum = Math.max(...prices);
  const prefix = productOrderRules(product).unit === "개" ? "" : `${product.unit}당 `;
  return prefix + (minimum === maximum ? money(minimum) : `${money(minimum)}부터`);
}

function productPriceMarkup(product) {
  const label = productPriceLabel(product);
  const match = label.match(/^(.*?)(원)(부터)?$/);
  if (!match) return escapeHtml(label);
  return `<span class="home-card-price-value"><strong>${escapeHtml(match[1])}</strong><span>${match[2]}${match[3] || ""}</span></span>`;
}

function productImageClass(product) {
  return [product?.isCutout ? "product-cutout-image" : "", product?.isSourceCalibrated ? "product-source-calibrated" : ""].filter(Boolean).join(" ");
}

function productOrderRules(product) {
  const details = product?.detailSections || {};
  const integer = (value, fallback) => Number.isInteger(Number(value)) && Number(value) > 0 ? Math.min(1000, Number(value)) : fallback;
  return { minimum: integer(details.minimumOrderQuantity, 1), step: integer(details.quantityStep, 1), unit: String(details.quantityUnit || "개") };
}

function normalizeProductQuantity(product, value) {
  const { minimum, step } = productOrderRules(product);
  const requested = Number.isFinite(Number(value)) ? Number(value) : minimum;
  const maximum = minimum + Math.floor((1000 - minimum) / step) * step;
  return Math.min(maximum, minimum + Math.ceil(Math.max(0, requested - minimum) / step) * step);
}

function renderProductOrderTotal() {
  const product = state.selectedProduct;
  const input = qs("#productQty");
  const total = qs("#productSelectionTotal");
  if (!product || !input || !total) return;
  const qty = normalizeProductQuantity(product, input.value);
  const rules = productOrderRules(product);
  total.textContent = money(Number(product.price) * qty);
  const label = qs("#productSelectionQuantity");
  if (label) label.textContent = `${qty.toLocaleString("ko-KR")}${rules.unit}`;
}

function productCard(product) {
  const variants = productVariants(product);
  const hasVariants = variants.length > 1;
  const rules = productOrderRules(product);
  const optionSummary = hasVariants
    ? `${variants.length}개 옵션 · ${variants.slice(0, 2).map((item) => item.variantLabel || item.unit || item.name).join(" / ")}${variants.length > 2 ? " 외" : ""}`
    : [product.unit,product.manufacturer || product.origin].filter(Boolean).join(" · ");
  return `
    <article class="home-product-card product-card ${product.isBundle ? "bundle-product-card" : ""} ${hasVariants ? "has-variants" : ""}">
      <button class="home-product-image product-card-image-button" type="button" data-product-id="${product.id}" aria-label="${escapeHtml(product.name)} 상세 보기">
        <img class="${productImageClass(product)}" src="${product.image}" alt="${product.name} 사진" loading="lazy" decoding="async" />
      </button>
      <div class="home-card-meta"><span>${escapeHtml(product.isBundle?'moTF 전용 패키지':product.category)}</span><div class="product-quick-actions"><button class="icon-button product-cart-action" type="button" ${hasVariants ? `data-product-id="${product.id}"` : `data-add-product="${product.id}"`} aria-label="${escapeHtml(product.name)} ${hasVariants ? '옵션을 골라 장바구니에 담기' : '장바구니 담기'}" title="장바구니 담기"><i data-lucide="shopping-cart"></i></button><button class="icon-button" type="button" data-add-mt-shopping="${product.id}" title="내 MT에 담기" aria-label="${escapeHtml(product.name)} 내 MT에 담기"><i data-lucide="bookmark-plus"></i><span>MT 담기</span></button></div></div>
        <button class="home-card-title" data-product-id="${product.id}">${catalogLabel(product.name)}</button>
        <p class="product-unit product-option-summary">${catalogLabel(optionSummary)}</p>
        ${rules.minimum > 1 ? `<p class="product-minimum-summary">최소 ${rules.minimum}${escapeHtml(rules.unit)} 주문</p>` : ""}
        <button class="product-review-summary text-button" data-product-id="${product.id}" data-product-reviews><i data-lucide="star"></i>${reviewRatingLabel(window.motfProductReviewSummary?.(product.id))}</button>
        ${hasVariants ? `<button class="home-price product-price-action text-button" type="button" data-product-id="${product.id}" aria-label="${escapeHtml(product.name)} 옵션과 가격 선택">${productPriceLabel(product)}<i data-lucide="chevron-right"></i></button>` : `<strong class="home-price">${productPriceLabel(product)}</strong>`}
    </article>
  `;
}

function isAlcoholProduct(product) {
  return Boolean(product.isAlcohol || /소주|맥주|와인|막걸리|위스키|주류/.test(product.name));
}

function renderProductDetail() {
  const product = state.selectedProduct;
  if (!product) {
    if (state.catalogLoading) {
      qs("#productDetailContent").innerHTML = '<div class="empty-state" role="status">상품 정보를 불러오는 중입니다.</div>';
      return;
    }
    qs("#productDetailContent").innerHTML = `<div class="empty-state catalog-error"><strong>상품 정보를 찾을 수 없습니다.</strong><button class="primary-btn" type="button" data-route="market">마트로 돌아가기</button></div>`;
    refreshIcons();
    return;
  }
  const alcoholProduct = isAlcoholProduct(product);
  const variants = productVariants(product);
  const orderRules = productOrderRules(product);
  const disclosure = product.disclosure;
  const labelValue = (key, value, fallback, alwaysLink = false) => {
    const placeholder = !value || /^(상품 포장지|수령 상품의|상품 표기|상품 표시사항 참조)/.test(value);
    return (alwaysLink || placeholder) && disclosure?.fields.includes(key)
      ? '<a class="product-disclosure-link" href="#product-disclosure-photo" data-product-disclosure-link>표시사항 사진 참조</a>'
      : escapeHtml(value || fallback);
  };
  const nutrition = product.nutritionInfo?.description || Object.entries(product.nutritionInfo || {})
    .map(([key, value]) => `${key} ${value}`).join(" · ");
  qs("#productDetailContent").innerHTML = `
    <div class="product-detail">
      <img class="${productImageClass(product)}" src="${product.image}" alt="${product.name} 사진" />
      <section class="info-panel">
        <p class="eyebrow">${product.isBundle ? "moTF 전용 할인 패키지" : product.category}</p>
        <h1>${product.name}</h1>
        <div class="product-meta">
          <span class="pill">${product.unit}</span>
          <span class="pill success">${product.manufacturer || product.origin}</span>
          ${product.isBundle ? '<span class="pill">세트 구성 상품</span>' : ""}
          ${alcoholProduct ? '<span class="pill danger">성인 인증 필수</span>' : ""}
        </div>
        <p>${product.detail}</p>
        ${variants.length > 1 ? `
          <fieldset class="product-variant-fieldset">
            <legend>용량·구성 선택</legend>
            <div class="product-variant-options" role="radiogroup" aria-label="${escapeHtml(product.name)} 용량과 구성">
              ${variants.map((variant) => `
                <button class="product-variant-option ${variant.id === product.id ? "active" : ""}" type="button" role="radio" aria-checked="${variant.id === product.id}" data-product-variant-id="${variant.id}">
                  <span>${escapeHtml(variant.variantLabel || variant.unit)}</span>
                  <strong>${money(variant.price)}</strong>
                </button>
              `).join("")}
            </div>
          </fieldset>
        ` : ""}
        <p class="price">${money(product.price)}${orderRules.unit !== "개" ? `<small> / ${escapeHtml(product.unit)}</small>` : ""}</p>
        ${orderRules.minimum > 1 ? `<p class="product-order-note">최소 ${orderRules.minimum}${escapeHtml(orderRules.unit)}부터 ${orderRules.step}${escapeHtml(orderRules.unit)} 단위로 주문할 수 있어요.</p>` : ""}
        <div class="quantity-control">
          <button type="button" data-qty-change="-${orderRules.step}" aria-label="수량 줄이기">-</button>
          <input id="productQty" type="number" min="${orderRules.minimum}" max="1000" step="${orderRules.step}" value="${orderRules.minimum}" inputmode="numeric" aria-label="주문 수량" />
          <button type="button" data-qty-change="${orderRules.step}" aria-label="수량 늘리기">+</button>
        </div>
        <div class="product-order-total" aria-live="polite"><span>선택 금액 <small id="productSelectionQuantity">${orderRules.minimum}${escapeHtml(orderRules.unit)}</small></span><strong id="productSelectionTotal">${money(product.price * orderRules.minimum)}</strong></div>
        <div class="product-conversion-actions">
          <button class="primary-btn" data-add-current-to-mt><i data-lucide="folder-plus"></i>내 MT에 담기</button>
          <div><button class="secondary-btn" data-add-current data-alcohol="${alcoholProduct ? "true" : "false"}"><i data-lucide="shopping-cart"></i>장바구니 담기</button>
          <button class="secondary-btn" data-buy-current data-alcohol="${alcoholProduct ? "true" : "false"}"><i data-lucide="credit-card"></i>이 상품만 바로구매</button></div>
        </div>
      </section>
    </div>
    ${alcoholProduct ? '<aside class="adult-purchase-notice"><i data-lucide="badge-alert"></i><div><strong>주류는 성인 본인만 현장수령할 수 있습니다.</strong><p>주문자 본인이 판매 영업장에 방문해 신분증 확인을 마쳐야 하며, 배송·대리수령은 불가합니다.</p></div></aside>' : ""}
    <section class="product-information-section">
      <h2>상품 상세 정보</h2>
      <dl class="product-spec-table">
        <div><dt>상품명</dt><dd>${escapeHtml(product.name)}</dd></div>
        <div><dt>제조사</dt><dd>${escapeHtml(product.manufacturer || product.detailSections?.manufacturer || "상품 포장지 표기 참조")}</dd></div>
        <div><dt>용량·단위</dt><dd>${escapeHtml(product.unit)}</dd></div>
        ${product.detailSections?.productType ? `<div><dt>식품 유형</dt><dd>${escapeHtml(product.detailSections.productType)}</dd></div>` : ""}
        ${product.detailSections?.alcohol ? `<div><dt>알코올</dt><dd>${escapeHtml(product.detailSections.alcohol)}</dd></div>` : ""}
        <div><dt>원산지</dt><dd>${labelValue("origin", product.origin)}</dd></div>
        <div><dt>원재료</dt><dd>${labelValue("ingredients", product.detailSections?.ingredients, "상품 포장지 표기 참조", true)}</dd></div>
        <div><dt>알레르기</dt><dd>${labelValue("allergens", product.detailSections?.allergens, "상품 포장지 표기 참조", true)}</dd></div>
        <div><dt>보관 방법</dt><dd>${labelValue("storage", product.detailSections?.storage, "상품 표기 및 마트 안내에 따릅니다.")}</dd></div>
        <div><dt>소비기한</dt><dd>${escapeHtml(product.detailSections?.expiry || "수령 상품의 포장지에서 확인해주세요.")}</dd></div>
        ${product.category !== "일회용품" ? `<div><dt>영양 정보</dt><dd>${labelValue("nutrition", nutrition, "상품 포장지의 영양정보를 확인해주세요.", true)}</dd></div>` : ""}
        ${(product.extraDisclosureFacts || []).map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}
        ${product.detailSections?.cautions ? `<div><dt>주의사항</dt><dd>${escapeHtml(product.detailSections.cautions)}</dd></div>` : ""}
        <div><dt>판매자 안내</dt><dd>${escapeHtml(product.detailSections?.sellerNote || product.detail)}</dd></div>
      </dl>
      ${disclosure ? `
        <section class="product-disclosure" id="product-disclosure-photo" tabindex="-1">
          <h3>${disclosure.reference ? "참고 이미지" : "상품 표시사항"}</h3>
          ${disclosure.note ? `<p class="product-disclosure-note">${escapeHtml(disclosure.note)}</p>` : ""}
          ${disclosure.photos.map((url, index) => `
            <figure>
              <img src="${escapeHtml(url)}" alt="${escapeHtml(product.name)} ${disclosure.reference ? "참고 이미지" : "표시사항"} ${index + 1}" loading="lazy" decoding="async" />
              <figcaption><a class="secondary-btn" href="${escapeHtml(url)}" target="_blank" rel="noopener">
                <i data-lucide="zoom-in"></i>사진 ${disclosure.photos.length > 1 ? `${index + 1} ` : ""}크게 보기
              </a></figcaption>
            </figure>
          `).join("")}
        </section>
      ` : ""}
    </section>
    <section class="product-information-section market-refund-section">
      <h2>취소 및 환불</h2>
      ${dashList(["신선식품: 수령 예정일 3일 전까지 전액 환불", "일반 기성품: 수령 예정일 1일 전까지 전액 환불"])}
      <p>마감일 23시 59분까지 취소 요청을 접수합니다. 상품 하자·오배송·판매자 귀책에는 위 제한이 적용되지 않습니다.</p>
      <button type="button" class="terms-inline-link" data-route="refundPolicy">환불 및 취소 규정 전체 보기</button>
    </section>
  `;
  window.motfRenderProductReviews?.(product);
  refreshIcons();
}

function findProduct(productId) {
  for (const store of stores) {
    const product = store.products.find((item) => item.id === productId);
    if (product) return { product, store };
  }
  return null;
}

function addToCart(productId, qty = 1) {
  const found = findProduct(productId);
  if (!found) return;
  qty = normalizeProductQuantity(found.product, qty);
  const existing = state.cart.find((item) => item.productId === productId);
  if (existing) {
    existing.qty = normalizeProductQuantity(found.product, existing.qty + qty);
  } else {
    state.cart.push({ productId, storeId: found.store.id, qty });
  }
  updateCartBadge();
  toast(`${found.product.name} ${qty}${productOrderRules(found.product).unit}를 장바구니에 담았습니다.`);
}

function updateCartBadge() {
  const count = state.cart.reduce((sum, item) => sum + item.qty, 0);
  const badge = qs("#cartBadge");
  if (badge) badge.textContent = count;
}

function cartTotal() {
  return marketCheckoutItems().reduce((sum, item) => {
    const found = findProduct(item.productId);
    return sum + (found ? found.product.price * item.qty : 0);
  }, 0);
}

function renderCart() {
  qs("#pickupDate").min = window.MotfStayBookingWindow.limits().today;
  state.cart = state.cart.filter(item => findProduct(item.productId)).map(item => ({ ...item, qty: normalizeProductQuantity(findProduct(item.productId).product, item.qty) }));
  if (state.directPurchase) state.directPurchase = state.directPurchase.filter(item => findProduct(item.productId));
  const checkoutItems = marketCheckoutItems();
  updateCartBadge();
  qs("#cartItems").innerHTML = (state.directPurchase ? '<div class="direct-purchase-note"><strong>이 상품만 바로구매</strong><span>기존 장바구니 상품은 포함되지 않습니다.</span><button type="button" class="text-button" data-exit-direct-purchase>장바구니 전체 보기</button></div>' : '') + (checkoutItems.length
    ? checkoutItems
        .map((item) => {
          const found = findProduct(item.productId);
          if (!found) return "";
          const rules = productOrderRules(found.product);
          return `
            <article class="cart-row">
              <img src="${found.product.image}" alt="${found.product.name} 사진" />
              <div>
                <span class="cart-store-name">${found.store.name}</span>
                <h3>${found.product.name}</h3>
                <p>${escapeHtml(found.product.variantLabel || found.product.unit)} · ${money(found.product.price)}</p>
              </div>
              <div>
                <div class="quantity-control">
                  <button type="button" data-cart-change="${item.productId}" data-delta="-${rules.step}" ${item.qty <= rules.minimum ? "disabled" : ""} aria-label="수량 줄이기">-</button>
                  <input type="number" min="${rules.minimum}" max="1000" step="${rules.step}" value="${item.qty}" data-cart-input="${item.productId}" inputmode="numeric" aria-label="${escapeHtml(found.product.name)} 주문 수량" />
                  <button type="button" data-cart-change="${item.productId}" data-delta="${rules.step}" aria-label="수량 늘리기">+</button>
                </div>
                <small class="cart-quantity-unit">${rules.unit === "개" ? "" : `주문 중량 ${item.qty}${escapeHtml(rules.unit)}`}</small>
                <p class="price">${money(found.product.price * item.qty)}</p>
                <button class="icon-action" type="button" data-cart-remove="${item.productId}" aria-label="${escapeHtml(found.product.name)} 장바구니에서 삭제" title="상품 삭제"><i data-lucide="trash-2"></i></button>
              </div>
            </article>
          `;
        })
        .join("")
    : `<div class="empty-state">장바구니가 비어 있습니다. 장보기에서 상품을 담아보세요.</div>`);
  const total = cartTotal();
  const benefit = state.checkoutBenefitContext.market === checkoutPreviewContextKey("market")
    ? state.checkoutBenefitPreview.market
    : null;
  const couponDiscount = Number(benefit?.applied_coupon_discount || 0);
  const pointsUsed = Number(benefit?.applied_points || 0);
  const payableAmount = benefit ? Number(benefit.payable_amount ?? total) : total;
  const exceedsPaymentLimit = total > MAX_SINGLE_PAYMENT_AMOUNT || payableAmount > MAX_SINGLE_PAYMENT_AMOUNT;
  qs("#cartSummary").innerHTML = `
    <div class="summary-line"><span>상품 금액</span><strong>${money(total)}</strong></div>
    ${couponDiscount ? `<div class="summary-line benefit-discount"><span>${escapeHtml(benefit.coupon_name || "할인코드")}</span><strong>-${money(couponDiscount)}</strong></div>` : ""}
    ${pointsUsed ? `<div class="summary-line benefit-discount"><span>포인트 사용</span><strong>-${pointsUsed.toLocaleString("ko-KR")}P</strong></div>` : ""}
    ${exceedsPaymentLimit ? `<div class="summary-line payment-limit-warning"><span>결제 한도</span><strong>최대 ${money(MAX_SINGLE_PAYMENT_AMOUNT)}</strong></div>` : ""}
    <div class="summary-line total"><span>총 결제 금액</span><strong>${money(payableAmount)}</strong></div>
  `;
  const submitButton = qs('#orderForm [type="submit"]');
  if (submitButton) {
    submitButton.disabled = !checkoutItems.length || exceedsPaymentLimit;
    submitButton.innerHTML = exceedsPaymentLimit
      ? '<i data-lucide="ban"></i>1천만 원 결제 한도 초과'
      : '<i data-lucide="credit-card"></i>결제하기';
  }
  refreshIcons();
}

function paymentBackRoute() {
  if (!state.pendingPayment) return "stays";
  return state.pendingPayment.type === "stay" ? "booking" : state.pendingPayment.type === "extra_charge" ? "myUsage" : "cart";
}

window.motfGetCheckoutPreviewContext = function getCheckoutPreviewContext(kind) {
  if (kind === "stay") {
    if (isRoomRateBlocked(state.selectedStay, state.selectedRoom)) return null;
    return {
      originalAmount: bookingAmount().total,
      businessId: state.selectedStay?.id || null,
    };
  }
  return {
    originalAmount: cartTotal(),
    businessId: marketCheckoutItems().length ? findProduct(marketCheckoutItems()[0]?.productId)?.store?.id || null : null,
  };
};

function paymentHomeRoute() {
  if (!state.paymentResult) return "stays";
  return state.paymentResult.type === "stay" ? "stays" : state.paymentResult.type === "extra_charge" ? "myUsage" : "market";
}

function getBaseUrl() {
  return `${window.location.origin}${window.location.pathname}`;
}

function addDays(date, days) {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}

function formatDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function stayDateBounds(input) {
  const policy = window.MotfStayBookingWindow;
  const dates = policy.limits();
  const isCheckout = input.id === 'stayCheckOutDate' || input.dataset.staySearchField === 'checkOut';
  const currentCheckIn = qs('#stayCheckInDate')?.value;
  const checkIn = policy.valid(currentCheckIn) && currentCheckIn >= dates.today && currentCheckIn <= dates.lastNight ? currentCheckIn : dates.today;
  return isCheckout ? {min: policy.shiftDay(checkIn, 1), max: dates.lastCheckout} : {min: dates.today, max: dates.lastNight};
}

function applyStayDateBounds(input) {
  const {min, max} = stayDateBounds(input);
  input.min = min;
  input.max = max;
  const picker = input._flatpickr;
  if (picker && (!picker.config.minDate || localDateKey(picker.config.minDate) !== min
    || !picker.config.maxDate || localDateKey(picker.config.maxDate) !== max)) {
    picker.set({minDate: min, maxDate: max});
  }
  return {min, max};
}

function normalizeStaySearchDates() {
  const checkInInput = qs("#stayCheckInDate");
  const checkOutInput = qs("#stayCheckOutDate");
  if (!checkInInput || !checkOutInput) return;
  const normalize = input => {
    const value = input.value;
    const {min, max} = applyStayDateBounds(input);
    const next = !window.MotfStayBookingWindow.valid(value) || value < min ? min : value > max ? max : value;
    if (input.value !== next) setDateInputValue(input, next);
  };
  normalize(checkInInput);
  normalize(checkOutInput);
}

function initializeStaySearchDefaults() {
  normalizeStaySearchDates();
  const regionInput = qs("#stayRegion");
  const peopleInput = qs("#stayPeople");
  if (regionInput && !regionInput.dataset.initialized) {
    regionInput.value = DEFAULT_STAY_REGION;
    regionInput.dataset.initialized = "true";
  }
  if (peopleInput && !peopleInput.dataset.initialized) {
    peopleInput.value = DEFAULT_STAY_PEOPLE;
    peopleInput.dataset.initialized = "true";
  }
}

function staySearchValues() {
  normalizeStaySearchDates();
  return {
    checkIn: qs("#stayCheckInDate")?.value || "",
    checkOut: qs("#stayCheckOutDate")?.value || "",
    region: qs("#stayRegion")?.value || DEFAULT_STAY_REGION,
    people: Number(qs("#stayPeople")?.value || DEFAULT_STAY_PEOPLE),
  };
}

function stayAvailabilityKey(values = staySearchValues()) {
  return `${values.checkIn}|${values.checkOut}`;
}

function isRoomUnavailable(room, stay = state.selectedStay) {
  return state.stayAvailability.unavailableOfferingIds.has(String(room?.id || "")) || isRoomRateBlocked(stay, room);
}

function availableRoomsForStay(stay) {
  return (stay.rooms || []).filter((room) => !isRoomUnavailable(room, stay));
}

function stayHasAvailableRoom(stay) {
  return availableRoomsForStay(stay).length > 0;
}

function stayDisplayPrice(stay) {
  return estimateMtStayCost(stay, selectedStayPeople()).total;
}

function rerenderStayAvailabilityViews() {
  const route = currentRoute();
  if (route === "stays") renderStays();
  if (route === "stayDetail") renderStayDetail();
  if (route === "roomDetail") renderRoomDetail();
  if (route === "booking") renderBooking();
}

async function refreshStayAvailability() {
  const client = window.motfSupabase;
  if (!client) return;
  const values = staySearchValues();
  if (!values.checkIn || !values.checkOut || values.checkIn >= values.checkOut) return;
  const key = stayAvailabilityKey(values);
  if (state.stayAvailability.key === key || state.stayAvailability.loadingKey === key) return;

  state.stayAvailability.loadingKey = key;
  const { data, error } = await client.rpc("list_unavailable_stay_offerings", {
    target_check_in: values.checkIn,
    target_check_out: values.checkOut,
  });
  if (state.stayAvailability.loadingKey !== key) return;
  state.stayAvailability.loadingKey = "";

  if (error) {
    console.warn("Could not load stay availability.", error);
    return;
  }

  state.stayAvailability.key = key;
  state.stayAvailability.unavailableOfferingIds = new Set((data || []).map((item) => String(item.offering_id)));
  rerenderStayAvailabilityViews();
}

function ensureStayAvailability() {
  refreshStayAvailability();
}

function stayDateRangeLabel() {
  const values = staySearchValues();
  return `숙박일 ${values.checkIn} ~ ${values.checkOut}`;
}

function syncStaySearchPanel(container = document) {
  const values = staySearchValues();
  container.querySelectorAll("[data-stay-search-field]").forEach((input) => {
    const field = input.dataset.staySearchField;
    if (field === "checkIn" || field === "checkOut") {
      applyStayDateBounds(input);
      setDateInputValue(input, values[field]);
    }
    if (field === "region") input.value = input.disabled ? "" : values.region;
    // 인원은 직접 입력 중인 칸이면 덮어쓰지 않음(지우고 다시 쓸 수 있게). 입력을 마치면(change) 정리된 값으로 맞춤
    if (field === "people" && input !== document.activeElement) input.value = values.people;
  });
}

function selectedStayPeople() {
  return Math.max(1, Number(qs("#stayPeople")?.value || DEFAULT_STAY_PEOPLE));
}

function parseCapacityMax(room) {
  const values = String(room?.capacity || "").match(/\d+/g)?.map(Number) || [];
  return values.length ? Math.max(...values) : 0;
}

function normalizedExtraFees(stay) {
  if (Array.isArray(stay.extraFees)) return stay.extraFees;
  return (stay.fees || []).map((textValue) => {
    const text = String(textValue || "");
    const amount = Number(text.match(/([\d,]+)원/)?.[1]?.replaceAll(",", "") || 0);
    const category = /보증금/.test(text) ? "deposit" : /현장|문의/.test(text) ? "onsite" : /바베큐|숯|그릴|강당|침구|픽업|수영장/.test(text) ? "optional" : "confirmed";
    return { label: text.split(/\d/)[0].trim() || "추가요금", amount, category };
  });
}

function estimateMtStayCost(stay, people = selectedStayPeople()) {
  if (stay?._estimatedCost && Object.keys(stay._estimatedCost).length) {
    const source = stay._estimatedCost;
    const confirmed = Number(source.confirmed ?? source.fixed ?? source.room_total ?? 0);
    const optional = Number(source.optional ?? 0);
    const onSite = Number(source.on_site ?? source.onsite ?? 0);
    const deposit = Number(source.deposit ?? 0);
    const total = Number(source.total ?? confirmed + optional + onSite);
    return { people, room: null, rooms: [], confirmed, optional, onSite, deposit, total, extraPeople: Number(source.extra_people || 0), extraPersonTotal: Number(source.extra_person_total || 0), perPerson: Number(source.per_person ?? Math.ceil(total / people / 100) * 100) };
  }
  const rooms = availableRoomsForStay(stay);
  const prices = new Map(rooms.map(room => [room, bookingBaseRoomFee(stay, room)]));
  const price = room => prices.get(room);
  let selectedRooms = [];
  if (rooms.length && rooms.length <= 15) {
    let best = null;
    for (let mask = 1; mask < (1 << rooms.length); mask += 1) {
      const choice = rooms.filter((_, index) => mask & (1 << index));
      const capacity = choice.reduce((sum, room) => sum + parseCapacityMax(room), 0);
      const total = choice.reduce((sum, room) => sum + price(room), 0);
      if (capacity >= people && (!best || total < best.price || (total === best.price && choice.length < best.rooms.length))) best = { rooms: choice, price: total };
    }
    selectedRooms = best?.rooms || [...rooms].sort((a, b) => parseCapacityMax(b) - parseCapacityMax(a));
  } else {
    selectedRooms = [...rooms].sort((a, b) => (price(a) / Math.max(1, parseCapacityMax(a))) - (price(b) / Math.max(1, parseCapacityMax(b))));
    let capacity = 0;
    selectedRooms = selectedRooms.filter((room) => {
      if (capacity >= people) return false;
      capacity += parseCapacityMax(room);
      return true;
    });
  }
  const roomTotal = selectedRooms.reduce((sum, room) => sum + price(room), 0) || Number(stay.price || 0);
  const baseCapacity = selectedRooms.reduce((sum, room) => sum + Number(room.basePeople || room.maxPeople || parseCapacityMax(room) || 0), 0);
  const extraPeople = Math.max(0, people - baseCapacity);
  const extraPersonSlots = selectedRooms.flatMap((room) => {
    const base = Number(room.basePeople || room.maxPeople || parseCapacityMax(room) || 0);
    const max = Number(room.maxPeople || parseCapacityMax(room) || base);
    return Array.from({ length: Math.max(0, max - base) }, () => Number(room.extraPersonFee || 0));
  }).sort((a, b) => a - b);
  const extraPersonTotal = extraPersonSlots.slice(0, extraPeople).reduce((sum, amount) => sum + amount, 0);
  const fees = normalizedExtraFees(stay);
  const fixedFees = fees.filter((fee) => fee.category === "confirmed").reduce((sum, fee) => sum + Number(fee.amount || 0), 0);
  const optional = fees.filter((fee) => fee.category === "optional").reduce((sum, fee) => sum + Number(fee.amount || 0), 0);
  const onSite = fees.filter((fee) => fee.category === "onsite").reduce((sum, fee) => sum + Number(fee.amount || 0), 0);
  const deposit = fees.filter((fee) => fee.category === "deposit").reduce((sum, fee) => sum + Number(fee.amount || 0), 0);
  const confirmed = roomTotal + extraPersonTotal + fixedFees;
  const total = confirmed + optional + onSite;
  return { people, room: selectedRooms[0] || null, rooms: selectedRooms, roomTotal, fixedFees, confirmed, optional, onSite, deposit, extraPeople, extraPersonTotal, total, perPerson: Math.ceil(total / people / 100) * 100 };
}

window.motfGetMtCandidateEstimate = function getMtCandidateEstimate(businessId) {
  const stay = stays.find((item) => String(item.id) === String(businessId));
  if (!stay) return {};
  const estimate = estimateMtStayCost(stay, mtProjectPeople());
  return {
    total: estimate.total,
    per_person: estimate.perPerson,
    confirmed: estimate.confirmed,
    room_total: estimate.roomTotal || estimate.confirmed,
    optional: estimate.optional,
    on_site: estimate.onSite,
    deposit: estimate.deposit,
    extra_people: estimate.extraPeople,
    extra_person_total: estimate.extraPersonTotal,
    room_names: (estimate.rooms || []).map((room) => room.name),
  };
};

function mtCandidateStays() {
  return state.mtCandidates.map((id) => state.mtCandidateRecords.find((stay) => String(stay.id) === String(id)) || stays.find((stay) => String(stay.id) === String(id))).filter(Boolean);
}

function mtRoomRangeTotal(stay, room, project) {
  const start = new Date(`${String(project.starts_on).slice(0, 10)}T12:00:00`);
  const end = new Date(`${String(project.ends_on).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return Number(room.price || 0);
  let total = 0;
  for (const cursor = new Date(start); cursor < end; cursor.setDate(cursor.getDate() + 1)) {
    total += roomPriceForDate(stay, room, localDateKey(cursor));
  }
  return total;
}

function renderMtCandidateProjectChoices(projects) {
  const choices = qs("#mtCandidateProjectChoices");
  choices.innerHTML = `
    <p class="mt-room-picker-note">MT 일정을 먼저 고르면, 그 기간에 예약 가능한 객실만 보여드려요.</p>
    ${projects.map((project) => `<button type="button" data-select-candidate-project="${project.id}"><span><strong>${escapeHtml(project.title || "우리 MT")}</strong><small>${formatMtDate(project.starts_on)}~${formatMtDate(project.ends_on)} · ${Number(project.guest_count || 0)}명</small></span><i data-lucide="chevron-right"></i></button>`).join("")}`;
  refreshIcons();
}

async function renderMtCandidateRoomChoices(projectId, businessId) {
  const choices = qs("#mtCandidateProjectChoices");
  const stay = stays.find((item) => String(item.id) === String(businessId));
  if (!stay) throw new Error("숙소 객실 정보를 찾을 수 없습니다.");
  choices.innerHTML = `<div class="mt-room-picker-loading">객실 공실을 확인하고 있어요.</div>`;
  const fallbackProject = mtProjectList().find((project) => String(project.id) === String(projectId));
  const availability = window.motfGetCandidateRoomAvailability
    ? await window.motfGetCandidateRoomAvailability(projectId, businessId)
    : { project: fallbackProject, unavailableOfferingIds: [] };
  const project = availability.project || fallbackProject;
  if (!project) throw new Error("선택한 내 MT를 찾을 수 없습니다.");
  const unavailable = new Set(availability.unavailableOfferingIds || []);
  choices.innerHTML = `
    <button class="mt-room-picker-back" type="button" data-back-candidate-projects><i data-lucide="arrow-left"></i>MT 다시 선택</button>
    <div class="mt-room-picker-head"><strong>${escapeHtml(stay.name)}</strong><span>${formatMtDate(project.starts_on)}~${formatMtDate(project.ends_on)}에 가능한 객실</span></div>
    <div class="mt-room-choice-list">
      ${stay.rooms.map((room) => {
        const soldOut = unavailable.has(String(room.id));
        const total = mtRoomRangeTotal(stay, room, project);
        return `<button type="button" class="mt-room-choice ${soldOut ? "sold-out" : ""}" data-save-candidate-project="${project.id}" data-save-candidate-business="${stay.id}" data-save-candidate-room="${room.id}" ${soldOut ? "disabled" : ""}>
          <img src="${room.image || stay.image}" alt="" />
          <span><strong>${escapeHtml(room.name)}</strong><small>${escapeHtml(room.capacity || `최대 ${room.maxPeople || "-"}명`)} · ${money(total)}</small></span>
          <b>${soldOut ? "예약 마감" : "선택"}</b>
        </button>`;
      }).join("")}
    </div>`;
  refreshIcons();
}

function mtProjectPeople() {
  return Math.max(1, Number(state.mtProject?.guest_count || selectedStayPeople()));
}

function formatMtDate(value, includeYear = false) {
  if (!value) return "미정";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return new Intl.DateTimeFormat("ko-KR", { ...(includeYear ? { year: "numeric" } : {}), month: "long", day: "numeric" }).format(date);
}

function mtProjectSpend(project = state.mtProject) {
  return (project.items || [])
    .filter((item) => !["cancelled"].includes(item.status))
    .reduce((sum, item) => sum + Number(item.amount || 0) * Number(item.quantity || 1), 0);
}

function mtStaySearchContext() {
  const context = window.history.state?.mtStayContext;
  return context && context.userId === window.motfCurrentUserId ? context : null;
}

window.motfCandidateSearchProject = () => mtStaySearchContext()?.projectId || "";

function applyMtStaySearch({ checkIn, checkOut, people, region, budget }) {
  const start = qs("#stayCheckInDate");
  const end = qs("#stayCheckOutDate");
  applyStayDateBounds(start);
  setDateInputValue(start, checkIn);
  applyStayDateBounds(end);
  setDateInputValue(end, checkOut);
  normalizeStaySearchDates();
  const regionInput = qs("#stayRegion");
  const knownRegions = [...regionInput.options].map(option => option.value);
  const nextRegion = knownRegions.includes(region) ? region : normalizeStayRegion(region);
  regionInput.value = knownRegions.includes(nextRegion) ? nextRegion : (knownRegions[0] || "");
  qs("#stayPeople").value = people;
  qsa("[data-stay-filter]").forEach(input => { input.checked = false; });
  qs("#stayMinRooms").value = "0";
  state.stayBudgetOverride = budget;
  const slider = qs("#stayPrice");
  slider.value = budget ?? slider.max;
  syncStayBudgetControls(true);
  state.stayPage = 1;
  const key = stayAvailabilityKey();
  if (state.stayAvailability.loadingKey !== key) state.stayAvailability.loadingKey = "";
  if (state.stayAvailability.key !== key) state.stayAvailability.unavailableOfferingIds = new Set();
  if (start.value !== checkIn || end.value !== checkOut) {
    toast("MT 일정이 예약 가능한 기간을 벗어나 검색 날짜를 조정했어요.");
  }
}

function browseStaysForMt(project) {
  const total = Number(project.estimated_budget || 0);
  const mtStayContext = {
    projectId: project.id, userId: window.motfCurrentUserId,
    checkIn: String(project.starts_on || "").slice(0, 10), checkOut: String(project.ends_on || "").slice(0, 10),
    people: Math.max(1, Number(project.guest_count) || DEFAULT_STAY_PEOPLE), region: project.region,
    budget: total > 0 ? Math.max(0, total - mtProjectSpend(project)) : null,
  };
  window.history.replaceState({ ...window.history.state, mtWorkspaceId: project.id, mtWorkspaceUser: window.motfCurrentUserId }, "");
  navigate("stays", { mtStayContext });
}

function mtProjectList() {
  if (state.mtProjects.length) return state.mtProjects.map((project) => String(project.id) === String(state.mtProject?.id) ? { ...project, ...state.mtProject } : project);
  return [];
}

function renderMtDirectory() {
  const cards = qs("#mtProjectCards");
  const projects = mtProjectList().filter((project) => {
    if (state.mtDirectoryFilter === "completed") return project.status === "completed";
    if (state.mtDirectoryFilter === "invited") return project.status !== "completed" && project.is_owner === false;
    return project.status !== "completed" && project.is_owner !== false;
  });
  if (!cards) return;
  cards.innerHTML = projects.length ? projects.map((project) => {
    const budget = Number(project.estimated_budget || 0);
    const spent = mtProjectSpend(project);
    const remaining = budget - spent;
    const progress = budget > 0 ? Math.min(100, Math.round(spent / budget * 100)) : 0;
    return `<button class="mt-project-card ${project.status === "completed" ? "completed" : ""}" type="button" data-open-mt-project="${project.id || "demo"}">
      <span class="mt-project-card-icon"><i data-lucide="folder-kanban"></i></span>
      <span class="mt-project-card-copy"><small>${project.status === "completed" ? "완료된 MT" : project.is_owner === false ? "초대받은 MT · 보기 전용" : escapeHtml(project.organization_name || "단체 여행")}</small><strong>${escapeHtml(project.title || "이름 없는 MT")}</strong><span>${formatMtDate(project.starts_on)}~${formatMtDate(project.ends_on)} · ${Number(project.guest_count || 0)}명 · ${escapeHtml(project.region || "지역 미정")}</span></span>
      <span class="mt-project-card-budget"><small>예산 사용</small><strong>${money(spent)}</strong><span>${budget ? `${progress}% · ${remaining >= 0 ? `${money(remaining)} 남음` : `${money(Math.abs(remaining))} 초과`}` : "총예산 미설정"}</span></span>
      <i data-lucide="chevron-right"></i>
    </button>`;
  }).join("") : `<div class="mt-directory-empty"><i data-lucide="folder-plus"></i><h2>${state.mtDirectoryFilter === "invited" ? "초대받은 MT가 없습니다" : state.mtDirectoryFilter === "completed" ? "종료된 MT가 없습니다" : "아직 만든 MT가 없습니다"}</h2><p>${state.mtDirectoryFilter === "mine" ? "새 MT를 만들고 숙소와 장보기 후보를 모아보세요." : "해당하는 여행이 생기면 이곳에 구분해 보여드려요."}</p>${state.mtDirectoryFilter === "mine" ? '<button class="primary-btn" type="button" data-create-mt-project><i data-lucide="plus"></i>첫 MT 만들기</button>' : ""}</div>`;
}

window.motfResetMtDirectory = function () {
  state.mtProjectMode = "list";
  renderMyMt();
};

function renderMtProjectSummary() {
  const project = state.mtProject;
  const readOnly = project.is_owner === false;
  const people = mtProjectPeople();
  const title = qs("#mtProjectTitle");
  if (title) title.textContent = project.title || "우리 MT";
  const completeButton = qs("[data-complete-mt-project]");
  if (completeButton) completeButton.hidden = project.status === "completed" || readOnly;
  const resetButton = qs("[data-reset-mt-project]");
  if (resetButton) resetButton.hidden = !project.id || readOnly || ["completed", "cancelled"].includes(project.status);
  qsa("[data-edit-mt-project], [data-invite-mt-companion], [data-add-mt-itinerary], [data-add-mt-notice]").forEach((button) => { button.hidden = readOnly; });
  qsa("[data-invite-mt-companion]").forEach((button) => { button.hidden = readOnly || Boolean(project.organization_id); });
  const readOnlyBadge = qs("#mtReadonlyBadge");
  if (readOnlyBadge) readOnlyBadge.hidden = !readOnly;
  const meta = qs("#myMt .mt-project-meta");
  if (meta) meta.innerHTML = `<span><i data-lucide="calendar-days"></i>${formatMtDate(project.starts_on)}~${formatMtDate(project.ends_on)}</span><span><i data-lucide="users"></i>${people}명</span><span><i data-lucide="map-pin"></i>${escapeHtml(project.region || "지역 미정")}</span>`;
  const budget = Number(project.estimated_budget || 0);
  const spent = mtProjectSpend(project);
  const remaining = budget - spent;
  const percent = budget > 0 ? Math.round(spent / budget * 100) : 0;
  qs("#mtBudgetTotal").textContent = budget ? money(budget) : "미설정";
  qs("#mtBudgetSpent").textContent = money(spent);
  qs("#mtBudgetRemaining").textContent = budget ? (remaining >= 0 ? money(remaining) : `-${money(Math.abs(remaining))}`) : "-";
  qs("#mtBudgetRemaining").classList.toggle("over", remaining < 0);
  qs("#mtBudgetBar").style.width = `${Math.min(100, Math.max(0, percent))}%`;
  qs("#mtBudgetBar").classList.toggle("over", remaining < 0);
  qs("#mtBudgetCaption").textContent = budget ? `${people}명 기준 1인당 ${money(Math.ceil(budget / people / 100) * 100)} · 현재 ${percent}% 사용 예정` : "총예산을 입력하면 남은 금액을 자동으로 계산해드려요.";
  const timeline = qs("#mtTimeline");
  if (timeline) timeline.innerHTML = (project.itinerary || []).length ? project.itinerary.map((item) => { const when = new Date(item.starts_at); return `<li><time>${when.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false })}</time><span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.place || item.note || "")}</small></span></li>`; }).join("") : `<li><span><strong>아직 등록된 일정이 없습니다.</strong><small>집합부터 귀가까지 한곳에 정리하세요.</small></span></li>`;
  const notice = qs("#mtNoticeList");
  if (notice) notice.innerHTML = (project.notices || []).length ? project.notices.map((item) => `<article class="mt-notice ${item.is_pinned ? "pinned" : ""}">${item.is_pinned ? '<i data-lucide="pin"></i>' : ""}<div><small>${escapeHtml(item.notice_date || String(item.created_at || "").slice(0, 10))}</small><strong>${escapeHtml(item.title || "공지")}</strong><p>${escapeHtml(item.body)}</p></div></article>`).join("") : `<p class="mt-notice muted">아직 공지가 없습니다.</p>`;
}

function renderMyMt() {
  window.motfRefreshOrganizationUI?.();
  const directory = qs("#mtProjectDirectory");
  const workspace = qs("#mtProjectWorkspace");
  const isDetail = state.mtProjectMode === "detail";
  directory.hidden = isDetail;
  workspace.hidden = !isDetail;
  workspace.classList.toggle("readonly", isDetail && state.mtProject.is_owner === false);
  if (!isDetail) {
    mtPages.project = null;
    qsa("[data-mt-directory-filter]").forEach((button) => button.classList.toggle("active", button.dataset.mtDirectoryFilter === state.mtDirectoryFilter));
    renderMtDirectory();
    refreshIcons();
    return;
  }
  renderMtProjectSummary();
  if (mtPages.project !== state.mtProject.id) Object.assign(mtPages, { project: state.mtProject.id, stay: 1, shopping: 1 });
  const candidates = mtCandidateStays();
  const stayPage = mtPageSlice(candidates, mtPages.stay, 6);
  mtPages.stay = stayPage.page;
  const stayItems = (state.mtProject.items || []).filter(item => item.item_kind === "stay" && item.status !== "cancelled");
  const quotes = stayItems.filter(item => item.status === "planned").map(item => item.cost_breakdown).filter(quote => quote?.site_amount != null);
  const budgetNumbers = quotes.reduce((sum, quote) => ({
    site: sum.site + Number(quote.site_amount || 0), onsite: sum.onsite + Number(quote.on_site || 0),
    bbq: sum.bbq + Number(quote.barbecue || 0), missing: sum.missing || quote.barbecue_unknown,
    capacity: Math.max(sum.capacity, Number(quote.capacity_shortfall || 0)), unavailable: sum.unavailable || quote.room_price_unknown,
  }), { site:0, onsite:0, bbq:0, missing:false, capacity:0, unavailable:false });
  const comparison = qs("#mtCandidateComparison");
  if (comparison) {
    comparison.innerHTML = candidates.length ? `
      <label class="mt-bbq-option"><input type="checkbox" data-mt-barbecue ${state.mtProject.include_barbecue ? "checked" : ""} ${state.mtProject.is_owner === false ? "disabled" : ""}> 바비큐 이용료를 숙소 예산에 포함</label>
      ${quotes.length ? `<div class="mt-stay-quote"><strong>숙소 예상 합계 ${money(budgetNumbers.site + budgetNumbers.onsite)}</strong><span>사이트 결제금 ${money(budgetNumbers.site)} · 현장 예상 비용 ${money(budgetNumbers.onsite)}${state.mtProject.include_barbecue ? ` (바비큐 ${money(budgetNumbers.bbq)} 포함)` : ""}</span>${budgetNumbers.missing ? "<small>요금이 등록되지 않은 바비큐는 숙소에 확인해주세요.</small>" : ""}${budgetNumbers.capacity ? `<small>반영한 객실의 최대 수용 인원이 MT 인원보다 ${budgetNumbers.capacity}명 부족합니다.</small>` : ""}${budgetNumbers.unavailable ? "<small>일정이 바뀐 객실은 현재 요금을 확인해주세요. 마지막 확인 금액을 표시합니다.</small>" : ""}</div>` : ""}
      <div class="mt-compare-grid" style="--candidate-count:${stayPage.rows.length}">
        ${stayPage.rows.map((stay, index) => {
          const planned = stayItems.find(item => String(item.reference_id) === String(stay.id));
          const reserved = planned && planned.status !== "planned";
          const quote = planned?.cost_breakdown?.site_amount != null ? planned.cost_breakdown : null;
          const baseTotal = Number(quote?.site_amount ?? stay._estimatedCost?.room_total ?? mtRoomRangeTotal(stay, stay.selectedRoom, state.mtProject));
          return `<article class="mt-candidate-card ${planned ? "selected" : ""}"><div class="mt-candidate-rank">객실 후보 ${stayPage.start + index + 1}</div><img src="${stay.image}" alt="${escapeHtml(stay.name)}"><h3>${escapeHtml(stay.name)}</h3><dl><div><dt>사이트 결제 예상금</dt><dd>${money(baseTotal)}</dd></div><div><dt>기준 / 최대 인원</dt><dd>${stay.selectedRoom?.basePeople || '-'} / ${stay.selectedRoom?.maxPeople || '-'}명</dd></div><div><dt>추가 인원 요금</dt><dd>${stay.selectedRoom?.extraPersonFee ? `1인 ${money(stay.selectedRoom.extraPersonFee)}` : '별도 문의'}</dd></div>${quote ? `<div><dt>현장 예상 비용</dt><dd>${money(quote.on_site || 0)}</dd></div><div><dt>예상 합계</dt><dd><strong>${money(planned.amount)}</strong></dd></div>` : ''}<div><dt>위치</dt><dd>${escapeHtml(stay.distance)}</dd></div></dl><div class="button-row"><button class="ghost-btn" data-stay-id="${stay.businessId}">숙소 상세</button><button class="secondary-btn ${planned ? "active" : ""}" data-use-mt-stay="${stay.id}" ${state.mtProject.is_owner === false || reserved ? "disabled" : ""}><i data-lucide="${planned ? "check" : "wallet-cards"}"></i>${reserved ? "예약 반영됨" : planned ? "예산 반영 취소" : "예산에 반영"}</button><button class="icon-action" data-remove-mt-candidate="${stay.id}" aria-label="후보 삭제"><i data-lucide="x"></i></button></div></article>`;
        }).join("")}
      </div>
      ${mtPageButtons("stay", stayPage)}
      <p class="mt-comparison-note"><i data-lucide="info"></i>추가 인원과 바비큐는 현장 결제 예상금입니다. 실제 이용 조건과 미등록 요금은 숙소에 확인해주세요.</p>` : `<div class="empty-state">아직 담은 객실 후보가 없습니다. 숙소 목록에서 일정에 맞는 객실을 담아보세요.</div>`;
  }
  const shopping = (state.mtProject.items || []).filter((item) => item.item_kind === "shopping" && item.status !== "cancelled");
  const shoppingList = qs("#mtShoppingItems");
  const shoppingPage = mtPageSlice(shopping, mtPages.shopping, 10);
  mtPages.shopping = shoppingPage.page;
  if (shoppingList) shoppingList.innerHTML = shopping.length ? shoppingPage.rows.map((item) => `<article class="mt-shopping-row"><span class="mt-shopping-icon"><i data-lucide="shopping-basket"></i></span><div class="mt-shopping-copy"><strong>${escapeHtml(item.title)}</strong><span>${money(Number(item.amount || 0))} / 개</span></div><div class="mt-quantity-control" role="group" aria-label="${escapeHtml(item.title)} 수량"><button class="icon-button" type="button" data-mt-quantity-delta="-1" data-mt-item="${item.id}" aria-label="수량 줄이기" ${state.mtProject.is_owner === false ? 'disabled' : ''}><i data-lucide="minus"></i></button><output aria-live="polite">${Number(item.quantity || 1)}</output><button class="icon-button" type="button" data-mt-quantity-delta="1" data-mt-item="${item.id}" aria-label="수량 늘리기" ${state.mtProject.is_owner === false ? 'disabled' : ''}><i data-lucide="plus"></i></button></div><strong class="mt-shopping-total">${money(Number(item.amount || 0) * Number(item.quantity || 1))}</strong>${state.mtProject.is_owner === false ? '' : `<button class="icon-action" type="button" data-remove-mt-item="${item.id}" aria-label="장보기 후보 삭제"><i data-lucide="x"></i></button>`}</article>`).join("") + mtPageButtons("shopping", shoppingPage) : `<div class="empty-state compact">상품의 ‘MT 담기’를 눌러 장보기 후보를 모아보세요.</div>`;
  window.motfHomeDesign?.renderMtExtras(state.mtProject);
  refreshIcons();
}

const mtPages = { project: null, stay: 1, shopping: 1 };
function mtPageSlice(rows, requestedPage, size) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(pages, Math.max(1, Number(requestedPage) || 1));
  const start = (page - 1) * size;
  return { rows: rows.slice(start, start + size), page, pages, start };
}
function mtPageButtons(section, result, attr = "data-mt-page") {
  if (result.pages < 2) return "";
  const label = section === "shopping" ? "장보기 후보" : "객실 후보";
  const pages = new Set([1, result.pages, result.page - 1, result.page, result.page + 1]);
  const visible = [...pages].filter(page => page >= 1 && page <= result.pages).sort((a, b) => a - b);
  return `<nav class="stay-pagination" aria-label="${label} 페이지">${visible.map((page, index) => `${index && page > visible[index - 1] + 1 ? '<span aria-hidden="true">…</span>' : ''}<button type="button" ${attr}="${page}" data-page-section="${section}" class="${page === result.page ? "active" : ""}" ${page === result.page ? 'aria-current="page"' : ''}>${page}</button>`).join("")}</nav>`;
}

window.motfApplyMtProject = function applyMtProject(project, candidates = []) {
  if (!project) return;
  state.mtProject = { ...state.mtProject, ...project };
  if (Array.isArray(project.itinerary)) state.mtProject.itinerary = project.itinerary;
  if (Array.isArray(project.notices)) state.mtProject.notices = project.notices;
  if (Array.isArray(candidates)) {
    const mapped = candidates.map((candidate) => {
      const catalogStay = stays.find((stay) => String(stay.id) === String(candidate.business_id));
      const catalogRoom = catalogStay?.rooms?.find((room) => String(room.id) === String(candidate.offering_id));
      const room = catalogRoom || {
        id: candidate.offering_id,
        name: candidate.offering?.name || "객실",
        price: Number(candidate.offering?.price || 0),
        basePeople: Number(candidate.offering?.base_people ?? candidate.offering?.min_people ?? 0),
        maxPeople: Number(candidate.offering?.max_people || 0),
        extraPersonFee: Number(candidate.offering?.extra_person_fee || 0),
        bathroomCount: Number(candidate.offering?.bathroom_count || 0),
        image: candidate.offering?.image_url || candidate.offering?.image_urls?.[0],
      };
      const businessName = candidate.business?.business_name || catalogStay?.name || "숙소";
      return {
        ...(catalogStay || {}),
        id: candidate.offering_id || candidate.id,
        businessId: candidate.business_id,
        offeringId: candidate.offering_id,
        _candidateId: candidate.id,
        _estimatedCost: candidate.estimated_cost || {},
        selectedRoom: room,
        name: `${businessName} · ${room.name}`,
        businessName,
        image: room.image || candidate.business?.cover_image_url || catalogStay?.image || photo("photo-1564013799919-ab600027ffc6"),
        distance: candidate.business?.address || catalogStay?.distance || "위치 확인 필요",
        bathCount: Number(room.bathroomCount ?? candidate.offering?.bathroom_count ?? 0),
        stationDistanceM: candidate.business?.station_distance_m ?? catalogStay?.stationDistanceM,
        detailTags: catalogStay?.detailTags || [],
        rooms: [room],
        images: safeArray(room.images),
        amenities: catalogStay?.amenities || [],
        fees: catalogStay?.fees || [],
        extraFees: catalogStay?.extraFees || [],
        maxPeople: Number(room.maxPeople || mtProjectPeople()),
      };
    }).filter((candidate) => candidate.offeringId);
    state.mtCandidateRecords = mapped;
    state.mtCandidates = mapped.map((item) => String(item.id));
  }
  if (currentRoute() === "myMt") renderMyMt();
  window.dispatchEvent(new CustomEvent('motf:mt-selected', { detail: { project: state.mtProject, candidates: state.mtCandidateRecords } }));
};

window.motfApplyMtProjects = function applyMtProjects(projects = []) {
  state.mtProjects = Array.isArray(projects) ? projects : [];
  if (currentRoute() === "myMt" && state.mtProjectMode === "list") renderMyMt();
  window.dispatchEvent(new CustomEvent('motf:mt-projects-loaded', { detail: { projects: state.mtProjects } }));
};

window.motfIsMtDetail = () => state.mtProjectMode === "detail";
window.motfActiveMtOrganization = () => state.mtProject?.organization_id || null;
window.motfOpenMtProjectWorkspace = async projectId => {
  await window.motfSelectMtProject(projectId);
  state.mtProjectMode = "detail";
  navigate("myMt", {keepMtWorkspace:true});
};

function setDateInputValue(input, value) {
  if (!input) return;
  if (input._flatpickr) {
    input._flatpickr.setDate(value, false);
    return;
  }
  input.value = value;
}

function applyStaySearchField(field, value) {
  if (field === "checkIn") setDateInputValue(qs("#stayCheckInDate"), value);
  if (field === "checkOut") setDateInputValue(qs("#stayCheckOutDate"), value);
  if (field === "region") qs("#stayRegion").value = value;
  if (field === "people") qs("#stayPeople").value = Math.max(DEFAULT_STAY_PEOPLE, Number(value || DEFAULT_STAY_PEOPLE));
  normalizeStaySearchDates();
  if (field === "checkIn" || field === "checkOut") {
    state.stayAvailability.key = "";
    state.stayAvailability.loadingKey = "";
    state.stayAvailability.unavailableOfferingIds = new Set();
    ensureStayAvailability();
  }
}

function renderStaySearchPanel(title = "예약 조건") {
  const values = staySearchValues();
  return `
    <form class="filter-panel stay-context-filter" data-stay-context-search>
      <label>체크인<input type="date" data-stay-search-field="checkIn" value="${values.checkIn}" /></label>
      <label>체크아웃<input type="date" data-stay-search-field="checkOut" value="${values.checkOut}" /></label>
      <label>지역
        <select data-stay-search-field="region">
          ${[DEFAULT_STAY_REGION].map((region) => `<option value="${region}" ${region === values.region ? "selected" : ""}>${region}</option>`).join("")}
        </select>
      </label>
      <label>인원<input type="number" min="10" max="120" data-stay-search-field="people" value="${values.people}" /></label>
      <div class="stay-context-note">
        <strong>${title}</strong>
        <span>${values.checkIn} ~ ${values.checkOut} · ${values.people}명</span>
      </div>
    </form>
  `;
}

function getStoredPendingPayment() {
  try {
    const rawPayment = window.localStorage.getItem(PENDING_PAYMENT_STORAGE_KEY);
    return rawPayment ? JSON.parse(rawPayment) : null;
  } catch {
    return null;
  }
}

function savePendingPayment(payment) {
  window.localStorage.setItem(PENDING_PAYMENT_STORAGE_KEY, JSON.stringify(payment));
}

function clearPendingPayment() {
  window.localStorage.removeItem(PENDING_PAYMENT_STORAGE_KEY);
}

function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "").slice(0, 20);
}

function bankLabel(value = "") {
  const code = String(value || "").trim();
  const upper = code.toUpperCase();
  const labels = {
    WOORI: "우리은행",
    IBK: "IBK기업은행",
    KB: "KB국민은행",
    KOOKMIN: "KB국민은행",
    SHINHAN: "신한은행",
    HANA: "하나은행",
    NH: "NH농협은행",
    NONGHYUP: "NH농협은행",
    KAKAOBANK: "카카오뱅크",
    K_BANK: "케이뱅크",
    TOSS_BANK: "토스뱅크",
    SC: "SC제일은행",
    CITI: "씨티은행",
    DAEGU: "대구은행",
    BUSAN: "부산은행",
    GWANGJU: "광주은행",
    JEONBUK: "전북은행",
    KYONGNAM: "경남은행",
    SAEMAUL: "새마을금고",
    SHINHYUP: "신협",
    SUHYUP: "수협은행",
    POST: "우체국",
  };
  return labels[upper] || code.replace(/_/g, " ");
}

function readableAccount(account = {}) {
  const bank = bankLabel(account.bankName || account.bank || account.bankCode);
  const number = String(account.accountNumber || account.account_number || "").replace(/\s+/g, "");
  const holder = account.holderName || account.accountHolder || account.customerName || "";
  return [bank, number].filter(Boolean).join(" ") + (holder ? ` (예금주 ${holder})` : "");
}

function displayOrderNumber(orderId = "", type = "stay") {
  const shortId = String(orderId || "").replace(/^MOTF-(STAY|MARKET)-/, "").replace(/^M[SEM]-/, "").slice(-8).toUpperCase();
  return `${type === "stay" ? "예약" : type === "extra_charge" ? "추가금" : "주문"}-${shortId || "확인중"}`;
}

function setTossWidgetStatus(message, isError = false) {
  const status = qs("#tossWidgetStatus");
  if (!status) return;
  status.textContent = message;
  status.style.color = isError ? "#b74332" : "#6d7368";
}

function loadTossPaymentsSdk() {
  if (window.TossPayments) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existingScript = document.querySelector('script[src="https://js.tosspayments.com/v2/standard"]');
    if (existingScript) {
      existingScript.addEventListener("load", resolve, { once: true });
      existingScript.addEventListener("error", reject, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://js.tosspayments.com/v2/standard";
    script.async = true;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

async function loadPaymentConfig() {
  const controller = new AbortController();
  window.setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch("/api/payment-config", { cache: "no-store", signal: controller.signal });
    if (!response.headers.get("content-type")?.includes("application/json")) return;
    const data = await response.json();
    if (response.ok && data.ok && ["toss", "nicepay"].includes(data.provider)) {
      TOSS_CLIENT_KEYS.stay = data.tossClientKeys?.stay || data.tossClientKey || TOSS_CLIENT_KEYS.stay;
      window.motfPaymentConfig = data;
      TOSS_CLIENT_KEYS.market = data.tossClientKeys?.market || TOSS_CLIENT_KEYS.market;
    }
    if (response.ok && data.naverMapKeyId) NAVER_MAP_KEY_ID = data.naverMapKeyId;
  } catch (error) {
    console.warn("토스 결제 공개 설정을 불러오지 못했습니다.", error);
  }
}

function renderPayment() {
  const providerLabel = window.motfPaymentConfig?.provider === "nicepay" ? "나이스페이 안전결제" : window.motfPaymentConfig?.provider === "toss" ? "토스페이먼츠 안전결제" : "안전결제";
  qsa("#payment .view-title h1, #payment .view-title .eyebrow").forEach(element => { element.textContent = providerLabel; });
  const payment = state.pendingPayment;
  if (!payment) {
    qs("#paymentSummary").innerHTML = `<div class="empty-state">결제할 내역이 없습니다.</div>`;
    return;
  }
  const exceedsPaymentLimit = Number(payment.amount) > MAX_SINGLE_PAYMENT_AMOUNT
    || Number(payment.originalAmount || payment.amount) > MAX_SINGLE_PAYMENT_AMOUNT;
  routeParents.payment = payment.type === "stay" ? "stays" : payment.type === "extra_charge" ? "myUsage" : "market";
  qs("#paymentSummary").innerHTML = `
    <div class="summary-line"><span>결제 대상</span><strong>${payment.title}</strong></div>
    <div class="summary-line"><span>상품명</span><strong>${payment.itemName}</strong></div>
    ${payment.lines.map(([label, value]) => `<div class="summary-line"><span>${label}</span><strong>${typeof value === "number" ? money(value) : value}</strong></div>`).join("")}
    <div class="summary-line"><span>주문번호</span><strong>${payment.orderId}</strong></div>
    <div class="summary-line total"><span>총 결제 금액</span><strong>${money(payment.amount)}</strong></div>
  `;
  if (exceedsPaymentLimit) {
    const paymentMethods = qs("#tossPaymentMethods");
    if (paymentMethods) paymentMethods.innerHTML = `<div class="empty-state">${PAYMENT_LIMIT_MESSAGE}</div>`;
    const paymentButton = qs("[data-toss-payment]");
    if (paymentButton) paymentButton.disabled = true;
    setTossWidgetStatus(PAYMENT_LIMIT_MESSAGE, true);
  } else {
    renderTossWidgets(payment);
  }
  refreshIcons();
}

function setPaymentResult(status) {
  const payment = state.pendingPayment;
  if (!payment) {
    toast("결제할 내역이 없습니다.");
    return;
  }

  const resultText = {
    success: {
      eyebrow: "결제 완료",
      title: payment.type === "stay" ? "숙소 예약 요청이 접수되었습니다" : "MT 장보기 주문이 접수되었습니다",
      text: payment.type === "stay"
        ? "사장님이 예약 가능 여부를 확인한 뒤 확정합니다. 취소되면 전액 환불이 자동으로 접수됩니다."
        : "사장님이 주문 가능 여부를 확인한 뒤 확정합니다. 취소되면 전액 환불이 자동으로 접수됩니다.",
      icon: "check",
      className: "",
    },
    fail: {
      eyebrow: "결제 실패",
      title: "결제가 완료되지 않았습니다",
      text: "카드 한도, 인증 실패, 네트워크 문제처럼 결제가 실패한 상황을 보여주는 화면입니다.",
      icon: "x",
      className: "fail",
    },
    cancel: {
      eyebrow: "결제 취소",
      title: "결제를 취소했습니다",
      text: "결제창이 닫혔습니다. 필요할 때 다시 결제를 진행해주세요.",
      icon: "rotate-ccw",
      className: "cancel",
    },
  }[status];

  state.paymentResult = {
    ...resultText,
    status,
    type: payment.type,
    orderId: payment.orderId,
    itemName: payment.itemName,
    amount: payment.amount,
    ...(payment.type === "market" ? { pickupDate: payment.pickupDate, pickupTime: payment.pickupTime, storeName: payment.storeName } : {}),
    backRoute: paymentBackRoute(),
  };
  routeParents.paymentResult = payment.type === "stay" ? "stays" : payment.type === "extra_charge" ? "myUsage" : "market";

  if (status === "success") {
    state.pendingPayment = null;
    clearPendingPayment();
  }

  navigate("paymentResult");
}

function renderPaymentResult() {
  const result = state.paymentResult;
  if (!result) return;
  routeParents.paymentResult = result.type === "stay" ? "stays" : result.type === "extra_charge" ? "myUsage" : "market";
  const icon = qs("#paymentResultIcon");
  icon.className = `complete-icon ${result.className}`;
  icon.innerHTML = `<i data-lucide="${result.icon}"></i>`;
  qs("#paymentResultEyebrow").textContent = result.eyebrow;
  qs("#paymentResultTitle").textContent = result.title;
  qs("#paymentResultText").textContent = result.text;
  const account = result.virtualAccount || {};
  const bankName = bankLabel(account.bankName || account.bank || account.bankCode);
  const accountNumber = String(account.accountNumber || account.account_number || "").replace(/\s+/g, "");
  const holderName = account.holderName || account.accountHolder || account.customerName || "";
  const accountText = result.virtualAccount ? readableAccount(result.virtualAccount) : "";
  const dueDate = result.virtualAccount?.dueDate || result.virtualAccount?.accountExpiry?.dueDate;
  const virtualAccountRows = accountText ? `
    <div class="result-account-box">
      <div class="result-account-head">
        <span>입금 계좌</span>
        ${dueDate ? `<em>${formatDateTime(dueDate)}까지</em>` : ""}
      </div>
      <div class="result-account-bank">${escapeHtml(bankName || "은행 확인중")}</div>
      <div class="result-account-number">
        <strong>${escapeHtml(accountNumber || accountText)}</strong>
        ${accountNumber ? `<button type="button" data-copy-account="${escapeHtml(accountNumber)}">복사</button>` : ""}
      </div>
      ${holderName ? `<p>예금주 ${escapeHtml(holderName)}</p>` : ""}
    </div>
  ` : "";
  const stayRelated = result.type === "stay" || result.type === "extra_charge";
  const stayRows = stayRelated ? [
    `<div class="result-detail-row highlight"><span>${result.type === "extra_charge" ? "추가금 상태" : "예약 상태"}</span><strong>${result.status === "virtual_account_issued" ? "입금 확인 대기" : result.status === "success" ? (result.type === "extra_charge" ? "입금 확인 완료" : "예약 요청 접수") : "확인 필요"}</strong></div>`,
    result.date || result.checkOutDate
      ? `<div class="result-detail-row"><span>예약 일정</span><strong>${[result.date, result.checkOutDate].filter(Boolean).join(" ~ ")}</strong></div>` : "",
    result.stayName || result.roomName
      ? `<div class="result-detail-row"><span>예약 장소</span><strong>${[result.stayName, result.roomName].filter(Boolean).join(" · ")}</strong></div>` : "",
    result.location
      ? `<div class="result-detail-row"><span>위치 안내</span><strong>${result.location}</strong></div>` : "",
    result.people
      ? `<div class="result-detail-row"><span>예약 인원</span><strong>${result.people}명</strong></div>` : "",
  ].join("") : [
    `<div class="result-detail-row highlight"><span>주문 상태</span><strong>${result.status === "virtual_account_issued" ? "주문 요청 완료 · 입금 확인 대기" : result.status === "success" ? "주문 요청 접수" : "확인 필요"}</strong></div>`,
    result.pickupDate || result.pickupTime
      ? `<div class="result-detail-row"><span>수령 일시</span><strong>${escapeHtml(formatMarketPickup(result.pickupDate, result.pickupTime))}</strong></div>` : "",
    result.storeName
      ? `<div class="result-detail-row"><span>수령 장소</span><strong>${result.storeName}</strong></div>` : "",
  ].join("");
  const guideRows = result.status === "virtual_account_issued" ? `
    <div class="result-next-steps">
      <div><span>1</span><strong>입금</strong></div>
      <div><span>2</span><strong>사장님 확인</strong></div>
      <div><span>3</span><strong>확정 안내</strong></div>
    </div>
  ` : "";
  const extraRows = [
    virtualAccountRows,
    guideRows,
    stayRows,
    result.errorCode ? `<div class="result-detail-row"><span>오류 코드</span><strong>${result.errorCode}</strong></div>` : "",
  ].join("");
  qs("#paymentResultDetails").innerHTML = `
    <div class="result-detail-row"><span>${result.type === "stay" ? "예약번호" : result.type === "extra_charge" ? "추가금 번호" : "주문번호"}</span><strong>${displayOrderNumber(result.orderId, result.type)}</strong></div>
    <div class="result-detail-row"><span>상품명</span><strong>${result.itemName}</strong></div>
    <div class="result-detail-row"><span>금액</span><strong>${money(result.amount)}</strong></div>
    ${extraRows}
  `;
  let primaryAction = "";
  if (result.status === "confirming") {
    primaryAction = `<button class="primary-btn" type="button" disabled><i data-lucide="loader-circle"></i>서버 확인 중</button>`;
  } else if (result.status === "virtual_account_issued" || result.status === "review") {
    primaryAction = `<button class="primary-btn" data-route="mypage"><i data-lucide="user-round"></i>${result.type === "market" ? "주문 내역 확인" : "예약 요청 확인"}</button>`;
  } else if (result.status !== "success") {
    primaryAction = `<button class="primary-btn" data-route="${result.backRoute}"><i data-lucide="credit-card"></i>다시 결제하기</button>`;
  }
  qs("#paymentResultActions").innerHTML = `
    ${primaryAction}
    <button class="secondary-btn" data-route="chat"><i data-lucide="message-circle"></i>채팅 문의</button>
    <button class="ghost-btn" data-route="${paymentHomeRoute()}"><i data-lucide="home"></i>목록으로</button>
  `;
  refreshIcons();
}

function renderOrderEstimate() {
  const peopleInput = qs("#recommendPeople");
  const people = Math.max(1, Math.min(Number(peopleInput.max), Math.trunc(Number(peopleInput.value)) || 1));
  const drinkersInput = qs("#recommendDrinkers");
  drinkersInput.max = people;
  const drinkers = drinkersInput.value === "" ? people : Math.max(0, Math.min(people, Math.trunc(Number(drinkersInput.value))));
  const style = qs("#mealStyle").value;
  const [meat, alcohol, snacks, water, softDrinks] = style === "light" ? [200, .5, .3, .5, .5]
    : style === "heavy" ? [400, 2, .6, 1, 1.5] : [300, 1, .45, .75, 1];
  const rows = [
    ["고기", `${(people * meat / 1000).toLocaleString("ko-KR")}kg`],
    ["소주", `360mL ${Math.ceil(drinkers * alcohol)}병`],
    ["맥주", `500mL ${Math.ceil(drinkers * alcohol)}병`],
    ["과자", `60g ${Math.ceil(people * snacks)}봉`],
    ["생수", `2L ${Math.ceil(people * water / 2)}병`],
    ["음료", `355mL ${Math.ceil(people * softDrinks)}캔`],
    ["일회용품", `접시·젓가락 각 ${people}개, 컵 ${people * 2}개`],
    ["정리용품", `냅킨 ${people * 2}장, 쓰레기봉투 ${Math.ceil(people / 10)}장`],
  ];
  qs("#recommendResult").innerHTML = rows.map(([name, amount]) => `<div class="recommend-row"><span>${name}</span><strong>${amount}</strong></div>`).join("");
}

function renderCommunity() {
  if (window.motfCommunityDesign) return window.motfCommunityDesign.render();
  renderOrderEstimate();
  qs("#activityList").innerHTML = activities
    .slice(0, 3)
    .map(
      (activity) => `
      <button class="mini-card interactive-card" type="button" data-activity-id="${activity.id}">
        <h3>${escapeHtml(activity.title)}</h3>
        <p>${activity.people} · ${activity.time}</p>
        <div class="activity-preview-details">
          <span class="activity-preview-line"><i data-lucide="sparkles"></i>${escapeHtml(activity.note)}</span>
          <span class="activity-preview-line"><i data-lucide="paperclip"></i>${activity.media}</span>
        </div>
        <span class="reaction-line" data-reaction-key="activity:${escapeHtml(activity.id)}"><i data-lucide="heart"></i><span data-reaction-count>${reactionSummary("activity", activity.id).likes}</span> <i data-lucide="message-circle"></i>${activity.comments.length}</span>
      </button>
    `
    )
    .join("");
  qs("#communityBoards").innerHTML = launchCommunityBoards()
    .map(
      (board) => `
      <button class="board-card" type="button" data-board-id="${board.id}">
        <div>
          <h3>${board.title}</h3>
          <p>${board.description}</p>
        </div>
        <ul>
          ${board.posts
            .slice(0, 3)
            .map((post) => `<li>${escapeHtml(post.title)}<span data-reaction-key="post:${escapeHtml(post.id)}">공감 <span data-reaction-count>${reactionSummary("post", post.id).likes}</span> · 댓글 ${post.comments.length}</span></li>`)
            .join("")}
        </ul>
      </button>
    `
    )
    .join("");
  refreshIcons();
}

function renderRecreation() {
  qs("#activityDirectory").innerHTML = activities.length
    ? activities
        .map(
          (activity) => `
        <article class="activity-card">
          <div class="activity-card-head">
            <div>
              <h3>${escapeHtml(activity.title)}</h3>
              <p class="activity-note">${escapeHtml(activity.note)}</p>
            </div>
            <span class="pill">${activity.time}</span>
          </div>
          <div class="detail-meta activity-card-meta">
            <span class="pill">${activity.people}</span>
            <span class="pill">${activity.space === "indoor" ? "실내" : activity.space === "outdoor" ? "야외" : "공간 무관"}</span>
            <span class="pill">${activity.mood === "icebreak" ? "아이스브레이킹" : activity.mood === "team" ? "팀전" : "개인전"}</span>
          </div>
          <div class="activity-card-footer">
            <div class="card-reactions">
              ${reactionButton("activity", activity.id, true)}
              <span class="activity-comment-count"><i data-lucide="message-circle"></i>${activity.comments.length}</span>
            </div>
            <button class="ghost-btn activity-details-button" type="button" data-activity-id="${escapeHtml(activity.id)}" aria-label="${escapeHtml(activity.title)} 자세히 보기">자세히 보기 <i data-lucide="chevron-right"></i></button>
          </div>
        </article>
      `
        )
        .join("")
    : `<div class="empty-state">등록된 레크레이션이 없습니다.</div>`;
  refreshIcons();
}

function activeBoard() {
  return launchCommunityBoards().find((board) => board.id === state.activeBoardId) || launchCommunityBoards()[0];
}

function activeActivity() {
  return activities.find((activity) => activity.id === state.activeActivityId) || activities[0];
}

function activePost() {
  const board = activeBoard();
  return board.posts.find((post) => post.id === state.activePostId) || board.posts[0];
}

function communityActorId() {
  return window.motfCurrentUserId || "guest";
}

function relativeTime(value) {
  if (!value) return "시간 정보 없음";
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "방금 전";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}분 전`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}시간 전`;
  return new Date(value).toLocaleDateString("ko-KR");
}

function renderAnonymousComments(comments, authorId = "") {
  const normalized = comments.map((item, index) => typeof item === "string" ? { body: item, userId: `seed-${index}`, createdAt: null } : item);
  const aliases = new Map();
  normalized.forEach((item) => { if (!aliases.has(item.userId)) aliases.set(item.userId, aliases.size + 1); });
  return normalized.map((item) => {
    const isAuthor = authorId && item.userId === authorId;
    const alias = isAuthor ? "익명(작성자)" : `익명${aliases.get(item.userId)}`;
    const replyAlias = item.replyTo ? `@익명${aliases.get(item.replyTo) || ""}` : "";
    return `<div class="comment-item ${isAuthor ? "post-author-comment" : ""}"><div class="comment-author-line"><strong>${alias}</strong><span>${relativeTime(item.createdAt)}</span></div><span>${replyAlias ? `<b>${replyAlias}</b> ` : ""}${escapeHtml(item.body)}</span><button type="button" class="comment-reply-button" data-reply-comment="${escapeHtml(item.userId)}" data-reply-comment-id="${escapeHtml(item.id || "")}" data-reply-alias="${alias}">답글</button></div>`;
  }).join("");
}

const communityReactions = new Map();
const reactionVersions = new Map();
const pendingReactions = new Set();
let reactionVersion = 0;
const reactionKey = (kind, id) => `${kind}:${id}`;
const reactionSummary = (kind, id) => communityReactions.get(reactionKey(kind, id)) || { likes:0, liked:false };
const validReactionId = id => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

function syncReactionWidgets(kind, id) {
  const key = reactionKey(kind, id);
  const summary = reactionSummary(kind, id);
  qsa(`[data-reaction-key="${key}"]`).forEach(widget => {
    const count = widget.querySelector("[data-reaction-count]");
    if (count) count.textContent = summary.likes;
    if (widget.tagName === "BUTTON") {
      widget.disabled = pendingReactions.has(key);
      widget.classList.toggle("is-liked", summary.liked);
      widget.setAttribute("aria-pressed", String(summary.liked));
      widget.setAttribute("aria-label", `공감 ${summary.likes}개`);
    }
  });
}

async function loadCommunityReactions(kind, ids) {
  const client = window.motfSupabase;
  if (!client) return;
  const actor = window.motfCurrentUserId;
  const targets = [...new Set(ids)].filter(id => validReactionId(id) && !pendingReactions.has(reactionKey(kind, id)));
  for (let start = 0; start < targets.length; start += 200) {
    const batch = targets.slice(start, start + 200);
    const version = ++reactionVersion;
    batch.forEach(id => reactionVersions.set(reactionKey(kind, id), version));
    try {
      const { data, error } = await client.rpc("get_community_reactions", { target_kind:kind, target_ids:batch });
      if (error) throw error;
      if (actor !== window.motfCurrentUserId) return;
      for (const item of data || []) {
        const key = reactionKey(kind, item.item_id);
        if (reactionVersions.get(key) !== version || pendingReactions.has(key)) continue;
        communityReactions.set(key, { likes:Number(item.likes), liked:Boolean(item.liked) });
        syncReactionWidgets(kind, item.item_id);
      }
    } catch (error) { console.warn("공감 상태를 불러오지 못했습니다.", error); }
  }
}
window.motfLoadCommunityReactions = loadCommunityReactions;

function reactionButton(kind, id, compact = false) {
  const { liked, likes } = reactionSummary(kind, id);
  const key = reactionKey(kind, id);
  return `<button class="${compact ? "activity-reaction-button" : "secondary-btn"}${liked ? " is-liked" : ""}" type="button" data-like-${kind}="${escapeHtml(id)}" data-reaction-key="${escapeHtml(key)}" aria-pressed="${liked}" aria-label="공감 ${likes}개" ${pendingReactions.has(key) ? "disabled" : ""}><i data-lucide="heart"></i>${compact ? "" : "공감 "}<span data-reaction-count>${likes}</span></button>`;
}

async function setCommunityReaction(kind, id) {
  if (!validReactionId(id) || !window.motfCurrentUserId || !window.motfSupabase) return;
  const key = reactionKey(kind, id);
  if (pendingReactions.has(key)) return;
  const actor = window.motfCurrentUserId;
  reactionVersions.set(key, ++reactionVersion);
  pendingReactions.add(key);
  syncReactionWidgets(kind, id);
  try {
    let previous = communityReactions.get(key);
    if (!previous) {
      const snapshot = await window.motfSupabase.rpc("get_community_reactions", { target_kind:kind, target_ids:[id] });
      if (snapshot.error) throw snapshot.error;
      previous = snapshot.data?.[0];
      if (!previous || actor !== window.motfCurrentUserId) return;
    }
    const { data, error } = await window.motfSupabase.rpc("set_community_reaction", {
      target_kind:kind, target_id:id, enabled:!previous.liked,
    });
    const saved = data?.[0];
    if (error || saved?.item_id !== id) throw error || new Error("공감 저장을 확인하지 못했습니다.");
    if (actor === window.motfCurrentUserId) communityReactions.set(key, { likes:Number(saved.likes), liked:Boolean(saved.liked) });
  } catch (error) {
    console.warn(error);
    toast("공감을 저장하지 못했어요. 잠시 후 다시 시도해주세요.");
  } finally {
    reactionVersions.set(key, ++reactionVersion);
    pendingReactions.delete(key);
    syncReactionWidgets(kind, id);
  }
}

const writableCommunityBoards = new Set(["market-share", "match", "field-info"]);

function closeBoardComposer(reset = false) {
  const form = qs("#boardWriteForm");
  if (reset) form.reset();
  form.hidden = true;
  form.classList.remove("full-page-compose", "compose-open");
  delete form.dataset.composeBoard;
  qs("#boardDetail").classList.remove("compose-mode");
}

window.motfOpenBoardComposer = function openBoardComposer(boardId = activeBoard().id) {
  if (!writableCommunityBoards.has(boardId)) return;
  const changed = activeBoard().id !== boardId;
  state.activeBoardId = boardId;
  if (currentRoute() !== "boardDetail") navigate("boardDetail");
  else if (changed) renderBoardDetail();
  const form = qs("#boardWriteForm");
  if (form.hidden) qs("#boardPostBoard").value = boardId;
  form.dataset.composeBoard = boardId;
  qs("#boardDetail").classList.add("compose-mode");
  form.hidden = false;
  form.classList.add("full-page-compose", "compose-open");
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  if (!matchMedia("(pointer:coarse)").matches) qs("#boardPostTitle").focus({ preventScroll:true });
};

function renderBoardDetail() {
  const board = activeBoard();
  const writePanel = qs("#boardWriteForm");
  const composing = !writePanel.hidden && writePanel.dataset.composeBoard === board.id;
  if (!composing) {
    closeBoardComposer(true);
    qs("#boardPostBoard").value = board.id;
  }
  qs("#boardDetailHeader").innerHTML = `
    <div>
      <h1>${board.title}</h1>
      <p>${board.description}</p>
    </div>
    ${writableCommunityBoards.has(board.id) ? '<button class="primary-btn board-compose-button" type="button" data-community-write><i data-lucide="square-pen"></i>글쓰기</button>' : ""}
  `;
  qs("#boardPostList").innerHTML = board.posts.length ? board.posts
    .map(
      (post) => `
      <button class="anonymous-post interactive-card" type="button" data-post-id="${post.id}">
        <div class="post-topline">
          <strong class="${post.authorName === "운영팀" ? "community-operator-badge" : ""}">${post.authorName === "운영팀" ? "운영팀" : "익명"}</strong>
          <span>${relativeTime(post.createdAt)}</span>
        </div>
        <h3>${escapeHtml(post.title)}</h3>
        <p>${escapeHtml(post.body)}</p>
        <div class="post-actions">
          ${post.media ? `<span class="pill"><i data-lucide="image"></i>${post.media}</span>` : ""}
          <span class="reaction-line" data-reaction-key="post:${escapeHtml(post.id)}"><i data-lucide="heart"></i><span data-reaction-count>${reactionSummary("post", post.id).likes}</span> <i data-lucide="message-square"></i>${post.comments.length}</span>
        </div>
      </button>
    `
    )
    .join("") : '<div class="empty-state"><strong>아직 등록된 글이 없습니다.</strong><span>첫 글을 작성해 현장 정보를 나눠보세요.</span></div>';
  const header = qs("#boardDetailHeader");
  if (writePanel && header) {
    const headerHeight = Math.ceil(header.getBoundingClientRect().height);
    writePanel.style.marginTop = window.matchMedia("(max-width: 1080px)").matches ? "0px" : `${headerHeight + 22}px`;
  }
  refreshIcons();
}

function marketRecommendedSets(store) {
  return Array.isArray(store?.recommendedSets) ? store.recommendedSets : [];
}

function ensureMarketBundleProducts(store) {
  if (!store) return [];
  const existing = store.products.filter((product) => product.isBundle);
  if (existing.length) return existing;

  const bundles = marketRecommendedSets(store).map((set, index) => ({
    id: `motf-bundle-${store.id}-${index + 1}`,
    category: "MT 세트",
    name: set.name,
    unit: set.people || "단체 구성",
    price: Number(set.price || 0),
    origin: `${store.name} 추천 구성`,
    image: set.image || marketBundleImages[index % marketBundleImages.length],
    detail: `${set.description} 필요한 품목을 한 번에 준비할 수 있도록 묶은 moTF 전용 할인가 패키지입니다.`,
    detailSections: {
      storage: "구성 상품별 표기와 마트 안내에 따라 보관해주세요.",
      sellerNote: "구성 상품의 재고 상황에 따라 동일 가격대의 유사 상품으로 대체될 수 있습니다.",
    },
    isBundle: true,
    bundleProductIds: set.productIds || [],
  }));
  store.products = [...bundles, ...store.products];
  return bundles;
}

function renderActivityDetail() {
  const activity = activeActivity();
  if (!activity) {
    qs("#activityDetailContent").innerHTML = '<div class="empty-state">레크레이션 정보를 찾을 수 없습니다.</div>';
    qs("#activityCommentList").innerHTML = "";
    return;
  }
  const { cover, attachmentImages = [], exampleImages = [], exampleQuestions } = activity;
  const otherFiles = (activity.mediaUrls || []).filter(url => recreationMediaKind(url) !== "image" && url !== activity.exampleVideoUrl);
  const gallery = (urls, label) => `<div class="activity-attachment-gallery">${urls.map((url, index) => `
    <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(url)}" alt="${label} ${index + 1}" loading="lazy"></a>`).join("")}</div>`;
  qs("#activityDetailContent").innerHTML = `
    ${cover
      ? `<a class="activity-attachment-cover" href="${escapeHtml(cover)}" target="_blank" rel="noopener noreferrer"><img class="post-detail-media" src="${escapeHtml(cover)}" alt="${escapeHtml(activity.title)} 첨부 사진 1" /></a>`
      : `<img class="post-detail-media" src="${escapeHtml(activity.image)}" alt="${escapeHtml(activity.title)}" />`}
    <div class="post-detail-body">
      <h1>${escapeHtml(activity.title)}</h1>
      <p class="activity-detail-description">${escapeHtml(activity.detail)}</p>
      <div class="detail-meta activity-detail-meta">
        <span class="pill">${activity.people}</span>
        <span class="pill">${activity.time}</span>
        <span class="pill">${activity.space === "indoor" ? "실내" : activity.space === "outdoor" ? "야외" : "공간 무관"}</span>
      </div>
      ${exampleQuestions || exampleImages.length ? `<section class="activity-example-section">
        <h2>예시 문제</h2>
        ${exampleQuestions ? `<p>${escapeHtml(exampleQuestions)}</p>` : ""}
        ${exampleImages.length ? gallery(exampleImages, "예시 문제 사진") : ""}
      </section>` : ""}
      ${attachmentImages.length ? `<section class="activity-example-section"><h2>첨부 사진</h2>${gallery(attachmentImages, "첨부 사진")}</section>` : ""}
      <div class="activity-resource-links">
        ${activity.exampleVideoUrl ? `<a class="media-chip activity-media-chip" href="${escapeHtml(activity.exampleVideoUrl)}" target="_blank" rel="noopener noreferrer"><i data-lucide="play-circle"></i>예시 영상 보기</a>` : '<button class="media-chip activity-media-chip" type="button" data-unavailable-resource="등록된 예시 영상이 없습니다."><i data-lucide="play-circle"></i>예시 영상 없음</button>'}
        ${activity.scriptFileUrl ? `<a class="media-chip activity-media-chip" href="${escapeHtml(activity.scriptFileUrl)}" target="_blank" rel="noopener noreferrer"><i data-lucide="file-down"></i>진행 대본 받기</a>` : activity.scriptExample ? '<button class="media-chip activity-media-chip" type="button" data-download-activity-script><i data-lucide="file-down"></i>진행 대본 받기</button>' : '<button class="media-chip activity-media-chip" type="button" data-unavailable-resource="등록된 진행 대본이 없습니다."><i data-lucide="file-down"></i>진행 대본 없음</button>'}
        ${otherFiles.map((url, index) => `<a class="media-chip activity-media-chip" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"><i data-lucide="paperclip"></i>첨부 자료 ${index + 1}</a>`).join("")}
      </div>
      <div class="post-actions">
        ${reactionButton("activity", activity.id)}
        <button class="ghost-btn" type="button" data-focus-activity-comment><i data-lucide="message-square"></i>댓글 ${activity.comments.length}</button>
      </div>
    </div>
  `;
  qs("#activityCommentList").innerHTML = renderAnonymousComments(activity.comments);
  refreshIcons();
}

function ownsEditableBoardPost(board, post) {
  const userId = window.motfCurrentUserId;
  return Boolean(post && userId && post.authorId === userId && writableCommunityBoards.has(board.id));
}

function openCommunityPostEditor(board, post) {
  const userId = window.motfCurrentUserId;
  if (!ownsEditableBoardPost(board, post) || post.comments.length || qs("#communityPostEditor")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "communityPostEditor";
  dialog.className = "motf-dialog";
  dialog.setAttribute("aria-labelledby", "communityPostEditorTitle");
  dialog.innerHTML = `
    <form>
      <h2 id="communityPostEditorTitle">게시글 수정</h2>
      <label>제목<input name="title" maxlength="100" required></label>
      <label>내용<textarea name="body" rows="8" maxlength="10000" required></textarea></label>
      <p class="muted" role="alert" hidden></p>
      <div class="modal-actions">
        <button class="secondary-btn" type="button" data-close-motf-dialog>취소</button>
        <button class="primary-btn" type="submit">저장</button>
      </div>
    </form>`;
  const form = dialog.querySelector("form");
  const { title, body } = form.elements;
  const buttons = form.querySelectorAll("button");
  const submit = form.querySelector('[type="submit"]');
  const message = form.querySelector('[role="alert"]');
  title.value = post.title;
  body.value = post.body;
  dialog.addEventListener("close", () => dialog.remove(), { once:true });
  dialog.addEventListener("cancel", event => { if (submit.disabled) event.preventDefault(); });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled || userId !== window.motfCurrentUserId) return;
    const nextTitle = title.value.trim();
    const nextBody = body.value.trim();
    message.hidden = true;
    if (!nextTitle || !nextBody) {
      message.textContent = "제목과 내용을 입력해주세요.";
      message.hidden = false;
      return;
    }
    buttons.forEach(button => { button.disabled = true; });
    try {
      if (!window.motfSupabase) throw new Error("서버 연결을 확인한 뒤 다시 시도해주세요.");
      const { error } = await window.motfSupabase.rpc("manage_my_community_item", {
        item_type:"post", item_id:post.id, operation:"edit", new_title:nextTitle, new_body:nextBody,
      });
      if (error) throw error;
      if (userId !== window.motfCurrentUserId) return dialog.close();
      const updated = board.posts.find(item => item.id === post.id);
      if (updated) Object.assign(updated, { title:nextTitle, body:nextBody });
      dialog.close();
      if (currentRoute() === "postDetail" && activePost()?.id === post.id) {
        renderPostDetail();
        qs("[data-edit-community-post]")?.focus({ preventScroll:true });
      }
      void window.motfReloadDesktopCommunity?.();
      toast("게시글을 수정했어요.");
    } catch (error) {
      message.textContent = error.message || "게시글을 수정하지 못했어요. 다시 시도해주세요.";
      message.hidden = false;
    } finally {
      buttons.forEach(button => { button.disabled = false; });
    }
  });
  document.body.append(dialog);
  dialog.showModal();
}

function renderPostDetail() {
  const board = activeBoard();
  const post = activePost();
  if (!post) {
    qs("#postDetailContent").innerHTML = '<div class="empty-state">게시글을 찾을 수 없습니다.</div>';
    qs("#postCommentList").innerHTML = "";
    return;
  }
  const owned = ownsEditableBoardPost(board, post);
  const hasComments = post.comments.length > 0;
  qs("#postDetailContent").innerHTML = `
    <div class="post-detail-body">
      ${board.id === "together" ? `<a class="text-button page-back" href="/community?section=together&amp;gathering=${encodeURIComponent(post.id)}"><i data-lucide="arrow-left"></i>모집글로 돌아가기</a>` : ""}
      <p class="eyebrow">${board.title}</p>
      <div class="post-detail-author"><strong class="${post.authorName === "운영팀" ? "community-operator-badge" : ""}">${post.authorName === "운영팀" ? "운영팀" : "익명"}</strong><span>${relativeTime(post.createdAt)}</span></div>
      <h1>${escapeHtml(post.title)}</h1>
      <p>${escapeHtml(post.body)}</p>
      ${post.media ? `<div class="post-media-placeholder"><i data-lucide="image"></i>${post.media} 첨부 영역</div>` : ""}
      <div class="post-actions">
        ${reactionButton("post", post.id)}
        <button class="ghost-btn" type="button" data-focus-post-comment><i data-lucide="message-square"></i>댓글 ${post.comments.length}</button>
        ${owned ? `<button class="ghost-btn" type="button" data-edit-community-post ${hasComments ? 'disabled aria-describedby="postEditRestriction"' : ''}><i data-lucide="pencil"></i>수정</button>` : ""}
      </div>
      ${owned && hasComments ? '<small class="muted" id="postEditRestriction">댓글이 달린 글은 수정할 수 없어요.</small>' : ""}
      ${board.id === "together" ? '<p class="record-privacy-note">이 댓글은 공개됩니다. 전화번호나 계좌번호는 적지 말아주세요.</p>' : ""}
    </div>
  `;
  qs("#postCommentList").innerHTML = renderAnonymousComments(post.comments, post.authorId);
  refreshIcons();
}

function renderChat() {
  if (!state.chats.length) {
    window.motfRenderChatContactNotice?.(null);
    qs("#chatList").innerHTML = `<div class="empty-state">아직 시작한 대화가 없습니다.</div>`;
    qs("#chatRoomHeader").innerHTML = `<h2>채팅</h2><p class="muted">숙소 또는 장보기 제휴처에 문의를 시작해보세요.</p>`;
    qs("#chatMessages").innerHTML = `<div class="empty-state">대화를 선택하면 메시지가 표시됩니다.</div>`;
    refreshIcons();
    return;
  }
  qs("#chatList").innerHTML = state.chats
    .map(
      (thread) => {
        const business = [...stays, ...stores].find((item) => item.name === thread.title);
        return `
      <button class="chat-thread ${thread.id === state.activeChatId ? "active" : ""} ${thread.isSupport ? "support-thread" : ""}" data-chat-id="${thread.id}">
        ${thread.isSupport ? '<span class="chat-avatar support"><i data-lucide="headphones"></i></span>' : (thread.image || business?.image) ? `<img src="${thread.image || business.image}" alt="" />` : '<span class="chat-avatar"><i data-lucide="user-round"></i></span>'}
        <span class="chat-thread-copy"><strong>${escapeHtml(thread.title)}${thread.isSupport ? '<b class="pinned-label">고정</b>' : ''}</strong><small>${escapeHtml(thread.address || business?.distance || business?.region || thread.subtitle)}</small><span>${escapeHtml(thread.subtitle)}</span></span>
      </button>
    `; }
    )
    .join("");
  const thread = state.chats.find((item) => item.id === state.activeChatId) || state.chats[0];
  const chatBusiness = [...stays, ...stores].find((item) => item.name === thread.title);
  qs("#chatRoomHeader").innerHTML = `
    ${thread.isSupport ? '<span class="chat-avatar support"><i data-lucide="headphones"></i></span>' : (thread.image || chatBusiness?.image) ? `<img src="${thread.image || chatBusiness.image}" alt="" />` : ""}
    <div><h2>${escapeHtml(thread.title)}</h2><p class="muted">${escapeHtml(thread.address || chatBusiness?.distance || chatBusiness?.region || (thread.isSupport ? "서비스 이용·예약·결제 문의" : thread.subtitle))}</p>${thread.phone || chatBusiness?.phone || thread.isSupport ? `<a class="business-phone" href="tel:${String(thread.phone || chatBusiness?.phone || '01033572537').replace(/[^0-9+]/g,'')}"><i data-lucide="phone"></i>전화 문의 ${escapeHtml(thread.phone || chatBusiness?.phone || '010-3357-2537')}</a>` : ''}</div>
  `;
  window.motfRenderChatContactNotice?.(thread);
  qs("#chatMessages").innerHTML = thread.messages
    .map(
      (message) => `
      <div class="message-row ${message.from}">
        <div class="bubble ${message.from}">
          ${message.senderName || message.createdAt ? `<small class="chat-message-meta">${message.senderName ? escapeHtml(message.senderName) + " · " : ""}${message.createdAt ? escapeHtml(new Date(message.createdAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })) : ""}</small>` : ""}
          ${message.text ? `<span>${escapeHtml(message.text)}</span>` : ""}
          ${message.attachments?.length ? `<div class="attachment-list">${message.attachments.map((name) => `<span class="attachment-chip"><i data-lucide="paperclip"></i>${escapeHtml(name)}</span>`).join("")}</div>` : ""}
        </div>
        <span class="read-status">${message.read ? "읽음" : "안읽음"}</span>
      </div>
    `
    )
    .join("");
  refreshIcons();
}

window.motfApplyChats = function applyChats(chats, activeChatId) {
  state.chats = Array.isArray(chats) ? chats : [];
  state.activeChatId = activeChatId || state.activeChatId || state.chats[0]?.id || "";
  if (!state.chats.some((item) => item.id === state.activeChatId)) state.activeChatId = state.chats[0]?.id || "";
  if (currentRoute() === "chat") renderChat();
};

window.motfGetActiveChatId = () => state.activeChatId;
window.motfGetActiveCommunityPost = () => ({ boardId: state.activeBoardId, post: activePost() });
window.motfAppendCommunityComment = (comment) => { activePost().comments.push(comment); renderPostDetail(); };
window.motfFindBusinessByName = (name) => [...stays, ...stores].find((item) => item.name === escapeHtml(name)) || null;
window.motfNavigate = navigate;
window.navigate = navigate;
window.currentRoute = currentRoute;
window.toast = toast;
window.motfGetUsageSnapshot = () => ({
  reservations: state.reservations.map((item) => ({ ...item })),
  orders: state.orders.map((item) => ({ ...item })),
});

function renderMypage() {
  const reservationList = qs("#reservationList");
  const orderList = qs("#orderList");
  if (!reservationList || !orderList) {
    refreshIcons();
    return;
  }
  reservationList.innerHTML = state.reservations.length
    ? state.reservations.map(reservationCard).join("")
    : `<div class="empty-state">아직 예약한 숙소가 없습니다.</div>`;
  orderList.innerHTML = state.orders.length
    ? state.orders.map(orderCard).join("")
    : `<div class="empty-state">아직 장보기 주문이 없습니다.</div>`;
  const selectedBudgetButton = qs("[data-selected-budget-file]");
  if (selectedBudgetButton) {
    selectedBudgetButton.disabled = state.selectedUsageIds.size === 0;
    selectedBudgetButton.innerHTML = `<i data-lucide="file-spreadsheet"></i>${state.selectedUsageIds.size ? `${state.selectedUsageIds.size}건 결산 엑셀 받기` : "선택 내역 결산 받기"}`;
  }
  renderPointHistory();
  refreshIcons();
}

function renderFavoriteStays() {
  const list = qs("#favoriteStayList");
  if (!list) return;
  const favoriteIds = loadFavoriteStayIds();
  const favoriteStays = stays.filter((stay) => favoriteIds.has(String(stay.id)));
  list.innerHTML = favoriteStays.length
    ? favoriteStays.map((stay) => {
      const estimate = estimateMtStayCost(stay);
      return `<article class="favorite-stay-card" data-stay-card-id="${stay.id}" role="button" tabindex="0" aria-label="${escapeHtml(stay.name)} 상세 보기">
        <img src="${stay.image}" alt="${escapeHtml(stay.name)} 사진" />
        <div>
          <small>${escapeHtml(stay.region)} · 최대 ${stay.maxPeople}명</small>
          <strong>${escapeHtml(stay.name)}</strong>
          <span>${estimate.people}명 예상 총액 ${money(estimate.total)}</span>
        </div>
        ${favoriteStayButton(stay, true)}
      </article>`;
    }).join("")
    : `<div class="empty-state compact">아직 찜한 숙소가 없습니다. 숙소 목록에서 하트를 눌러 저장해보세요.</div>`;
}

function renderPointHistory() {
  const earned = qs("#pointLifetimeEarned");
  const used = qs("#pointLifetimeUsed");
  const list = qs("#pointHistoryList");
  if (earned) earned.textContent = `${state.pointAccount.lifetimeEarned.toLocaleString("ko-KR")}P`;
  if (used) used.textContent = `${state.pointAccount.lifetimeUsed.toLocaleString("ko-KR")}P`;
  if (!list) return;
  const labels = { earn: "적립", use: "사용", refund: "복구", expire: "소멸", admin_adjust: "운영 조정" };
  list.innerHTML = state.pointHistory.length
    ? state.pointHistory.map((item) => {
      const amount = Number(item.amount || 0);
      return `<article class="point-history-row"><div><strong>${escapeHtml(item.reason || labels[item.entry_type] || "포인트 변동")}</strong><span>${formatDateTime(item.created_at)} · ${labels[item.entry_type] || item.entry_type}</span></div><div class="${amount >= 0 ? "positive" : "negative"}"><b>${amount >= 0 ? "+" : ""}${amount.toLocaleString("ko-KR")}P</b><small>잔액 ${Number(item.balance_after || 0).toLocaleString("ko-KR")}P</small></div></article>`;
    }).join("")
    : '<div class="empty-state compact">포인트 내역이 없습니다.</div>';
}

async function renderTossWidgets(payment) {
  if (window.motfPaymentConfig?.provider === "nicepay") return window.motfRenderNicepay(payment);
  const paymentMethods = qs("#tossPaymentMethods");
  if (!paymentMethods || !payment) return;
  if (window.motfPaymentConfig?.provider !== "toss") {
    paymentMethods.innerHTML = "";
    setTossWidgetStatus("결제 설정을 불러오지 못했습니다. 새로고침 후 다시 시도해주세요.");
    const button = qs("[data-toss-payment]");
    if (button) button.disabled = true;
    return;
  }
  paymentMethods.innerHTML = `
    <div class="toss-launch-summary">
      <span class="toss-launch-icon"><i data-lucide="shield-check"></i></span>
      <div>
        <strong>결제수단은 토스페이먼츠에서 선택합니다</strong>
        <p>카드·계좌이체 등 현재 이용 가능한 수단을 안전결제창에서 바로 확인할 수 있어요.</p>
      </div>
    </div>`;
  setTossWidgetStatus("아래 버튼을 누르면 토스페이먼츠 안전결제창이 열립니다.");
  refreshIcons();
}

async function confirmPaymentOnServer(payment, params = new URLSearchParams()) {
  for (let i = 0; i < 20 && !window.motfSupabase; i += 1) {
    await new Promise((resolve) => window.setTimeout(resolve, 100));
  }
  if (!window.motfSupabase) throw new Error("Login config was not loaded.");
  const { data: sessionData } = await window.motfSupabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) throw new Error("Login expired. Please sign in again.");
  let response;
  try {
    response = await fetch("/api/toss-confirm", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        paymentKey: params.get("paymentKey"),
        orderId: params.get("orderId") || payment.orderId,
        amount: Number(params.get("amount") || payment.amount),
      }),
    });
  } catch (error) {
    throw new Error(`우리 서버 결제 확인 API 호출 실패: ${error.message || "네트워크 오류"}`);
  }
  const data = await response.json().catch(() => ({
    ok: false,
    message: `우리 서버 결제 확인 API가 JSON을 반환하지 않았습니다. HTTP ${response.status}`,
  }));
  if (!response.ok || !data.ok) {
    throw new Error(data.message || "Payment confirmation failed.");
  }
  return data;
}

async function requestTossPayment() {
  const payment = state.pendingPayment;
  if (!["toss", "nicepay"].includes(window.motfPaymentConfig?.provider)) return toast("결제 설정을 불러오지 못했습니다. 새로고침 후 다시 시도해주세요.");
  if (window.motfPaymentConfig?.provider === "nicepay") return window.motfRequestNicepay(payment);
  if (!payment) return toast("결제할 내역이 없습니다.");
  if (Number(payment.amount) > MAX_SINGLE_PAYMENT_AMOUNT || Number(payment.originalAmount || payment.amount) > MAX_SINGLE_PAYMENT_AMOUNT) {
    return toast(PAYMENT_LIMIT_MESSAGE);
  }
  if (activeTossPaymentWindow) return toast("이미 토스페이먼츠 결제창이 열려 있습니다.");
  const merchantKind = payment.type === "market" ? "market" : "stay";
  const tossClientKey = TOSS_CLIENT_KEYS[merchantKind];
  if (!tossClientKey) {
    const variableName = merchantKind === "market"
      ? "TOSS_MARKET_CLIENT_KEY"
      : "TOSS_STAY_CLIENT_KEY 또는 TOSS_CLIENT_KEY";
    state.paymentResult = {
      status: "fail", type: payment.type, eyebrow: "결제 설정 필요", title: "토스 결제키가 설정되지 않았습니다",
      text: `Vercel 환경변수 ${variableName}를 등록한 뒤 다시 시도해주세요.`, icon: "key-round", className: "fail",
      orderId: payment.orderId, itemName: payment.itemName, amount: payment.amount, backRoute: paymentBackRoute(),
    };
    return navigate("paymentResult");
  }

  const paymentButton = qs("[data-toss-payment]");
  const resetPaymentButton = () => {
    if (!paymentButton) return;
    paymentButton.disabled = false;
    paymentButton.innerHTML = '<i data-lucide="credit-card"></i>토스페이먼츠에서 결제하기';
    refreshIcons();
  };
  const closePaymentWindow = async () => {
    const currentWindow = activeTossPaymentWindow;
    activeTossPaymentWindow = null;
    if (currentWindow) await currentWindow.destroy().catch(() => {});
  };
  const showPaymentError = async (error) => {
    await closePaymentWindow();
    resetPaymentButton();
    const cancelled = ["USER_CANCEL", "PAY_PROCESS_CANCELED"].includes(error?.code);
    state.paymentResult = {
      status: cancelled ? "cancel" : "fail",
      type: payment.type,
      eyebrow: cancelled ? "결제 취소" : "결제 실패",
      title: cancelled ? "결제를 취소했습니다" : "결제를 완료하지 못했습니다",
      text: error?.message || "결제 정보를 확인한 뒤 다시 시도해주세요.",
      icon: cancelled ? "rotate-ccw" : "x",
      className: cancelled ? "cancel" : "fail",
      orderId: payment.orderId,
      itemName: payment.itemName,
      amount: payment.amount,
      backRoute: paymentBackRoute(),
    };
    navigate("paymentResult");
  };

  try {
    if (paymentButton) {
      paymentButton.disabled = true;
      paymentButton.innerHTML = '<i data-lucide="loader-circle"></i>안전결제창 여는 중';
      refreshIcons();
    }
    await loadTossPaymentsSdk();
    const { data: sessionData } = await window.motfSupabase.auth.getSession();
    const activeSession = sessionData.session;
    if (!activeSession?.user) throw new Error("로그인이 만료되었습니다. 다시 로그인해주세요.");
    savePendingPayment(payment);
    const tossPayments = window.TossPayments(tossClientKey);
    const widgets = tossPayments.widgets({ customerKey: activeSession.user.id });
    await widgets.setAmount({ currency: "KRW", value: Number(payment.amount) });
    const tossRequest = {
      orderId: payment.orderId,
      orderName: payment.itemName,
      successUrl: `${window.location.origin}/payment`,
      failUrl: `${window.location.origin}/payment`,
      customerEmail: payment.customerEmail || (activeSession.user.email?.endsWith("@accounts.motf.invalid") ? undefined : activeSession.user.email) || undefined,
      customerName: payment.customerName || "moTF 이용자",
      customerMobilePhone: String(payment.customerPhone || "").replace(/\D/g, "") || undefined,
      transfer: { useEscrow: false },
      virtualAccount: { useEscrow: false, cashReceipt: { type: "소득공제" } },
    };
    const paymentWindow = await widgets.renderPaymentWindow();
    activeTossPaymentWindow = paymentWindow;
    setTossWidgetStatus("토스페이먼츠에서 결제수단을 선택해주세요.");
    paymentWindow.on("paymentRequest", async () => {
      try {
        await widgets.requestPayment(tossRequest);
      } catch (error) {
        await showPaymentError(error);
      }
    });
    paymentWindow.on("cancel", async () => {
      await closePaymentWindow();
      resetPaymentButton();
      setTossWidgetStatus("결제창을 닫았습니다. 필요할 때 다시 결제할 수 있어요.");
    });
  } catch (error) {
    await showPaymentError(error);
  }
}

async function handleTossRedirect() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("nicepay") === "1") {
    const orderId = params.get("orderId");
    const stored = state.pendingPayment || getStoredPendingPayment();
    try {
      const result = await window.motfReadPaymentStatus(orderId);
      const payment = stored?.orderId === orderId ? { ...stored } : { type: result.kind, orderId, itemName: result.itemName, amount: result.amount };
      if (result.kind === "market") {
        payment.pickupDate = result.pickupDate || payment.pickupDate;
        payment.pickupTime = result.pickupTime || payment.pickupTime;
        payment.storeName ||= "대성공판장";
      }
      state.pendingPayment = payment;
      if (result.status === "paid") {
        await window.motfReloadTransactions?.();
        setPaymentResult("success");
      } else {
        const waiting = result.status === "awaiting_deposit";
        const rateUnavailable = result.status === "prepared" && params.get("paymentError") === "STAY_RATE_UNAVAILABLE";
        const cancelled = rateUnavailable || ["cancelled", "expired", "failed"].includes(result.status);
        state.paymentResult = {
          ...payment, status: waiting ? "virtual_account_issued" : cancelled ? "cancel" : "review",
          eyebrow: waiting ? "입금 대기" : cancelled ? "결제 미완료" : "결제 확인 필요",
          title: waiting ? "아래 계좌로 입금해주세요" : cancelled ? "결제가 완료되지 않았습니다" : "결제 상태를 확인하고 있습니다",
          text: waiting ? "기한 내 입금이 확인되면 예약·주문 요청이 접수됩니다." : rateUnavailable ? "선택한 날짜의 예약 가능 여부나 요금이 바뀌었어요. 객실과 날짜를 다시 선택해주세요." : cancelled ? "다시 예약·주문을 준비해주세요." : "중복 결제하지 말고 마이페이지 또는 운영팀을 통해 확인해주세요.",
          virtualAccount: waiting ? result.virtualAccount : null, className: cancelled ? "cancel" : "", icon: waiting ? "landmark" : "info", backRoute: rateUnavailable ? "stays" : "mypage",
        };
        navigate("paymentResult", { replace: true });
      }
    } catch (error) {
      state.paymentResult = { status: "review", type: "stay", orderId: orderId || "-", itemName: "결제 내역 확인", amount: 0, eyebrow: "결제 확인 필요", title: "결제 내역을 확인해주세요", text: error.message, icon: "info", className: "", backRoute: "mypage" };
      navigate("paymentResult", { replace: true });
    } finally { window.history.replaceState({}, "", "/payment"); }
    return true;
  }
  const paymentKey = params.get("paymentKey");
  const orderId = params.get("orderId");
  const amount = Number(params.get("amount"));
  const errorCode = params.get("code");
  const errorMessage = params.get("message");
  if (!paymentKey && !errorCode) return false;

  const payment = state.pendingPayment || getStoredPendingPayment();
  if (!payment || (orderId && payment.orderId !== orderId)) {
    state.paymentResult = {
      status: "fail", type: "stay", eyebrow: "결제 확인 필요", title: "결제 준비 정보를 찾지 못했습니다",
      text: "마이페이지에서 결제 내역을 확인하거나 고객센터에 문의해주세요.", icon: "x", className: "fail",
      orderId: orderId || "-", itemName: "결제 내역", amount: amount || 0, backRoute: "mypage",
    };
    navigate("paymentResult", { replace: true });
    return true;
  }

  if (errorCode) {
    state.paymentResult = {
      status: "fail", type: payment.type, eyebrow: "결제 실패", title: "결제가 완료되지 않았습니다",
      text: errorMessage || "결제창에서 요청을 완료하지 못했습니다.", icon: "x", className: "fail",
      errorCode, orderId: payment.orderId, itemName: payment.itemName, amount: payment.amount, backRoute: paymentBackRoute(),
    };
    window.history.replaceState({}, "", "/payment");
    navigate("paymentResult", { replace: true });
    return true;
  }

  state.paymentResult = {
    status: "confirming", type: payment.type, eyebrow: "결제 확인 중", title: "결제를 안전하게 확인하고 있습니다",
    text: "창을 닫지 마세요. 승인 결과를 한 번만 확인합니다.", icon: "loader-circle", className: "",
    orderId: payment.orderId, itemName: payment.itemName, amount: payment.amount, backRoute: paymentBackRoute(),
  };
  navigate("paymentResult", { replace: true });
  try {
    await confirmPaymentOnServer(payment, params);
    await window.motfReloadTransactions?.();
    state.pendingPayment = payment;
    setPaymentResult("success");
  } catch (error) {
    state.paymentResult = {
      status: "fail", type: payment.type, eyebrow: "승인 확인 실패", title: "결제 상태를 확인해주세요",
      text: error.message || "토스 승인 확인에 실패했습니다.", icon: "x", className: "fail",
      orderId: payment.orderId, itemName: payment.itemName, amount: payment.amount, backRoute: paymentBackRoute(),
    };
    navigate("paymentResult", { replace: true });
  } finally {
    window.history.replaceState({}, "", "/payment");
  }
  return true;
}

function pendingAccountDueDate(item = {}) {
  const account = item.virtualAccount || {};
  return item.expiresAt || item.dueAt || account.dueDate || account.due_date || account.expiredAt || account.expired_at || account.expiresAt || account.expires_at || account.expiry?.dueDate || account.expiry?.due_date || account.accountExpiry?.dueDate || account.accountExpiry?.due_date || "";
}

function usageExportButtons(item, kind) {
  if (item.isPaymentReview) return `<button class="secondary-btn" data-check-payment="${escapeHtml(item.id)}"><i data-lucide="refresh-cw"></i>결제 상태 확인</button>`;
  if (item.isPendingVirtualAccount || item.isExtraCharge) return "";
  const id = escapeHtml(item.id);
  return `<button class="secondary-btn" data-budget-file="${id}"><i data-lucide="file-spreadsheet"></i>결산 엑셀 받기</button><button class="ghost-btn" data-usage-receipt="${id}" data-receipt-kind="${kind}"><i data-lucide="receipt-text"></i>영수증 보기</button><button class="ghost-btn" data-route="review" data-review-scope="${kind}"><i data-lucide="star"></i>리뷰</button>`;
}

function reservationCard(item) {
  const account = item.virtualAccount ? readableAccount(item.virtualAccount) : "";
  const dueDate = pendingAccountDueDate(item);
  const schedule = [item.date, item.checkOutDate].filter(Boolean).join(" ~ ") || item.date || "";
  return `
    <article class="listing-card usage-history-card ${item.isPendingVirtualAccount ? "pending-payment-card" : ""} ${item.isExtraCharge ? "extra-charge-usage-card" : ""}">
      ${item.isPaymentReview ? "" : `<label class="usage-select"><input type="checkbox" data-usage-select="${item.id}" ${state.selectedUsageIds.has(String(item.id)) ? "checked" : ""}><span>결산에 포함</span></label>`}
      <div class="listing-body">
        <div class="listing-meta">
          <span class="pill ${item.isPendingVirtualAccount || item.isPaymentReview ? "warning" : "success"}">${item.status}</span>
          <span class="pill">${schedule}</span>
          <span class="pill">${item.people}명</span>
        </div>
        <h3>${item.isExtraCharge ? "추가 이용금" : item.stayName}</h3>
        <p>${item.isExtraCharge ? `${item.stayName} · ${item.roomName || "숙소 예약"}` : item.roomName} · ${money(item.amount)}</p>
        ${item.isExtraCharge && item.itemsLabel ? `<div class="extra-charge-breakdown"><strong>추가 항목</strong><br>${escapeHtml(item.itemsLabel)}</div>` : ""}
        ${account ? `<div class="pending-account"><span>입금 계좌</span><strong>${account}</strong>${dueDate ? `<p>입금 기한 ${formatDateTime(dueDate)}</p>` : ""}</div>` : ""}
        ${item.isPendingVirtualAccount ? `<p class="muted">입금 완료가 자동 확인되면 예약 요청 완료 상태로 넘어가고, 사장님 확인 후 최종 확정됩니다.</p>` : ""}
        ${item.isPaymentReview ? `<p class="muted">결제 상태를 확인 중입니다. 중복 결제하지 말고 상태를 확인해주세요. 해결되지 않으면 주문번호 ${escapeHtml(item.id)}로 문의해주세요.</p>` : ""}
        ${item.refundAmount ? `<p class="muted">${item.refundStatus === "refunded" ? "결제 취소액" : "환불 예정 금액"} ${money(item.refundAmount)}</p>` : ""}
        <div class="button-row">
          ${!item.isExtraCharge && ["pending","confirmed"].includes(item.rawStatus) && (!item.refundStatus || item.refundStatus === "none") ? `<button class="ghost-btn" data-cancel-reservation="${item.id}"><i data-lucide="rotate-ccw"></i>예약 취소</button>` : ""}
          ${usageExportButtons(item, "stay")}
        </div>
      </div>
    </article>
  `;
}

function orderCard(item) {
  const account = item.virtualAccount ? readableAccount(item.virtualAccount) : "";
  const dueDate = pendingAccountDueDate(item);
  return `
    <article class="listing-card usage-history-card ${item.isPendingVirtualAccount ? "pending-payment-card" : ""}">
      ${item.isPaymentReview ? "" : `<label class="usage-select"><input type="checkbox" data-usage-select="${item.id}" ${state.selectedUsageIds.has(String(item.id)) ? "checked" : ""}><span>결산에 포함</span></label>`}
      <div class="listing-body">
        <div class="listing-meta">
          <span class="pill ${item.isPendingVirtualAccount || item.isPaymentReview ? "warning" : "success"}">${item.status}</span>
          <span class="pill">${escapeHtml(formatMarketPickup(item.pickupDate, item.pickupTime))}</span>
        </div>
        <h3>${item.storeName}</h3>
        <p>${item.items.length}개 품목 · ${money(item.amount)}</p>
        ${account ? `<div class="pending-account"><span>입금 계좌</span><strong>${account}</strong>${dueDate ? `<p>입금 기한 ${formatDateTime(dueDate)}</p>` : ""}</div>` : ""}
        ${item.isPendingVirtualAccount ? `<p class="muted">입금 완료가 자동 확인되면 주문 요청 완료 상태로 넘어갑니다.</p>` : ""}
        ${item.isPaymentReview ? `<p class="muted">중복 결제하지 말고 상태를 확인해주세요. 해결되지 않으면 주문번호 ${escapeHtml(item.id)}로 문의해주세요.</p>` : ""}
        ${item.refundAmount ? `<p class="muted">${item.refundStatus === "refunded" ? "결제 취소액" : "환불 예정 금액"} ${money(item.refundAmount)}</p>` : ""}
        <div class="button-row">
          ${["pending","confirmed"].includes(item.rawStatus) && !item.isPendingVirtualAccount && (!item.refundStatus || item.refundStatus === "none") ? `<button class="ghost-btn" type="button" data-cancel-market-order="${item.id}"><i data-lucide="rotate-ccw"></i>주문 취소</button>` : ""}
          ${usageExportButtons(item, "market")}
        </div>
      </div>
    </article>
  `;
}

function renderReviews() {
  const targetSelect = qs("#reviewTarget");
  const submitButton = qs("#reviewForm")?.querySelector('[type="submit"]');
  const helper = qs("#reviewEligibilityNote");
  const targets = state.reviewTargets.filter(target => state.reviewScope === "all" || (target.type === "market_order" ? "market" : "stay") === state.reviewScope);
  const marketOnly = state.reviewScope === "market";
  if (targetSelect) {
    const previous = targetSelect.value;
    targetSelect.innerHTML = targets.length
      ? targets.map((target) => `<option value="${escapeHtml(target.id)}">${escapeHtml(target.label)}</option>`).join("")
      : `<option value="">${marketOnly ? "수령 완료된 주문이 없습니다" : "이용 완료 내역이 없습니다"}</option>`;
    if (targets.some(target => target.id === previous)) targetSelect.value = previous;
    targetSelect.disabled = !targets.length;
  }
  if (submitButton) submitButton.disabled = !targets.length;
  if (helper) {
    helper.textContent = marketOnly ? "수령을 완료한 장보기 주문의 후기를 남길 수 있어요." : "이용 완료된 예약이나 주문의 후기를 남길 수 있어요.";
  }
  renderReviewKeywords();
  const visibleReviews = state.reviewScope === "market"
    ? state.reviews.filter((review) => review.type === "market")
    : state.reviewScope === "stay"
      ? state.reviews.filter((review) => review.type !== "market")
      : state.reviews;
  qs("#reviewList").innerHTML = visibleReviews.length
    ? visibleReviews.map(reviewCard).join("")
    : `<div class="empty-state">${state.reviewScope === "market" ? "아직 등록된 장보기 후기가 없습니다." : "아직 등록된 후기가 없습니다."}</div>`;
  const ratingRange = qs("#reviewRatingRange");
  const ratingLabel = qs("#reviewRatingLabel");
  if (ratingRange) ratingRange.value = String(state.rating);
  if (ratingLabel) ratingLabel.textContent = `${state.rating}점`;
  qs("#ratingRow").textContent = "평점 (10점 만점)";
  refreshIcons();
}

function activeReviewTarget() {
  const targetId = qs("#reviewTarget")?.value || "";
  return state.reviewTargets.find((item) => item.id === targetId) || null;
}

function reviewKeywordsForTarget(isMarket) {
  const common = ["소통이 빨라요", "단체 이용 좋아요", "합리적인 가격", "응답이 빨라요", "사장님이 친절해요", "재방문하고 싶어요"];
  const stay = ["숙소가 깨끗해요", "사진과 같아요", "방이 넓어요", "바베큐장이 좋아요", "편의시설이 좋아요", "주차가 편해요", "소음 안내가 명확해요"];
  const market = ["상품 품질이 좋아요", "포장이 꼼꼼해요", "수량이 정확해요", "신선해요", "픽업이 편해요", "배송이 편해요", "대량 주문이 편해요"];
  return [...common, ...(isMarket ? market : stay)];
}

function renderReviewKeywords() {
  const target = activeReviewTarget();
  const list = qs("#reviewKeywordList");
  const label = qs("#reviewKeywordTypeLabel");
  if (!list) return;
  const isMarket = target ? target.type === "market_order" : state.reviewScope === "market";
  const fieldset = qs("#structuredStayReviewFields");
  fieldset.hidden = isMarket;
  fieldset.disabled = isMarket;
  qs("#reviewForm h1").textContent = isMarket ? "장보기 후기 작성" : "다음 MT 팀을 위한 솔직한 리뷰";
  qs("#reviewText").placeholder = isMarket ? "상품의 신선도, 포장, 주문 수량이나 수령 경험을 남겨주세요" : "시설, 가격, 소통, 실제 MT 준비에 도움이 된 점을 남겨주세요";
  const key = target?.id || (isMarket ? "market" : "stay");
  if (key !== list.dataset.target) {
    list.dataset.target = key;
    list.innerHTML = reviewKeywordsForTarget(isMarket).map(keyword => `<button type="button" class="tag-chip" aria-pressed="false">${escapeHtml(keyword)}</button>`).join("");
  }
  if (label) {
    label.textContent = isMarket
      ? "장보기 주문에 맞는 키워드예요"
      : "숙소 이용에 맞는 키워드예요";
  }
}

function renderStarPreview(score) {
  const normalized = Math.max(1, Math.min(10, Number(score) || 10));
  return [1, 2, 3, 4, 5].map((index) => {
    const fill = Math.max(0, Math.min(100, (normalized - (index - 1) * 2) * 50));
    return `
      <span class="star-meter" aria-hidden="true">
        <span class="star-meter-base">★</span>
        <span class="star-meter-fill" style="width:${fill}%">★</span>
      </span>
    `;
  }).join("");
}

function reviewCard(review) {
  return `
    <article class="review-card">
      <div class="listing-meta">
        <span class="pill">${escapeHtml(review.target)}</span>
        <span class="review-score">${renderStarPreview(review.score)} <b>${Number(review.score || 0).toFixed(0)}점</b></span>
      </div>
      ${Array.isArray(review.images) && review.images.length ? `
        <div class="review-photo-grid">
          ${review.images.map((image) => `<img src="${escapeHtml(image)}" alt="리뷰 사진" loading="lazy" />`).join("")}
        </div>
      ` : ""}
      <p>${escapeHtml(review.text)}</p>
      <div class="detail-meta">${review.tags.map((tag) => `<span class="pill">${escapeHtml(tag)}</span>`).join("")}</div>
      <strong>${escapeHtml(review.author)}</strong>
    </article>
  `;
}

window.motfApplyReviews = function applyReviews(nextReviews = []) {
  state.reviews = Array.isArray(nextReviews) ? nextReviews : [];
  if (currentRoute() === "home") renderHomePicks();
  if (currentRoute() === "stays") renderStays();
  if (currentRoute() === "review") renderReviews();
  if (currentRoute() === "stayDetail") renderStayDetail();
};

window.motfApplyReviewSummaries = function applyReviewSummaries(nextSummaries = []) {
  state.reviewSummaries = Object.fromEntries((Array.isArray(nextSummaries) ? nextSummaries : []).map((summary) => [
    String(summary.business_id || ""),
    { rating: Number(summary.average_rating_5) || 0, count: Number(summary.review_count) || 0 },
  ]));
  if (currentRoute() === "home") renderHomePicks();
  if (currentRoute() === "stays") renderStays();
  if (currentRoute() === "stayDetail") renderStayDetail();
};

window.motfApplyReviewTargets = function applyReviewTargets(nextTargets = []) {
  state.reviewTargets = Array.isArray(nextTargets) ? nextTargets : [];
  if (currentRoute() === "review") renderReviews();
  window.dispatchEvent(new CustomEvent('motf:review-targets', { detail: { targets: state.reviewTargets } }));
};

window.motfSetReviewScope = function setReviewScope(scope = "all") {
  state.reviewScope = ["all", "stay", "market"].includes(scope) ? scope : "all";
  if (currentRoute() === "review") renderReviews();
};

window.motfGetReviewDraft = function getReviewDraft() {
  const targetId = qs("#reviewTarget")?.value || "";
  const target = state.reviewTargets.find((item) => item.id === targetId);
  if (!target) return null;
  const isMarket = target.type === "market_order";
  return {
    targetType: target.type,
    transactionId: target.transactionId,
    rating: state.rating,
    body: qs("#reviewText")?.value.trim() || "",
    tags: qsa("#reviewKeywordList .tag-chip.active").map((tag) => tag.textContent.trim()).filter(Boolean),
    files: qs("#reviewImages")?.files ? [...qs("#reviewImages").files] : [],
    structuredScores: isMarket ? {} : Object.fromEntries(qsa("[data-review-score]").map((input) => [input.dataset.reviewScore, Number(input.value)])),
    comfortablePeopleMin: isMarket ? null : Number(qs("#reviewComfortMin")?.value || 0) || null,
    comfortablePeopleMax: isMarket ? null : Number(qs("#reviewComfortMax")?.value || 0) || null,
    recommend30Plus: isMarket || qs("#reviewRecommendLarge")?.value === "" ? null : qs("#reviewRecommendLarge")?.value === "true",
    organizerDifficulty: isMarket ? null : Number(qs("#reviewOrganizerDifficulty")?.value || 0) || null,
  };
};

function complete(type, title, text) {
  qs("#completeEyebrow").textContent = type;
  qs("#completeTitle").textContent = title;
  qs("#completeText").textContent = text;
  navigate("complete");
}

function ensureChat(title) {
  if (window.motfOpenDatabaseChat?.(title)) return;
  let thread = state.chats.find((item) => item.title === title);
  if (!thread) {
    thread = {
      id: `chat-${Date.now()}`,
      title,
      subtitle: "새 문의",
      messages: [{ from: "admin", text: "moTF가 대화와 예약 정보를 함께 확인합니다.", read: true }],
    };
    state.chats.unshift(thread);
  }
  state.activeChatId = thread.id;
  navigate("chat");
}

document.addEventListener("click", async (event) => {
  const pageButton = event.target.closest("[data-mt-page]");
  if (pageButton) {
    const section = pageButton.dataset.pageSection;
    mtPages[section] = Number(pageButton.dataset.mtPage);
    renderMyMt();
    const list = qs(section === "stay" ? "#mtCandidateComparison" : "#mtShoppingItems");
    list.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
    list.scrollIntoView({ block: "start" });
    return;
  }
  const historyBackButton = event.target.closest("[data-history-back]");
  if (historyBackButton) {
    goBack(historyBackButton.dataset.fallbackRoute || "home");
    return;
  }

  const homeStayScrollButton = event.target.closest("[data-home-stay-scroll]");
  if (homeStayScrollButton) {
    const rail = qs("#homeStayPicks");
    const direction = Number(homeStayScrollButton.dataset.homeStayScroll || 1);
    rail?.scrollBy({ left: direction * Math.max(280, rail.clientWidth * 0.82), behavior: "smooth" });
    return;
  }

  const homeMarketScrollButton = event.target.closest("[data-home-market-scroll]");
  if (homeMarketScrollButton) {
    const rail = qs("#homeMarketPicks");
    const direction = Number(homeMarketScrollButton.dataset.homeMarketScroll || 1);
    rail?.scrollBy({ left: direction * Math.max(280, rail.clientWidth * 0.82), behavior: "smooth" });
    return;
  }

  if (event.target.closest("[data-create-mt-project]")) {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    qs("#mtProjectForm").dataset.mode = "create";
    qs("#mtProjectForm").reset();
    setDateInputValue(qs("#mtEditStart"), localDateKey(today));
    setDateInputValue(qs("#mtEditEnd"), localDateKey(tomorrow));
    qs("#mtEditPeople").value = 10;
    qs("#mtEditRegion").value = DEFAULT_STAY_REGION;
    qs("#mtProjectDialog").showModal();
    refreshIcons();
    return;
  }

  const openMtProjectButton = event.target.closest("[data-open-mt-project]");
  if (openMtProjectButton) {
    const projectId = openMtProjectButton.dataset.openMtProject;
    try {
      if (projectId !== "demo") await window.motfSelectMtProject?.(projectId);
      state.mtProjectMode = "detail";
      renderMyMt();
    } catch (error) { toast(error.message || "MT 정보를 불러오지 못했습니다."); }
    return;
  }

  if (event.target.closest("[data-mt-directory]")) {
    state.mtProjectMode = "list";
    renderMyMt();
    return;
  }

  if (event.target.closest("[data-edit-mt-project]")) {
    const project = state.mtProject;
    qs("#mtProjectForm").dataset.mode = "edit";
    qs("#mtEditTitle").value = project.title || "";
    qs("#mtEditOrganization").value = project.organization_name || "";
    setDateInputValue(qs("#mtEditStart"), String(project.starts_on || "").slice(0, 10));
    setDateInputValue(qs("#mtEditEnd"), String(project.ends_on || "").slice(0, 10));
    qs("#mtEditPeople").value = project.guest_count || 10;
    qs("#mtEditRegion").value = project.region || "가평";
    qs("#mtEditBudget").value = Number(project.estimated_budget || 0) ? Number(project.estimated_budget).toLocaleString("ko-KR") : "";
    qs("#mtProjectDialog").showModal();
    refreshIcons();
    return;
  }

  if (event.target.closest("[data-add-mt-itinerary]")) {
    qs("#mtItineraryTime").value = `${String(state.mtProject.starts_on || "").slice(0, 10)}T13:00`;
    qs("#mtItineraryDialog").showModal();
    refreshIcons();
    return;
  }

  if (event.target.closest("[data-add-mt-notice]")) {
    qs("#mtNoticeTitle").value = "";
    setDateInputValue(qs("#mtNoticeDate"), localDateKey(new Date()));
    qs("#mtNoticeBody").value = "";
    qs("#mtNoticePinned").checked = false;
    qs("#mtNoticeDialog").showModal();
    refreshIcons();
    return;
  }

  if (event.target.closest("[data-mt-browse-stays]") && currentRoute() === "myMt" && state.mtProject?.id) {
    browseStaysForMt(state.mtProject);
    return;
  }

  const routeButton = event.target.closest("[data-route]");
  if (routeButton) {
    if (routeButton.dataset.route === "cart") state.directPurchase = null;
    if (routeButton.dataset.route === "review") window.motfSetReviewScope?.(routeButton.dataset.reviewScope || "all");
    navigate(routeButton.dataset.route);
    if (routeButton.dataset.route === "community" && routeButton.dataset.communitySection) {
      scrollToCommunitySection(routeButton.dataset.communitySection);
    }
    return;
  }

  const addCandidateButton = event.target.closest("[data-add-mt-candidate]");
  if (addCandidateButton) {
    const businessId = String(addCandidateButton.dataset.addMtCandidate);
    window.motfOpenStayPicker?.(businessId, addCandidateButton.dataset.preferredRoom || "");
    return;
  }

  const candidateProjectSelectButton = event.target.closest("[data-select-candidate-project]");
  if (candidateProjectSelectButton) {
    candidateProjectSelectButton.disabled = true;
    try {
      await renderMtCandidateRoomChoices(candidateProjectSelectButton.dataset.selectCandidateProject, state.pendingMtCandidateId);
    } catch (error) {
      candidateProjectSelectButton.disabled = false;
      toast(error.message || "객실 공실을 확인하지 못했습니다.");
    }
    return;
  }

  if (event.target.closest("[data-back-candidate-projects]")) {
    renderMtCandidateProjectChoices(mtProjectList().filter((project) => project.status !== "completed" && project.id));
    return;
  }

  const candidateProjectButton = event.target.closest("[data-save-candidate-project]");
  if (candidateProjectButton) {
    const projectId = candidateProjectButton.dataset.saveCandidateProject;
    const businessId = candidateProjectButton.dataset.saveCandidateBusiness;
    const offeringId = candidateProjectButton.dataset.saveCandidateRoom;
    if (!projectId || !businessId || !offeringId) return;
    candidateProjectButton.disabled = true;
    try {
      await window.motfSaveCandidateToProject?.(projectId, businessId, offeringId);
      if (String(state.mtProject?.id) === String(projectId)) await window.motfSelectMtProject?.(projectId);
      qs("#mtCandidateProjectDialog")?.close();
      state.pendingMtCandidateId = "";
      toast("선택한 내 MT에 객실 후보를 담았습니다.");
    } catch (error) {
      candidateProjectButton.disabled = false;
      toast(error.message || "객실 후보를 저장하지 못했습니다.");
    }
    return;
  }

  const removeCandidateButton = event.target.closest("[data-remove-mt-candidate]");
  if (removeCandidateButton) {
    const id = String(removeCandidateButton.dataset.removeMtCandidate);
    removeCandidateButton.disabled = true;
    try {
      const {error} = await window.motfSupabase.rpc('remove_mt_room_candidate',{target_project_id:state.mtProject.id,target_offering_id:id});
      if (error) throw error;
      await window.motfSelectMtProject(state.mtProject.id);
    } catch (error) { toast(error.message || '후보를 삭제하지 못했습니다.'); }
    finally { removeCandidateButton.disabled = false; }
    return;
  }

  const useMtStayButton = event.target.closest("[data-use-mt-stay]");
  if (useMtStayButton) {
    const stay = state.mtCandidateRecords.find((item) => String(item.id) === String(useMtStayButton.dataset.useMtStay));
    if (!stay) return;
    const plannedItem = (state.mtProject.items || []).find((item) => item.item_kind === "stay" && String(item.reference_id) === String(stay.id) && item.status !== "cancelled");
    useMtStayButton.disabled = true;
    try {
      await window.motfToggleMtStayBudget(state.mtProject.id, stay.offeringId || stay.id, !plannedItem);
      await window.motfSelectMtProject(state.mtProject.id);
      toast(plannedItem ? "이 객실의 예산 반영을 취소했습니다." : "이 객실을 다른 선택 객실과 함께 예산에 반영했습니다.");
    } catch (error) { toast(error.message || "객실 예산을 저장하지 못했습니다."); }
    finally { useMtStayButton.disabled = false; }
    return;
  }

  if (event.target.closest("[data-reset-mt-project]")) {
    const project = state.mtProject;
    if (!project.id || project.is_owner === false || ["completed", "cancelled"].includes(project.status)) return;
    const dialog = qs("#mtResetDialog");
    if (!dialog || dialog.open) return;
    dialog.dataset.projectId = project.id;
    qs("#mtResetProjectName").textContent = project.title || "선택한 MT";
    qs("#mtResetError").hidden = true;
    dialog.showModal();
    return;
  }

  if (event.target.closest("[data-complete-mt-project]")) {
    if (!window.confirm("이 MT를 완료 처리할까요? 완료된 MT는 목록에 보관됩니다.")) return;
    try {
      await window.motfCompleteMtProject?.();
      state.mtProject.status = "completed";
      state.mtProjectMode = "list";
      renderMyMt();
      toast("MT를 완료 처리했습니다.");
    } catch (error) {
      toast(error.message || "MT를 완료하지 못했습니다.");
    }
    return;
  }

  const removeMtItemButton = event.target.closest("[data-remove-mt-item]");
  if (removeMtItemButton) {
    const itemId = removeMtItemButton.dataset.removeMtItem;
    removeMtItemButton.disabled = true;
    try {
      await window.motfRemoveMtItem?.(itemId);
      state.mtProject.items = (state.mtProject.items || []).filter((item) => String(item.id) !== String(itemId));
      renderMyMt();
    } catch (error) { toast(error.message || '항목을 삭제하지 못했습니다.'); }
    finally { removeMtItemButton.disabled = false; }
    return;
  }

  const calendarToggle = event.target.closest("[data-toggle-public-calendar]");
  if (calendarToggle) {
    const wrap = qs("#publicStayCalendarWrap");
    if (!wrap) return;
    wrap.hidden = !wrap.hidden;
    calendarToggle.innerHTML = `<i data-lucide="calendar-days"></i>${wrap.hidden ? "3개월 달력 보기" : "달력 닫기"}`;
    refreshIcons();
    return;
  }

  const calendarDateButton = event.target.closest("[data-inspect-calendar-date]");
  if (calendarDateButton) {
    showPublicCalendarDay(state.selectedStay, calendarDateButton.dataset.inspectCalendarDate);
    return;
  }

  const stayPageButton = event.target.closest("[data-stay-page]");
  if (stayPageButton && !stayPageButton.disabled) {
    state.stayPage = Number(stayPageButton.dataset.stayPage || 1);
    renderStays();
    qs("#stayList")?.closest("section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  const stayReviewButton = event.target.closest("[data-stay-review-id]");
  if (stayReviewButton) {
    if (!openStayDetail(stayReviewButton.dataset.stayReviewId)) return;
    window.requestAnimationFrame(() => qs("#stayReviewsSection")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    return;
  }

  if (event.target.closest("[data-scroll-stay-reviews]")) {
    qs("#stayReviewsSection")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  const stayShareButton = event.target.closest("[data-share-stay]");
  if (stayShareButton) {
    const stay = stays.find((item) => String(item.id) === String(stayShareButton.dataset.shareStay)) || state.selectedStay;
    if (!stay) return;
    await shareOrCopy({
      title: `${stay.name} - moTF`,
      text: "모티프에서 이 숙소를 같이 확인해보세요.",
      url: stayShareUrl(stay),
      successMessage: "숙소 공유 링크를 복사했습니다.",
    });
    return;
  }

  const favoriteButton = event.target.closest("[data-toggle-favorite-stay]");
  if (favoriteButton) {
    const stayId = favoriteButton.dataset.toggleFavoriteStay;
    try {
      favoriteButton.disabled = true;
      const active = await toggleFavoriteStay(stayId);
      toast(active ? "찜한 숙소에 추가했습니다." : "찜한 숙소에서 해제했습니다.");
      refreshFavoriteViews();
    } catch (error) {
      const message = String(error?.message || "");
      toast(message.includes("permission denied")
        ? "찜 저장 권한이 아직 열리지 않았어요. Supabase 찜 SQL을 실행해주세요."
        : message || "찜 상태를 저장하지 못했습니다.");
    } finally {
      favoriteButton.disabled = false;
    }
    return;
  }

  const stayCardButton = event.target.closest("[data-stay-card-id]");
  if (stayCardButton && !event.target.closest("button, a, input, select, textarea, label")) {
    openStayDetail(stayCardButton.dataset.stayCardId);
    return;
  }

  const stayButton = event.target.closest("[data-stay-id]");
  if (stayButton) {
    openStayDetail(stayButton.dataset.stayId);
    return;
  }

  const roomButton = event.target.closest("[data-room-index]");
  if (roomButton) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    const rooms = safeArray(state.selectedStay?.rooms);
    const room = rooms[Number(roomButton.dataset.roomIndex)];
    if (!state.selectedStay || !room) {
      toast("객실 정보를 다시 불러오고 있습니다. 숙소를 다시 선택해주세요.");
      navigate("stays");
      return;
    }
    state.selectedRoom = room;
    const params = new URLSearchParams();
    params.set("stay", state.selectedStay.id);
    params.set("room", room.id);
    navigate("roomDetail", { params });
    return;
  }

  const stayFilterToggle = event.target.closest("[data-toggle-stay-filters]");
  if (stayFilterToggle) {
    const panel = qs("#stayAdvancedFilters");
    if (panel) {
      panel.hidden = !panel.hidden;
      stayFilterToggle.setAttribute("aria-expanded",String(!panel.hidden));
    }
    return;
  }

  const stayFilterReset = event.target.closest("[data-reset-stay-filters]");
  if (stayFilterReset) {
    qsa("[data-stay-filter]").forEach((input) => {
      input.checked = false;
    });
    qs("#stayMinRooms").value = 0;
    if (qs("#stayMinBaths")) qs("#stayMinBaths").value = 0;
    renderStays();
    return;
  }

  if (event.target.closest("[data-stay-filter], .check-card")) {
    window.setTimeout(renderStays, 0);
    return;
  }

  const chatButton = event.target.closest("[data-open-chat]");
  if (chatButton) {
    ensureChat(chatButton.dataset.openChat);
    return;
  }

  const storeButton = event.target.closest("[data-store-id]");
  if (storeButton) {
    state.selectedStore = stores.find((store) => store.id === storeButton.dataset.storeId) || stores[0];
    state.activeCategory = "전체";
    navigate("storeDetail");
    return;
  }

  const marketSelectButton = event.target.closest("[data-market-select]");
  if (marketSelectButton) {
    state.selectedStore = stores.find((store) => store.id === marketSelectButton.dataset.marketSelect) || stores[0] || null;
    state.selectedProduct = groupProductVariants(state.selectedStore?.products || [])[0] || null;
    state.activeCategory = "전체";
    renderStores();
    return;
  }

  const categoryButton = event.target.closest("[data-category]");
  if (categoryButton) {
    state.activeCategory = categoryButton.dataset.category;
    currentRoute() === "market" ? renderStores() : renderStoreDetail();
    return;
  }

  if (event.target.closest("[data-community-write]")) return window.motfOpenBoardComposer();

  if (event.target.closest("[data-close-board-compose]")) {
    closeBoardComposer(true);
    qs("#boardDetailHeader").scrollIntoView({ behavior:"smooth", block:"start" });
    return;
  }

  const orderRecommendButton = event.target.closest("[data-open-order-recommend]");
  if (orderRecommendButton) {
    navigate("community");
    scrollToCommunitySection("orderRecommend");
    return;
  }

  const boardButton = event.target.closest("[data-board-id]");
  if (boardButton) {
    state.activeBoardId = boardButton.dataset.boardId;
    state.activePostId = activeBoard().posts[0]?.id || "";
    navigate("boardDetail");
    return;
  }

  const activityButton = event.target.closest("[data-activity-id]");
  if (activityButton) {
    state.activeActivityId = activityButton.dataset.activityId;
    navigate("activityDetail");
    return;
  }

  const postButton = event.target.closest("[data-post-id]");
  if (postButton) {
    const board = communityBoards.find(board => board.posts.some(post => String(post.id) === String(postButton.dataset.postId)));
    if (!board) return toast("이 게시글을 찾을 수 없습니다. 커뮤니티를 새로 불러와주세요.");
    state.activeBoardId = board.id;
    state.activePostId = postButton.dataset.postId;
    navigate("postDetail");
    return;
  }

  const reaction = event.target.closest("[data-like-activity], [data-like-post]");
  if (reaction) return setCommunityReaction(reaction.hasAttribute("data-like-post") ? "post" : "activity", reaction.dataset.likePost || reaction.dataset.likeActivity);

  if (event.target.closest("[data-focus-activity-comment]")) {
    qs("#activityCommentInput")?.focus();
    return;
  }

  if (event.target.closest("[data-focus-post-comment]")) {
    qs("#postCommentInput")?.focus();
    return;
  }

  if (event.target.closest("[data-edit-community-post]")) {
    return openCommunityPostEditor(activeBoard(), activePost());
  }

  const replyButton = event.target.closest("[data-reply-comment]");
  if (replyButton) {
    const input = currentRoute() === "activityDetail" ? qs("#activityCommentInput") : qs("#postCommentInput");
    input.dataset.replyTo = replyButton.dataset.replyComment;
    input.dataset.replyCommentId = replyButton.dataset.replyCommentId || "";
    input.placeholder = `${replyButton.dataset.replyAlias}에게 답글 남기기`;
    input.focus();
    return;
  }

  if (event.target.closest("[data-download-activity-script]")) {
    const activity = activeActivity();
    if (!activity?.scriptExample) return toast("등록된 진행 대본이 없습니다.");
    const script = `${activity.title}\n\n추천 인원: ${activity.people}\n진행 시간: ${activity.time}\n\n진행 방법\n${activity.detail}\n\n진행 대본\n${activity.scriptExample}\n\n준비 및 주의사항\n${activity.note}`;
    const url = URL.createObjectURL(new Blob([script], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = `${activity.title}-진행대본.txt`; link.click();
    URL.revokeObjectURL(url);
    return;
  }

  const unavailableResource = event.target.closest("[data-unavailable-resource]");
  if (unavailableResource) {
    toast(unavailableResource.dataset.unavailableResource);
    return;
  }

  if (event.target.closest("[data-open-recreation-form]")) {
    qs("#activitySubmitTitle")?.focus();
    qs("#activitySubmitForm")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  if (event.target.closest("[data-product-disclosure-link]")) {
    const photo = qs("#product-disclosure-photo");
    if (photo) {
      event.preventDefault();
      photo.focus({ preventScroll: true });
      photo.scrollIntoView({ block: "start" });
    }
    return;
  }
  const productButton = event.target.closest("[data-product-id]");
  if (productButton) {
    const found = findProduct(productButton.dataset.productId);
    if (found) {
      state.selectedProduct = found.product;
      state.selectedStore = found.store;
      navigate("productDetail");
    }
    return;
  }

  const addButton = event.target.closest("[data-add-product]");
  if (addButton) {
    addToCart(addButton.dataset.addProduct, 1);
    return;
  }

  const productVariantButton = event.target.closest("[data-product-variant-id]");
  if (productVariantButton) {
    const found = findProduct(productVariantButton.dataset.productVariantId);
    if (found) {
      state.selectedProduct = found.product;
      state.selectedStore = found.store;
      window.history.replaceState(window.history.state, "", routeUrl("productDetail"));
      renderProductDetail();
    }
    return;
  }

  const addMtShoppingButton = event.target.closest("[data-add-mt-shopping]");
  if (addMtShoppingButton || event.target.closest("[data-add-current-to-mt]")) {
    const productId = addMtShoppingButton?.dataset.addMtShopping || state.selectedProduct?.id;
    const product = findProduct(productId)?.product || state.selectedProduct;
    if (!product) return;
    const qty = normalizeProductQuantity(product, event.target.closest("[data-add-current-to-mt]") ? qs("#productQty")?.value : 1);
    window.motfOpenShoppingPicker?.(product, qty);
    return;
  }

  if (event.target.closest("[data-add-current]")) {
    const qty = normalizeProductQuantity(state.selectedProduct, qs("#productQty").value);
    addToCart(state.selectedProduct.id, qty);
    return;
  }

  if (event.target.closest("[data-buy-current]")) {
    const qty = normalizeProductQuantity(state.selectedProduct, qs("#productQty").value);
    state.directPurchase = [{ productId: state.selectedProduct.id, storeId: state.selectedStore.id, qty }];
    navigate("cart");
    return;
  }

  if (event.target.closest("[data-exit-direct-purchase]")) {
    state.directPurchase = null;
    renderCart();
    return;
  }

  const qtyButton = event.target.closest("[data-qty-change]");
  if (qtyButton) {
    const input = qs("#productQty");
    input.value = normalizeProductQuantity(state.selectedProduct, Number(input.value || 1) + Number(qtyButton.dataset.qtyChange));
    renderProductOrderTotal();
    return;
  }

  const removeCartButton = event.target.closest("[data-cart-remove]");
  if (removeCartButton) {
    if (state.directPurchase) state.directPurchase = state.directPurchase.filter(item => item.productId !== removeCartButton.dataset.cartRemove);
    else state.cart = state.cart.filter(item => item.productId !== removeCartButton.dataset.cartRemove);
    renderCart();
    return;
  }

  const cartButton = event.target.closest("[data-cart-change]");
  if (cartButton) {
    const item = marketCheckoutItems().find((row) => row.productId === cartButton.dataset.cartChange);
    if (item) {
      item.qty = normalizeProductQuantity(findProduct(item.productId)?.product, item.qty + Number(cartButton.dataset.delta));
      renderCart();
    }
    return;
  }

  const chatThread = event.target.closest("[data-chat-id]");
  if (chatThread) {
    state.activeChatId = chatThread.dataset.chatId;
    renderChat();
    return;
  }

  const tagButton = event.target.closest(".tag-chip");
  if (tagButton) {
    const active = tagButton.classList.toggle("active");
    if (tagButton.hasAttribute("aria-pressed")) tagButton.setAttribute("aria-pressed", String(active));
    return;
  }

  const copyAccountButton = event.target.closest("[data-copy-account]");
  if (copyAccountButton) {
    const accountNumber = copyAccountButton.dataset.copyAccount;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(accountNumber).then(() => {
        toast("계좌번호를 복사했습니다.");
      }).catch(() => {
        toast(accountNumber);
      });
    } else {
      toast(accountNumber);
    }
    return;
  }

  const paymentStatusButton = event.target.closest("[data-check-payment]");
  if (paymentStatusButton) {
    if (paymentStatusButton.disabled) return;
    paymentStatusButton.disabled = true;
    try {
      const result = await window.motfReadPaymentStatus(paymentStatusButton.dataset.checkPayment);
      await window.motfReloadTransactions?.();
      toast(result.status === "paid" ? "결제가 확인되었습니다." : "아직 확인이 필요합니다. 중복 결제하지 말고 운영팀에 문의해주세요.");
    } catch (error) {
      toast(error.message || "결제 상태를 확인하지 못했습니다.");
    } finally {
      paymentStatusButton.disabled = false;
    }
    return;
  }
  const tossPaymentButton = event.target.closest("[data-toss-payment]");
  if (tossPaymentButton) {
    requestTossPayment();
    return;
  }

  const budgetButton = event.target.closest("[data-budget-file]");
  if (budgetButton) {
    window.motfOpenBudgetPreview?.(budgetButton.dataset.budgetFile);
    return;
  }
  const receiptButton = event.target.closest("[data-usage-receipt]");
  if (receiptButton) {
    window.motfOpenBudgetPreview?.(receiptButton.dataset.usageReceipt, { receiptOnly: true, kind: receiptButton.dataset.receiptKind });
    return;
  }

  if (event.target.closest("[data-selected-budget-file]")) {
    if (!state.selectedUsageIds.size) return;
    window.motfOpenBudgetPreview?.([...state.selectedUsageIds]);
    return;
  }

  if (event.target.closest("[data-mt-budget-export]")) {
    const exactId = state.mtProject?.final_reservation_id;
    window.motfOpenBudgetPreview?.(exactId ? [exactId] : [], {
      project: state.mtProject,
      organizationName: window.motfGetOrganizationName?.() || "",
    });
    return;
  }

  const setButton = event.target.closest("[data-set-products]");
  if (setButton) {
    const productIds = setButton.dataset.setProducts.split(",").filter(Boolean);
    productIds.forEach((productId) => addToCart(productId, 1));
    toast("추천 세트 구성을 장바구니에 담았습니다.");
    return;
  }
});

document.addEventListener("input", (event) => {
  if (event.target.matches('input[type="tel"], [data-phone-input]')) {
    event.target.value = formatPhone(event.target.value);
  }
  if (event.target.matches("[data-money-input]")) {
    event.target.value = formatMoneyInput(event.target.value);
  }
  if (event.target.matches("[data-stay-search-field]")) {
    applyStaySearchField(event.target.dataset.staySearchField, event.target.value);
    syncStaySearchPanel();
    if (currentRoute() === "stays") renderStays();
    if (currentRoute() === "booking") renderBooking();
    return;
  }
  if (event.target.matches("#stayBudgetAmount")) {
    const digits = event.target.value.replace(/[^0-9]/g, "").slice(0, 12);
    state.stayBudgetOverride = digits ? Number(digits) : null;
    const range = qs("#stayPrice");
    range.value = state.stayBudgetOverride ?? range.max;
    state.stayPage = 1;
    renderStays();
    return;
  }
  if (event.target.matches("#stayPrice")) {
    state.stayBudgetOverride = null;
    state.stayPage = 1;
    syncStayBudgetControls(true);
  }
  if (event.target.matches("#stayPrice, #stayRegion, #stayPeople, #stayCheckInDate, #stayCheckOutDate, #stayMinRooms, #stayMinBaths")) {
    normalizeStaySearchDates();
    renderStays();
  }
  if (event.target.matches("#marketPeople")) renderStores();
  if (event.target.matches("#recommendPeople, #mealStyle, #recommendDrinkers")) renderOrderEstimate();
  if (event.target.matches("#reviewRatingRange")) {
    state.rating = Number(event.target.value || 10);
    renderReviews();
  }
  if (event.target.matches("#reviewTarget")) renderReviewKeywords();
  if (event.target.matches("#productQty")) renderProductOrderTotal();
});

qs("#stayBudgetAmount")?.addEventListener("blur", () => syncStayBudgetControls(true));
qs("#stayBudgetAmount")?.addEventListener("keydown", event => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  event.currentTarget.blur();
});
qs("#stayPrice")?.addEventListener("keydown", event => {
  const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
  if (!direction) return;
  event.preventDefault();
  const range = event.currentTarget;
  range.value = Number(range.value) + direction * 100000;
  range.dispatchEvent(new Event("input", { bubbles: true }));
});

document.addEventListener("change", async (event) => {
  if (event.target.matches("[data-mt-barbecue]")) {
    const input = event.target;
    const projectId = state.mtProject.id;
    input.disabled = true;
    try {
      await window.motfSetMtBarbecue(projectId, input.checked);
    } catch (error) {
      input.checked = Boolean(state.mtProject.include_barbecue);
      toast(error.message || "바비큐 이용 설정을 저장하지 못했습니다.");
    } finally { input.disabled = false; }
    return;
  }
  if (event.target.matches("#productQty, [data-cart-input]")) {
    const productId = event.target.dataset.cartInput;
    const product = productId ? findProduct(productId)?.product : state.selectedProduct;
    const requested = Number(event.target.value);
    const qty = normalizeProductQuantity(product, requested);
    if (requested !== qty) toast(`주문 수량을 ${qty}${productOrderRules(product).unit}로 조정했어요.`);
    event.target.value = qty;
    if (productId) {
      const item = marketCheckoutItems().find(row => row.productId === productId);
      if (item) item.qty = qty;
      renderCart();
    } else renderProductOrderTotal();
    return;
  }
  if (event.target.matches("[data-usage-select]")) {
    const id = String(event.target.dataset.usageSelect);
    if (event.target.checked) state.selectedUsageIds.add(id);
    else state.selectedUsageIds.delete(id);
    const button = qs("[data-selected-budget-file]");
    if (button) {
      button.disabled = state.selectedUsageIds.size === 0;
      button.innerHTML = `<i data-lucide="file-spreadsheet"></i>${state.selectedUsageIds.size ? `${state.selectedUsageIds.size}건 결산 엑셀 받기` : "선택 내역 결산 받기"}`;
      refreshIcons();
    }
    return;
  }
  if (event.target.matches("[data-stay-search-field]")) {
    applyStaySearchField(event.target.dataset.staySearchField, event.target.value);
    syncStaySearchPanel();
    if (event.target.dataset.staySearchField === "people") event.target.value = staySearchValues().people;
    if (currentRoute() === "stays") renderStays();
    if (currentRoute() === "booking") renderBooking();
    return;
  }
  if (event.target.matches("#stayRegion, #stayCheckInDate, #stayCheckOutDate, [data-stay-filter], #stayMinRooms, #stayMinBaths")) {
    normalizeStaySearchDates();
    renderStays();
  }
  if (event.target.matches("#marketPeople")) renderStores();
  if (event.target.matches("#reviewTarget")) renderReviewKeywords();
});

document.addEventListener("submit", (event) => {
  if (!event.target.matches("[data-home-stay-search]")) return;
  event.preventDefault();
  syncStaySearchPanel();
  navigate("stays");
});

document.addEventListener("input", event => {
  if (!event.target.matches("[data-market-search]")) return;
  state.marketQuery = event.target.value;
  const root = event.target.closest("#marketProducts, #storeDetailContent");
  const results = root?.querySelector("[data-market-results]");
  if (!results || !state.selectedStore) return;
  results.innerHTML = marketProductResults(state.selectedStore);
  refreshIcons();
});

qs("#mtResetDialog")?.addEventListener("cancel", event => {
  if (qs("#mtResetForm [type='submit']").disabled) event.preventDefault();
});
qs("#mtResetForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const dialog = qs("#mtResetDialog");
  const projectId = dialog.dataset.projectId;
  const confirm = event.target.querySelector("[type='submit']");
  const cancel = event.target.querySelector("[data-close-motf-dialog]");
  const message = qs("#mtResetError");
  if (confirm.disabled || !projectId || state.mtProject.id !== projectId) return;
  confirm.disabled = cancel.disabled = true;
  message.hidden = true;
  try {
    if (typeof window.motfResetMtProjectPlan !== "function") throw new Error("로그인 후 다시 시도해주세요.");
    await window.motfResetMtProjectPlan(projectId);
    dialog.close();
    toast("이 MT의 후보와 미확정 비용을 초기화했어요.");
  } catch (error) {
    message.textContent = error.message || "초기화하지 못했어요. 다시 시도해주세요.";
    message.hidden = false;
  } finally {
    confirm.disabled = cancel.disabled = false;
  }
});

document.addEventListener("click", async (event) => {
  const closeButton = event.target.closest("[data-close-motf-dialog]");
  if (closeButton) closeButton.closest("dialog")?.close();
});

qs("#mtProjectForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    title: qs("#mtEditTitle").value.trim(),
    organization_name: qs("#mtEditOrganization").value.trim() || null,
    starts_on: qs("#mtEditStart").value,
    ends_on: qs("#mtEditEnd").value,
    guest_count: Number(qs("#mtEditPeople").value),
    region: qs("#mtEditRegion").value.trim(),
    estimated_budget: Math.max(0, parseMoneyInput(qs("#mtEditBudget").value)),
  };
  if (payload.ends_on <= payload.starts_on) return toast("종료일은 시작일보다 뒤여야 합니다.");
  try {
    const creating = event.target.dataset.mode === "create";
    const saved = creating ? await window.motfCreateMtProject?.(payload) : await window.motfSaveMtProject?.(payload);
    state.mtProject = { ...(creating ? { items: [], itinerary: [], notices: [] } : state.mtProject), ...(saved || payload) };
    const existingIndex = state.mtProjects.findIndex((project) => String(project.id) === String(state.mtProject.id));
    if (existingIndex >= 0) state.mtProjects[existingIndex] = state.mtProject;
    else state.mtProjects.unshift(state.mtProject);
    state.mtProjectMode = "detail";
    qs("#mtProjectDialog").close();
    if (creating) {
      await window.motfHomeDesign?.afterProjectCreated(state.mtProject);
      await window.motfResumeMtSelection?.(state.mtProject);
    }
    renderMyMt();
    toast(creating ? "새 MT가 만들어졌습니다." : "MT 정보가 저장되었습니다.");
  } catch (error) { toast(error.message || "MT 정보를 저장하지 못했습니다."); }
});

qs("#mtItineraryForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = { starts_at: new Date(qs("#mtItineraryTime").value).toISOString(), title: qs("#mtItineraryTitle").value.trim(), place: qs("#mtItineraryPlace").value.trim() || null, note: qs("#mtItineraryNote").value.trim() || null };
  try {
    const saved = await window.motfAddMtItinerary?.(payload) || payload;
    state.mtProject.itinerary = [...(state.mtProject.itinerary || []), saved].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    event.target.reset();
    qs("#mtItineraryDialog").close();
    renderMyMt();
    toast("일정이 추가되었습니다.");
  } catch (error) { toast(error.message || "일정을 추가하지 못했습니다."); }
});

qs("#mtNoticeForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = { title: qs("#mtNoticeTitle").value.trim(), notice_date: qs("#mtNoticeDate").value, body: qs("#mtNoticeBody").value.trim(), is_pinned: qs("#mtNoticePinned").checked };
  try {
    const saved = await window.motfAddMtNotice?.(payload) || payload;
    state.mtProject.notices = [saved, ...(state.mtProject.notices || [])];
    event.target.reset();
    qs("#mtNoticeDialog").close();
    renderMyMt();
    toast("공지가 등록되었습니다.");
  } catch (error) { toast(error.message || "공지를 등록하지 못했습니다."); }
});

qs("#bookingForm").addEventListener("submit", (event) => {
  event.preventDefault();
  toast("결제 준비 모듈을 불러오지 못했습니다. 페이지를 새로고침해주세요.");
});

qs("#orderForm").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!marketCheckoutItems().length) {
    toast("장바구니가 비어 있습니다.");
    return;
  }
  toast("결제 준비 모듈을 불러오지 못했습니다. 페이지를 새로고침해주세요.");
});

qs("#chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = qs("#chatText");
  const attachmentInput = qs("#chatAttachment");
  const text = input.value.trim();
  const attachments = attachmentInput?.files ? [...attachmentInput.files].map((file) => file.name) : [];
  if (!text && !attachments.length) return;
  const thread = state.chats.find((item) => item.id === state.activeChatId);
  thread.messages.push({ from: "user", text, attachments, read: false });
  input.value = "";
  if (attachmentInput) attachmentInput.value = "";
  renderChat();
  const messages = qs("#chatMessages");
  messages.scrollTop = messages.scrollHeight;
});

qs("#activitySubmitForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = qs("#activitySubmitTitle").value.trim();
  if (!title) {
    toast("레크레이션 제목을 입력해주세요.");
    return;
  }
  if (typeof window.motfSubmitRecreation !== "function") {
    toast("추천 접수 기능을 불러오지 못했습니다. 새로고침 후 다시 시도해주세요.");
    return;
  }
  const form = event.currentTarget, button = form.querySelector('[type="submit"]');
  if (button.disabled) return;
  button.disabled = true;
  try { await window.motfSubmitRecreation(form); }
  catch (error) { console.warn(error); toast("추천이 접수되지 않았습니다. 잠시 후 다시 시도해주세요."); }
  finally { button.disabled = false; }
});

qs("#boardWriteForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const selectedBoardId = qs("#boardPostBoard").value;
  const title = qs("#boardPostTitle").value.trim();
  const body = qs("#boardPostBody").value.trim();
  if (!writableCommunityBoards.has(selectedBoardId)) return toast("게시판을 선택해주세요.");
  if (!title || !body) return toast("제목과 내용을 입력해주세요.");
  if (!window.motfSubmitCommunityPost) return toast("글쓰기 기능을 불러오지 못했습니다. 새로고침 후 다시 시도해주세요.");
  const form = event.currentTarget, button = form.querySelector('[type="submit"]');
  if (button.disabled) return;
  button.disabled = true;
  try {
    const saved = await window.motfSubmitCommunityPost(form, { boardId:selectedBoardId, title, body });
    if (saved) {
      closeBoardComposer(true);
      window.motfAddCommunityPost(saved);
      toast("익명 게시글이 등록되었습니다.");
    }
  } catch (error) {
    console.warn(error);
    toast(error.message || "게시글을 등록하지 못했습니다. 다시 시도해주세요.");
  } finally { button.disabled = false; }
});

qs("#activityCommentForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = qs("#activityCommentInput");
  const text = input.value.trim();
  if (!text) return;
  activeActivity().comments.push({ body: text, userId: communityActorId(), replyTo: input.dataset.replyTo || null, createdAt: new Date().toISOString() });
  input.value = "";
  delete input.dataset.replyTo;
  delete input.dataset.replyCommentId;
  input.placeholder = "익명 댓글을 입력하세요";
  renderActivityDetail();
});

qs("#postCommentForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = qs("#postCommentInput");
  const text = input.value.trim();
  if (!text) return;
  activePost().comments.push({ body: text, userId: communityActorId(), replyTo: input.dataset.replyTo || null, createdAt: new Date().toISOString() });
  input.value = "";
  delete input.dataset.replyTo;
  delete input.dataset.replyCommentId;
  input.placeholder = "익명 댓글을 입력하세요";
  renderPostDetail();
});

qs("#reviewForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (window.motfSubmitVerifiedReview) {
    await window.motfSubmitVerifiedReview(event.target);
    return;
  }
  const activeTags = qsa(".tag-chip.active").map((tag) => tag.textContent);
  state.reviews.unshift({
    target: qs("#reviewTarget").value,
    score: state.rating,
    tags: activeTags,
    text: qs("#reviewText").value,
    author: "내 MT 팀",
  });
  qs("#reviewText").value = "";
  renderReviews();
  toast("후기가 등록되었습니다.");
});

qsa(".brand").forEach((brand) => {
  brand.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") navigate("home");
  });
});

function updatePhotoGallery() {
  const image = qs("#photoGalleryImage");
  const caption = qs("#photoGalleryCaption");
  const previous = qs("#photoGalleryPrevious");
  const next = qs("#photoGalleryNext");
  const counter = qs("#photoGalleryCounter");
  const thumbnails = qs("#photoGalleryThumbnails");
  if (!image || !state.gallery.images.length) return;
  state.gallery.index = (state.gallery.index + state.gallery.images.length) % state.gallery.images.length;
  image.src = state.gallery.images[state.gallery.index];
  const previousIndex = (state.gallery.index - 1 + state.gallery.images.length) % state.gallery.images.length;
  const nextIndex = (state.gallery.index + 1) % state.gallery.images.length;
  if (previous) previous.src = state.gallery.images[previousIndex];
  if (next) next.src = state.gallery.images[nextIndex];
  if (counter) counter.textContent = `${state.gallery.index + 1} / ${state.gallery.images.length}`;
  caption.textContent = state.gallery.alt;
  if (thumbnails) {
    thumbnails.innerHTML = state.gallery.images.map((src, index) => `<button type="button" data-gallery-index="${index}" class="${index === state.gallery.index ? "active" : ""}" aria-label="${index + 1}번째 사진"><img src="${src}" alt="" loading="lazy" decoding="async" /></button>`).join("");
    thumbnails.querySelector(".active")?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }
}

document.addEventListener("click", async (event) => {
  const mtFilter = event.target.closest("[data-mt-directory-filter]");
  if (mtFilter) {
    state.mtDirectoryFilter = mtFilter.dataset.mtDirectoryFilter;
    renderMyMt();
    return;
  }
  if (event.target.closest("[data-join-mt-invite]")) {
    const code = window.prompt("받은 초대코드를 입력해주세요.", "")?.trim();
    if (!code) return;
    window.motfAcceptMtInvite?.(code).then((projectId) => {
      state.mtDirectoryFilter = "invited";
      renderMyMt();
      toast("초대받은 MT에 참여했습니다.");
      if (projectId) window.motfSelectMtProject?.(projectId);
    }).catch((error) => toast(error.message || "초대코드를 확인해주세요."));
    return;
  }
  if (event.target.closest("[data-invite-mt-companion]")) {
    window.motfCreateMtInvite?.().then(async (code) => {
      const link = `${window.location.origin}/?route=myMt&invite=${encodeURIComponent(code)}`;
      try { await navigator.clipboard.writeText(link); toast("7일 동안 유효한 초대 링크를 복사했습니다."); }
      catch { window.prompt("아래 초대 링크를 전달해주세요.", link); }
    }).catch((error) => toast(error.message || "초대 링크를 만들지 못했습니다."));
    return;
  }
  if (event.target.closest("[data-share-mt-project]")) {
    window.motfCreateMtInvite?.().then(async (code) => {
      const link = `${window.location.origin}/?route=myMt&invite=${encodeURIComponent(code)}`;
      await shareOrCopy({
        title: state.mtProject?.title || "moTF 내 MT",
        text: "모티프에서 MT 준비 내용을 함께 확인해보세요.",
        url: link,
        successMessage: "7일 동안 유효한 MT 공유 링크를 복사했습니다.",
      });
    }).catch((error) => toast(error.message || "공유 링크를 만들지 못했습니다."));
    return;
  }
  const favoriteEventButton = event.target.closest("[data-toggle-favorite-event]");
  if (favoriteEventButton) {
    favoriteEventButton.disabled = true;
    try {
      const active = await toggleFavoriteEvent(favoriteEventButton.dataset.toggleFavoriteEvent);
      toast(active ? "관심 MOriginal에 저장했습니다." : "관심 MOriginal에서 해제했습니다.");
      renderHomeEvents();
      renderEvents();
      if (currentRoute() === "eventDetail") renderEventDetail();
    } catch (error) {
      toast(error.message || "즐겨찾기를 저장하지 못했습니다.");
    } finally {
      favoriteEventButton.disabled = false;
    }
    return;
  }
  const eventCardButton = event.target.closest("[data-event-id]");
  if (eventCardButton) {
    state.selectedEvent = state.platformEvents.find((item) => String(item.id) === String(eventCardButton.dataset.eventId)) || null;
    navigate("eventDetail");
    return;
  }
  const eventFilterButton = event.target.closest("[data-event-filter]");
  if (eventFilterButton) {
    state.eventFilter = eventFilterButton.dataset.eventFilter;
    qsa("[data-event-filter]").forEach((button) => button.classList.toggle("active", button === eventFilterButton));
    renderEvents();
    return;
  }
  const galleryButton = event.target.closest("[data-open-gallery]");
  if (galleryButton) {
    state.gallery.index = Number(galleryButton.dataset.openGallery || 0);
    updatePhotoGallery();
    qs("#photoGalleryDialog")?.showModal();
    refreshIcons();
    return;
  }
  const galleryMove = event.target.closest("[data-gallery-move]");
  if (galleryMove) {
    state.gallery.index += Number(galleryMove.dataset.galleryMove || 0);
    updatePhotoGallery();
    return;
  }
  const galleryIndex = event.target.closest("[data-gallery-index]");
  if (galleryIndex) {
    state.gallery.index = Number(galleryIndex.dataset.galleryIndex || 0);
    updatePhotoGallery();
    return;
  }
  if (event.target.closest("[data-close-photo-gallery]")) {
    qs("#photoGalleryDialog")?.close();
    return;
  }
  const instagram = event.target.closest("[data-social-instagram]");
  if (instagram) {
    const url = instagram.dataset.url;
    if (!url) {
      event.preventDefault();
      toast("공식 인스타그램 주소를 운영자 화면에서 등록해주세요.");
    } else instagram.href = url;
  }
});

document.addEventListener("keydown", (event) => {
  const stayCard = event.target.closest?.("[data-stay-card-id]");
  if (stayCard && !event.target.closest("button, a, input, select, textarea, label") && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    openStayDetail(stayCard.dataset.stayCardId);
    return;
  }
  const dialog = qs("#photoGalleryDialog");
  if (!dialog?.open) return;
  if (event.key === "ArrowLeft") {
    state.gallery.index -= 1;
    updatePhotoGallery();
  }
  if (event.key === "ArrowRight") {
    state.gallery.index += 1;
    updatePhotoGallery();
  }
});

window.addEventListener("popstate", () => {
  if (appHistoryDepth > 0) appHistoryDepth -= 1;
  routeHistory.pop();
  navigate(routeFromLocation(), { record: false, updateHistory: false });
});

let communityReactionActor = "";
window.addEventListener("motf:routechange", event => {
  if (event.detail?.route !== "postDetail") qs("#communityPostEditor")?.close();
});
window.addEventListener("motf:auth-ready", async (event) => {
  const actor = event.detail?.userId || "";
  if (actor !== communityReactionActor) {
    qs("#communityPostEditor")?.close();
    communityReactionActor = actor;
    for (const [key, summary] of communityReactions) {
      communityReactions.set(key, { ...summary, liked:false });
      syncReactionWidgets(...key.split(":"));
    }
    void loadCommunityReactions("post", communityBoards.flatMap(board => board.posts.map(post => post.id)));
    void loadCommunityReactions("activity", activities.map(activity => activity.id));
    if (currentRoute() === "postDetail") renderPostDetail();
  }
  await Promise.all([loadFavoriteStaysFromDatabase(true), loadFavoriteEventsFromDatabase(true)]);
  refreshFavoriteViews();
  if (currentRoute() === "events") renderEvents();
  if (currentRoute() === "eventDetail") renderEventDetail();
});

window.motfStayDateBounds = stayDateBounds;
(async function boot() {
  preservePendingMtInvite();
  // DB 연결 전 데모 숙소도 1차 운영 지역인 가평 목록에 함께 표시합니다.
  stays = stays.map((stay) => ({ ...stay, region: normalizeStayRegion(stay.region, stay.distance) }));
  initializeStaySearchDefaults();
  try {
    await loadPaymentConfig();
    if (document.readyState === "loading") await new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
    const handledPaymentRedirect = await handleTossRedirect();
    if (!handledPaymentRedirect) {
      navigate(routeFromLocation(), { record: false, updateHistory: false });
    }
    await Promise.all([loadFavoriteStaysFromDatabase(true), loadFavoriteEventsFromDatabase(true)]);
    refreshFavoriteViews();
    updateCartBadge();
    refreshIcons();
  } catch (error) {
    console.warn("결제 설정을 불러오지 못했습니다.", error);
  }
})();
