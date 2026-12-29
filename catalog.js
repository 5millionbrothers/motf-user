(function loadPublicCatalog() {
  const client = window.motfSupabase;
  if (typeof window.motfApplyCatalog !== "function") return;
  if (!client) {
    window.motfApplyCatalog([], [], { error: true });
    return;
  }

  const stayFallback = "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1200&q=82";
  const marketFallback = "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=82";
  const roomFallback = "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=82";
  const serviceRegionMap = new Map();
  const homeProductMap = new Map();
  const productFallback = "https://images.unsplash.com/photo-1606787366850-de6330128bfc?auto=format&fit=crop&w=1200&q=82";
  const daesungId = "d5513697-7341-4cc6-a16b-781caf6b902d";
  const labelRoot = "/assets/market/daesung/disclosures/";
  const unlistedDaesungIds = new Set([
    "3574f59d-ff14-545e-9faf-cd1c813a501b",
    "a9ab6a62-10fe-5d05-b420-6daee67ee4a4",
    "11ed9377-1542-5784-8f39-f1db37e46328",
  ]);
  const facilityLabels = {
    barbecue: "야외바베큐",
    outdoor: "야외바베큐",
    pool: "수영장",
    parking: "주차장",
    karaoke: "노래방/마이크",
    mic: "노래방/마이크",
    screen: "TV/화면",
    field: "야외운동장",
    kitchen: "취사시설",
  };
  const text = (value) => window.motfEscapeHtml?.(value) ?? String(value ?? "");
  const marketText = (value) => text(String(value ?? "").replace(/코카[-‐‑–]콜라/g, "코카콜라"));
  const imageUrl = (value, fallback) => {
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) ? url.href : fallback;
    } catch {
      return fallback;
    }
  };

  function regionOf(business) {
    const rawRegion = business.region || business.address?.split(/[ ,]/).filter(Boolean)[0] || "지역 미정";
    return text(window.motfNormalizeStayRegion?.(rawRegion, business.address) || rawRegion);
  }

  function locationOf(business) {
    if (business.latitude == null || business.longitude == null || business.latitude === "" || business.longitude === "") return null;
    const lat = Number(business.latitude);
    const lng = Number(business.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return { lat, lng };
  }

  function buildStay(business, offerings) {
    const rooms = offerings.map((item) => ({
      id: item.id,
      name: text(item.name),
      capacity: item.max_people ? `최대 ${item.max_people}명` : "인원 문의",
      basePeople: Number(item.base_people ?? item.min_people) || 0,
      maxPeople: Number(item.max_people) || 0,
      extraPersonFee: Number(item.extra_person_fee) || 0,
      seasonalPrices: {
        offseasonWeekday: Number(item.offseason_weekday_price ?? item.price) || 0,
        offseasonWeekend: Number(item.offseason_weekend_price ?? item.price) || 0,
        shoulderWeekday: Number(item.shoulder_weekday_price ?? item.price) || 0,
        shoulderWeekend: Number(item.shoulder_weekend_price ?? item.price) || 0,
        peakWeekday: Number(item.peak_weekday_price ?? item.price) || 0,
        peakWeekend: Number(item.peak_weekend_price ?? item.price) || 0,
      },
      bathroomCount: Number(item.bathroom_count) || 0,
      bathroomGenderSeparated: Boolean(item.bathroom_gender_separated),
      bathroomNote: text(item.bathroom_note || ""),
      price: Number(item.price) || 0,
      image: imageUrl(item.image_url || business.cover_image_url, roomFallback),
      images: (item.image_urls || []).map((url) => imageUrl(url, roomFallback)),
      features: item.feature_summary?.length ? item.feature_summary.slice(0, 3).map(text) : [],
      amenityDetails: Array.isArray(item.amenity_details) ? item.amenity_details : [],
      detailSections: item.detail_sections && typeof item.detail_sections === "object" ? item.detail_sections : {},
    }));
    const image = business.cover_image_url || business.gallery_image_urls?.[0] || rooms[0]?.image || stayFallback;
    const amenities = (business.facilities || []).map((key) => facilityLabels[key] || text(key));
    const fullIntro = text(business.description || "단체 행사 이용이 가능한 제휴 숙소입니다.");
    const shortIntro = text(business.short_description || String(business.description || "").slice(0, 140) || "단체 행사 이용이 가능한 제휴 숙소입니다.");
    return {
      id: business.id,
      displayOrder: Number.isFinite(Number(business.display_order)) ? Number(business.display_order) : 3,
      discoveryWeight: Math.max(0, Math.min(3, Number.isFinite(Number(business.discovery_weight)) ? Number(business.discovery_weight) : 1)),
      isFeatured: Boolean(business.is_featured),
      name: text(business.business_name),
      phone: String(business.phone || ""),
      region: regionOf(business),
      regions: serviceRegionMap.get(business.id) ?? null,
      price: Math.min(...rooms.map((room) => room.price)),
      maxPeople: Math.max(...rooms.map((room) => Number(room.capacity.match(/\d+/)?.[0] || 40))),
      rating: 0,
      reviews: 0,
      distance: text(business.address || "주소 문의"),
      address: text(business.address || ""),
      location: locationOf(business),
      detailTags: [...new Set([
        ...(business.nearby_tags || []),
        ...(business.facilities || []),
        ...(business.station_distance_m != null && Number(business.station_distance_m) <= 500 ? ["station"] : []),
        ...(business.convenience_distance_m != null && Number(business.convenience_distance_m) <= 500 ? ["convenience"] : []),
      ])],
      stationDistanceM: business.station_distance_m == null ? null : Number(business.station_distance_m),
      convenienceDistanceM: business.convenience_distance_m == null ? null : Number(business.convenience_distance_m),
      roomCount: Number(business.room_count) || rooms.length,
      bathCount: Number(business.bath_count) || 0,
      image,
      images: [...new Set([image, ...(business.gallery_image_urls || []), ...rooms.flatMap((room) => room.images || [room.image])])],
      intro: shortIntro,
      fullIntro,
      highlights: Array.isArray(business.highlight_summary) ? business.highlight_summary.slice(0, 3).map(text) : amenities.slice(0, 3),
      amenities: amenities.length ? amenities : ["상세 시설은 사장님에게 문의해주세요."],
      amenityDetails: Array.isArray(business.amenity_details) ? business.amenity_details : [],
      shoulderSeasonRanges: Array.isArray(business.shoulder_season_ranges) ? business.shoulder_season_ranges : [],
      peakSeasonRanges: Array.isArray(business.peak_season_ranges) ? business.peak_season_ranges : [],
      sharedBathroomCount: Number(business.shared_bathroom_count) || 0,
      sharedBathroomGenderSeparated: Boolean(business.shared_bathroom_gender_separated),
      sharedBathroomNote: text(business.shared_bathroom_note || ""),
      extraFees: Array.isArray(business.extra_fees) ? business.extra_fees : [],
      fees: Array.isArray(business.extra_fees) && business.extra_fees.length
        ? business.extra_fees.map((fee) => text(`${fee.label || "추가요금"}${fee.amount ? ` ${Number(fee.amount).toLocaleString("ko-KR")}원` : ""}${fee.detail ? ` · ${fee.detail}` : ""}`))
        : ["추가금은 현장에서 확인 후 숙소 현장에서 직접 결제합니다."],
      refundPolicy: business.refund_policy,
      rooms,
    };
  }

  function buildStore(business, offerings, disclosures) {
    const daesung = business.id === daesungId;
    const products = offerings.filter(item => !daesung || !unlistedDaesungIds.has(item.id)).map(item => {
      const entry = daesung ? disclosures[item.id] : null;
      const release = entry?.sourceName === item.name && entry?.sourceUnit === item.unit ? entry : null;
      const rawDetails = item.detail_sections && typeof item.detail_sections === "object" ? item.detail_sections : {};
      const unit = release?.unit || item.unit || "1개";
      const manufacturer = release?.manufacturer || item.detail_sections?.manufacturer;
      const photos = (Array.isArray(release?.photos) ? release.photos : []).filter(file => /^label-\d{3}\.webp$/.test(file)).map(file => labelRoot + file);
      const cover = /^label-\d{3}\.webp$/.test(release?.coverPhoto || "") ? labelRoot + release.coverPhoto : null;
      return {
        id: item.id,
        category: text(item.category || "기타"),
        name: marketText(release?.name || rawDetails.productDisplayName || item.name),
        unit: text(unit),
        price: Number(item.price) || 0,
        origin: text(release?.origin || item.origin || "업체 제공 상품"),
        manufacturer: release?.manufacturer ? marketText(manufacturer) : marketText(item.detail_sections?.manufacturer),
        cardName: release?.cardName ? marketText(release.cardName) : "",
        groupKey: text(release?.groupKey || rawDetails.productGroupKey || ""),
        variantLabel: text(release?.variantLabel || release?.unit || rawDetails.variantLabel || unit),
        image: cover || imageUrl(item.image_url || business.cover_image_url, productFallback),
        images: cover ? [cover] : (item.image_urls || []).map((url) => imageUrl(url, productFallback)),
        detail: marketText(release?.unit && !rawDetails.quantityUnit
          ? [manufacturer, unit].filter(Boolean).join(" · ")
          : item.description || "상세 내용은 마트에 문의해주세요."),
        detailSections: release?.detail ? { ...rawDetails, ...release.detail } : rawDetails,
        nutritionInfo: item.nutrition_info && typeof item.nutrition_info === "object" ? item.nutrition_info : {},
        disclosure: photos.length ? {
          photos, reference: release.reference === true, fields: release.reference === true ? [] : (release.fields || []), note: release.note || "",
        } : null,
        extraDisclosureFacts: release?.facts || [],
        isAlcohol: Boolean(item.is_alcohol),
        isSourceCalibrated: item.detail_sections?.catalogVersion === "20261026",
        isCutout: Boolean(
          String(item.detail_sections?.importSource || "").startsWith("google-sheet:")
          && String(item.image_url || "").includes("/assets/market/daesung/")
        ),
        stockQuantity: item.stock_quantity == null ? null : Number(item.stock_quantity),
      };
    });
    return {
      id: business.id,
      displayOrder: Number.isFinite(Number(business.display_order)) ? Number(business.display_order) : 3,
      discoveryWeight: Math.max(0, Math.min(3, Number.isFinite(Number(business.discovery_weight)) ? Number(business.discovery_weight) : 1)),
      isFeatured: Boolean(business.is_featured),
      name: text(business.business_name),
      region: regionOf(business),
      type: "moTF 제휴 마트",
      phone: String(business.phone || ""),
      address: text(business.address || ""),
      rating: 0,
      location: locationOf(business),
      image: imageUrl(business.cover_image_url, products[0]?.image || marketFallback),
      intro: text(business.description || "단체 행사 물품을 준비할 수 있는 제휴 마트입니다."),
      recommendedSets: Array.isArray(business.recommended_sets) ? business.recommended_sets : [],
      homeProductIds: homeProductMap.get(business.id) ?? null,
      products,
    };
  }

  function stableDailyScore(id, weight) {
    const seed = `${new Date().toISOString().slice(0, 10)}:${id}`;
    let hash = 2166136261;
    for (let index = 0; index < seed.length; index += 1) {
      hash ^= seed.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    const random = ((hash >>> 0) + 1) / 4294967297;
    return Math.pow(random, 1 / Math.max(1, Number(weight) || 1));
  }

  function rankCatalog(items) {
    return [...items].sort((left, right) => {
      if (left.isFeatured !== right.isFeatured) return left.isFeatured ? -1 : 1;
      if (left.displayOrder !== right.displayOrder) return left.displayOrder - right.displayOrder;
      if ((left.discoveryWeight === 0) !== (right.discoveryWeight === 0)) return left.discoveryWeight === 0 ? 1 : -1;
      return stableDailyScore(right.id, right.discoveryWeight) - stableDailyScore(left.id, left.discoveryWeight);
    });
  }

  (async () => {
    let [businessResult, offeringResult, regionResult, homeProductResult, disclosureResult] = await Promise.all([
      client.from("businesses")
        .select("id, business_type, business_name, phone, address, description, short_description, highlight_summary, highlight_keys, region, cover_image_url, gallery_image_urls, facilities, approval_status, latitude, longitude, location_verified_at, station_distance_m, convenience_distance_m, nearby_tags, room_count, bath_count, shared_bathroom_count, shared_bathroom_gender_separated, shared_bathroom_note, shoulder_season_ranges, peak_season_ranges, amenity_details, extra_fees, refund_policy, recommended_sets, is_featured, display_order, discovery_weight")
        .eq("approval_status", "approved"),
      client.from("offerings")
        .select("id, business_id, name, description, price, is_active, max_people, min_people, base_people, extra_person_fee, unit, category, image_url, image_urls, sort_order, feature_summary, amenity_details, detail_sections, origin, nutrition_info, is_alcohol, stock_quantity, offseason_weekday_price, offseason_weekend_price, shoulder_weekday_price, shoulder_weekend_price, peak_weekday_price, peak_weekend_price, bathroom_count, bathroom_gender_separated, bathroom_note")
        .eq("is_active", true)
        .order("sort_order"),
      client.rpc('list_business_service_regions'),
      client.rpc('list_market_home_products'),
      fetch(labelRoot + "index.json?v=20261123-r2").then(response => response.ok ? response.json() : {}).catch(() => ({})),
    ]);
    if (!regionResult.error) (regionResult.data || []).forEach(item => serviceRegionMap.set(item.business_id,item.regions || []));
    if (!homeProductResult.error) (homeProductResult.data || []).forEach(item => homeProductMap.set(item.business_id,item.offering_ids || []));
    else console.warn('홈 추천 상품 설정을 불러오지 못했습니다.',homeProductResult.error.message);

    // 새 DB 열과 프론트 배포 순서가 잠시 엇갈려도 전체 카탈로그가 사라지지 않도록
    if (businessResult.error?.code === "42501") {
      businessResult = await client.from("businesses")
        .select("id, business_type, business_name, address, description, short_description, highlight_summary, highlight_keys, region, cover_image_url, gallery_image_urls, facilities, approval_status, latitude, longitude, location_verified_at, station_distance_m, convenience_distance_m, nearby_tags, room_count, bath_count, shared_bathroom_count, shared_bathroom_gender_separated, shared_bathroom_note, shoulder_season_ranges, peak_season_ranges, amenity_details, extra_fees, refund_policy, recommended_sets, is_featured, display_order, discovery_weight")
        .eq("approval_status", "approved");
    }
    // 직전 스키마로 한 번만 폴백한다. 새 기능은 migration 50 적용 후 자동 활성화된다.
    if (businessResult.error) {
      businessResult = await client.from("businesses")
        .select("id, business_type, business_name, address, description, region, cover_image_url, gallery_image_urls, facilities, approval_status, latitude, longitude, location_verified_at, station_distance_m, convenience_distance_m, nearby_tags, room_count, bath_count, amenity_details, extra_fees, refund_policy, recommended_sets")
        .eq("approval_status", "approved");
    }
    if (offeringResult.error) {
      offeringResult = await client.from("offerings")
        .select("id, business_id, name, description, price, is_active, max_people, min_people, unit, category, image_url, image_urls, sort_order, feature_summary, amenity_details, detail_sections, origin, nutrition_info, is_alcohol, stock_quantity")
        .eq("is_active", true)
        .order("sort_order");
    }

    if (businessResult.error || offeringResult.error) {
      console.warn("실제 제휴처 목록을 불러오지 못했습니다.", businessResult.error || offeringResult.error);
      window.motfApplyCatalog([], [], { error: true });
      return;
    }

    const businesses = businessResult.data || [];
    const offerings = offeringResult.data || [];
    // PC uses equal random exposure unless an active campaign applies.
    let exposureCampaigns = [];
    if (window.innerWidth >= 1024) {
      const result = await client.from("stay_exposure_campaigns").select("business_id,mode,scope,weight,priority,starts_at,ends_at,enabled");
      if (result.error) console.warn("기간별 숙소 노출 설정을 불러오지 못했습니다.", result.error.message);
      else exposureCampaigns = result.data || [];
    }
    const randomScores = new Map();
    window.motfRankStayExposure = function(items, surface) {
      if (window.innerWidth < 1024) return items;
      const now = Date.now();
      const campaignFor = (id) => exposureCampaigns.find(c => c.business_id === id && c.enabled && c.mode !== 'random'
        && (c.scope === 'both' || c.scope === surface) && new Date(c.starts_at).getTime() <= now && new Date(c.ends_at).getTime() > now);
      const scored = items.map(item => {
        const campaign = campaignFor(item.id);
        const key = `${surface}:${item.id}`;
        if (!randomScores.has(key)) randomScores.set(key, Math.max(Number.EPSILON, Math.random()));
        return { item, fixed: campaign?.mode === 'fixed', priority: Number(campaign?.priority || 1),
          score: -Math.log(randomScores.get(key)) / (campaign?.mode === 'weighted' ? Number(campaign.weight) : 1) };
      });
      return scored.sort((a,b) => Number(b.fixed)-Number(a.fixed) || (a.fixed && b.fixed ? a.priority-b.priority : 0) || a.score-b.score).map(x=>x.item);
    };
    const stayItems = businesses
      .filter((business) => business.business_type === "stay")
      .map((business) => buildStay(business, offerings.filter((item) => item.business_id === business.id)))
      .filter((business) => business.rooms.length);
    const stays = window.innerWidth >= 1024 ? window.motfRankStayExposure(stayItems, 'list') : rankCatalog(stayItems);
    const stores = rankCatalog(businesses
      .filter((business) => business.business_type === "market")
      .map((business) => buildStore(business, offerings.filter((item) => item.business_id === business.id), disclosureResult || {})));

    window.motfApplyCatalog(stays, stores);
  })().catch(error => {
    console.warn("제휴처 목록을 불러오지 못했습니다.",error);
    window.motfApplyCatalog([], [], { error: true });
  });
})();
