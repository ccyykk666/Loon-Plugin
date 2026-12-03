(() => {
  if (!$response.body) return $done({});

  const url = $request.url;
  const USER_CENTER_DROP = new Set([
    "personal_vip",
    "ic_profile_wallpaper",
    "personal_accessrecord",
    "personal_topic",
    "personal_wallpaper"
  ]);

  const walk = (value, fn) => {
    if (!value || typeof value !== "object") return;
    fn(value);
    if (Array.isArray(value)) {
      for (const item of value) walk(item, fn);
    } else {
      for (const key of Object.keys(value)) walk(value[key], fn);
    }
  };

  const cleanMember = (node) => {
    if (typeof node.screen_name !== "string" && !("mbtype" in node) && !("mbrank" in node)) return;
    if (Array.isArray(node.icons)) {
      node.icons = node.icons.filter((i) => String(i?.name || "").toLowerCase() !== "vip");
    }
    for (const k of ["mbtype", "mbrank", "svip", "vvip"]) {
      if (k in node) node[k] = 0;
    }
  };

  try {
    const body = JSON.parse($response.body);
    let memberCleaned = false;

    if (url.includes("/2/comments/build_comments")) {
      walk(body, (node) => {
        if (Array.isArray(node.url_struct)) {
          node.url_struct = node.url_struct.filter((i) => {
            const target = String(i?.ori_url || i?.url || i?.scheme || "");
            const log = String(i?.actionlog?.ext || "");
            return !target.includes("sinaweibo://searchall") && !log.includes("search_high_lights:");
          });
          if (!node.url_struct.length) delete node.url_struct;
        }
        if (typeof node.analysis_extra === "string" && node.analysis_extra.includes("search_high_lights:")) {
          node.analysis_extra = node.analysis_extra
            .split("|")
            .filter((p) => !p.startsWith("search_high_lights:"))
            .join("|");
        }
        if ("ad_from_comment" in node) node.ad_from_comment = true;
        cleanMember(node);
      });
      memberCleaned = true;
    } else if (/\/2\/statuses\/(?:friends\/timeline|unread_hot_timeline|container_timeline_(?:hot|topic))/.test(url)) {
      delete body.advertises;
      delete body.ad;
      delete body.ad_version_2_weibo;
      if (Array.isArray(body.statuses)) body.statuses = body.statuses.filter((s) => s?.ad_marked !== true);
      if (Array.isArray(body.items)) {
        body.items = body.items.filter((i) => (i?.data || i?.mblog)?.ad_marked !== true);
      }
    } else if (url.includes("/2/statuses/container_detail")) {
      const items = body.pageHeader?.data?.items;
      if (Array.isArray(items)) {
        body.pageHeader.data.items = items.filter((i) => i?.data?.itemid !== "top_searching");
      }
    } else if (url.includes("/2/cardlist")) {
      if (Array.isArray(body.cards)) {
        body.cards = body.cards.filter((card) => {
          if (card?.mblog?.ad_marked === true) return false;
          if (Array.isArray(card?.card_group)) {
            card.card_group = card.card_group.filter((c) => c?.mblog?.ad_marked !== true);
            if (!card.card_group.length) return false;
          }
          return true;
        });
      }
    } else if (/[?&]a=user_center(?:&|$)/.test(url)) {
      if (Array.isArray(body.data?.cards)) {
        body.data.cards = body.data.cards.filter((card) => {
          if (!Array.isArray(card?.items)) return false;
          card.items = card.items.filter((i) => !USER_CENTER_DROP.has(i?.type));
          return card.items.length > 0;
        });
      }
    }

    if (!memberCleaned) walk(body, cleanMember);
    $done({ body: JSON.stringify(body) });
  } catch (_) {
    $done({});
  }
})();
