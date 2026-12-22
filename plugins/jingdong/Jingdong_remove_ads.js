(() => {
  if (!$response.body) return $done({});

  const functionId = $request.url.match(/[?&]functionId=([^&#]*)/i)?.[1] || "";
  const arg = typeof $argument === "object" && $argument ? $argument : {};
  const enabled = (name) => {
    if (!(name in arg)) return true;
    const v = arg[name];
    return v === true || v === "true" || v === 1 || v === "1";
  };

  const DELIVER_DROP = new Set(["banner", "jdDeliveryBanner", "noticeFloorTrack", "orderTrackWidget"]);
  const ORDER_DROP = new Set([
    "async_circleTopicFloor",
    "async_takeoutCrossFloor",
    "async_taro_contentGrassUpFloor",
    "bannerFloor",
    "bpDynamicFloor",
    "plusFloor"
  ]);
  const PROFILE_DROP = new Set([
    "bigSaleFloor",
    "buyOften",
    "marketTNFloor",
    "newAttentionCard",
    "newBigSaleFloor",
    "newCardFloor",
    "newStyleAttentionCard",
    "newsFloor",
    "noticeFloor",
    "recommendfloor",
    "simpleCardFloor"
  ]);
  const HOME_DROP = new Set([
    "bottomXview",
    "dynamicIcon",
    "float",
    "hybrid",
    "photoCeiling",
    "ruleFloat",
    "searchIcon",
    "tabBarAtmosphere",
    "topRotate"
  ]);
  const WARE_DROP = new Set([
    "ActivityFloor",
    "bpGiveGifts",
    "bpGjhs2",
    "bpdarenping14",
    "bpyxlc14",
    "cardBenefitLx",
    "preferenceMore"
  ]);
  const GUIDE_DROP = new Set([
    "OrderList_InsuranceTip",
    "OrderList_InsuranceTipExpo",
    "OrderList_QuickEvaluate",
    "OrderList_QuickEvaluateExpo"
  ]);

  const handlers = {
    deliverLayer: cleanTrack,
    orderTrackBusiness: cleanTrack,
    myOrderInfo: cleanMyOrderInfo,
    newUserAllOrderList: cleanOrderList,
    personinfoBusiness: cleanProfile,
    myjdSetBusiness: cleanSettings,
    welcomeHome: cleanHome,
    wareBusiness: cleanWare,
    queryEvaluateFloors: cleanEvaluate,
    uniformRecommend: cleanRecommend
  };

  const handler = handlers[functionId];
  if (!handler) return $done({});

  try {
    const obj = JSON.parse($response.body);
    return $done(handler(obj) === false ? {} : { body: JSON.stringify(obj) });
  } catch (_) {
    return $done({});
  }

  function cleanTrack(obj) {
    delete obj.bannerInfo;
    if (functionId === "orderTrackBusiness" && obj.others && "showRecommendation" in obj.others) {
      obj.others.showRecommendation = false;
    }
    if (Array.isArray(obj.floors)) {
      obj.floors = obj.floors.filter((f) => !DELIVER_DROP.has(f?.mId));
      for (const f of obj.floors) {
        if (f?.mId === "orderTrackList" && f.data?.allPackages) delete f.data.allPackages;
      }
    }
  }

  function cleanMyOrderInfo(obj) {
    const clean = (floors) => {
      if (!Array.isArray(floors)) return floors;
      return floors.filter((f) => {
        if (ORDER_DROP.has(f?.mId)) return false;
        if (f?.mId === "customerServiceFloor" && f.data?.moreText) {
          delete f.data.moreIcon;
          delete f.data.moreIcon_dark;
          f.data.moreText = " ";
        }
        return true;
      });
    };
    obj.floors = clean(obj.floors);
    if (obj.data) obj.data.floors = clean(obj.data.floors);
    if (obj.data?.ctx) {
      delete obj.data.ctx.lotteryMap;
      delete obj.data.ctx.adBannerInfo;
      delete obj.data.ctx.orderDetailGuide;
    }
  }

  function cleanOrderList(obj) {
    for (const tab of obj.listNavigationTabList || []) {
      const id = String(tab?.tabId);
      if (id === "2") {
        Object.assign(tab, {
          tabIconUrl: "",
          tabIconDarkUrl: "",
          tabIconWidth: 0,
          tabIconHeight: 0,
          deliveryLottieMap: {},
          deliveryLottieUrl: "",
          iosDeliveryLottieUrl: "",
          showDeliveryClose: false
        });
      } else if (id === "3") {
        Object.assign(tab, {
          tabIconUrl: "",
          tabIconDarkUrl: "",
          tabIconWidth: 0,
          tabIconHeight: 0,
          carouselIconList: [],
          carouselIconDarkList: [],
          carouselNum: 0
        });
      }
    }
    for (const order of obj.orderList || []) {
      const g = order?.operateGuideFloor;
      if (GUIDE_DROP.has(g?.clickPoint) || GUIDE_DROP.has(g?.exPoint)) {
        delete order.operateGuideFloor;
      }
      for (const btn of order?.buttons || []) {
        if (btn?.btnEvent?.clickPoint === "OrderList_CommentsShare" && btn.businessMap) {
          delete btn.businessMap.cancelDetainText;
        }
      }
    }
  }

  function cleanProfile(obj) {
    const clean = (floors) => {
      if (!Array.isArray(floors)) return floors;
      return floors.filter((f) => {
        const id = f?.mId;
        if (PROFILE_DROP.has(id)) return false;
        if (id === "marketTNFloorNew") {
          const tn = f.data?.tnData;
          if (Array.isArray(tn?.nodes) || Array.isArray(tn?.cardListStatic)) return false;
          if (tn) {
            delete tn.concisePlusInfo;
            delete tn.newsInfo;
            if (tn.commentRemindInfo?.infos?.length) tn.commentRemindInfo.infos = [];
          }
        } else if (id === "basefloorinfo" && f.data) {
          delete f.data.commonPopup;
          delete f.data.commonPopup_dynamic;
          delete f.data.floatLayer;
          if (f.data.commonTips?.length) f.data.commonTips = [];
          if (f.data.commonWindows?.length) f.data.commonWindows = [];
        } else if (id === "orderIdFloor" && f.data?.commentRemindInfo?.infos?.length) {
          f.data.commentRemindInfo.infos = [];
        } else if (id === "userinfo" && f.data) {
          delete f.data.newPlusBlackCard;
        }
        return true;
      });
    };
    obj.floors = clean(obj.floors);
    if (obj.others) obj.others.floors = clean(obj.others.floors);
  }

  function cleanSettings(obj) {
    if (!Array.isArray(obj.floors)) return false;
    obj.floors = obj.floors.filter(
      (f) => f?.refId !== "TN_settingsToolFloors" && !f?.data?.nodes?.some((n) => n?.functionId === "changyonggongju")
    );
    for (const f of obj.floors) {
      if (!String(f?.tnConfig?.templateId || "").includes("jdmine_setting_menu")) continue;
      for (const node of f.data?.nodes || []) {
        if (node?.functionId === "i18n") continue;
        if (node?.subtitle && typeof node.subtitle === "object") node.subtitle.value = "";
        if ("showRedDot" in node) node.showRedDot = 0;
        if ("redDotType" in node) node.redDotType = 0;
      }
    }
  }

  function cleanHome(obj) {
    if (Array.isArray(obj.floorList)) {
      obj.floorList = obj.floorList.filter((f) => !HOME_DROP.has(f?.type));
    }
    if (obj.webViewFloorList?.length) obj.webViewFloorList = [];
    delete obj.promotionTabs;
    const tabs = obj.multipleTabs?.content?.data;
    if (Array.isArray(tabs)) {
      const delivery = tabs.find((t) => Number(t?.id) === 495057);
      if (delivery) {
        Object.assign(delivery, { labelNormal: "", labelDark: "", labelDeep: "", keepLabel: 0, labelWidth: 40 });
      }
      obj.multipleTabs.content.data = tabs.filter((t) => Number(t?.id) !== 482858 && Number(t?.tabType) !== 3);
    }
  }

  function cleanWare(obj) {
    const data = obj.commonBaseInfo?.data;
    if (data) {
      delete data.liveInfo;
      delete data.floatingAssistant;
      delete data.aigcFloorId;
      delete data.aigcBizInfo;
      if (data.asynContext && "avoidLive" in data.asynContext) data.asynContext.avoidLive = true;
      if ("aigcFlag" in data) data.aigcFlag = false;
      if ("aigcFlagV2" in data) data.aigcFlagV2 = false;
      for (const item of data.daJiaPing?.floorQoList || []) {
        if ("aiOverview" in item) item.aiOverview = "0";
      }
    }
    if (obj.shareData?.statusInfo) obj.shareData.statusInfo.livewindow = false;
    if (Array.isArray(obj.floors)) obj.floors = obj.floors.filter((f) => !WARE_DROP.has(f?.mId));
  }

  function cleanEvaluate(obj) {
    if (!obj.result || typeof obj.result !== "object") return false;
    for (const sec of Object.values(obj.result)) {
      if (!sec || typeof sec !== "object") continue;
      if ("AIcomment" in sec) sec.AIcomment = "0";
      delete sec.aiCommentInfo;
      if (sec.commentIconInfo) {
        delete sec.commentIconInfo.aiTitleIcon;
        delete sec.commentIconInfo.darkAiTitleIcon;
      }
      for (const key of ["semanticTagList", "tagStatisticsinfoList"]) {
        for (const item of sec[key] || []) delete item?.aiCommentInfo;
      }
    }
  }

  function cleanRecommend(obj) {
    const raw = typeof $request.body === "string" ? $request.body : "";
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch (_) {}
    const ctx = `${raw}\n${decoded}`;
    const headers = $request.headers || {};
    const refererKey = Object.keys(headers).find((k) => k.toLowerCase() === "x-referer-page");
    const referer = String(headers[refererKey] || "");
    const adIds = String(obj.adIds || "");

    const isOrder =
      ctx.includes("JDOrderTest_p_detail") ||
      ctx.includes("JDOrderTest_p_orderlist") ||
      adIds === "2338" ||
      adIds === "4262";
    const isLogistics =
      referer === "JDOrderTrackBigMapViewController" ||
      (/"source"\s*:\s*4\s*[,}]/.test(ctx) && ctx.includes('"dlvAddr"'));
    const isMessage =
      ctx.includes("NavigationBar_DeployButton") ||
      ctx.includes('"source":101') ||
      adIds === "50840" ||
      (Array.isArray(obj.tabs) && obj.tabTnInfo);

    if (!((enabled("OrderAds") && (isOrder || isLogistics)) || isMessage)) return false;

    if (Array.isArray(obj.wareInfoList)) obj.wareInfoList = [];
    if (Array.isArray(obj.tabs)) obj.tabs = [];
    if (obj.tabTnInfo) obj.tabTnInfo = {};
    if ("adIds" in obj) obj.adIds = "";
    delete obj.title;
    delete obj.dmTitle;
  }
})();
