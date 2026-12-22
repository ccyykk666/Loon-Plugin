// SPDX-License-Identifier: GPL-3.0-only
// Watermark handling adapted from fmz200/wool_scripts, Scripts/xiaohongshu/xiaohongshu.js.
// Modified by ccyykk666, 2026-09-13: rednote endpoints, bounded cache, exact media matching.
// License: https://raw.githubusercontent.com/ccyykk666/Loon-Plugin/main/plugins/rednote/LICENSE

(() => {
  if (!$response.body) return $done({});

  const CACHE_KEY = "ccyykk666.rednote.livePhoto.v1";
  const MAX_ENTRIES = 120;
  const MAX_AGE = 3600000;
  const now = Date.now();
  const path = $request.url.split("?")[0];
  const isFeed = /\/api\/sns\/v1\/note\/imagefeed$/i.test(path);
  const isSave = /\/api\/sns\/v1\/note\/live_photo\/save$/i.test(path);

  const readCache = () => {
    try {
      const list = JSON.parse($persistentStore.read(CACHE_KEY) || "[]");
      return Array.isArray(list)
        ? list.filter((i) => i?.fileId && i?.videoId && i?.url && now - i.time < MAX_AGE).slice(-MAX_ENTRIES)
        : [];
    } catch (_) {
      return [];
    }
  };

  try {
    const body = JSON.parse($response.body);
    if (body.success === false || (body.code !== undefined && body.code !== 0)) return $done({});
    let changed = false;

    if (isFeed && Array.isArray(body.data)) {
      const additions = [];
      for (const group of body.data) {
        for (const note of group?.note_list || []) {
          if (note?.media_save_config?.disable_watermark === false) {
            note.media_save_config.disable_watermark = true;
            changed = true;
          }
          for (const pic of note?.images_list || []) {
            const fileId = pic?.live_photo_file_id;
            const media = pic?.live_photo?.media;
            const stream = media?.stream;
            if (!fileId || !media?.video_id || !stream) continue;
            const src = [stream.h265, stream.h264]
              .flatMap((s) => (Array.isArray(s) ? s : []))
              .find((i) => /^https?:\/\/sns-v\d+\.rednotecdn\.com\/\S+$/i.test(i?.master_url || ""));
            if (src) additions.push({ fileId, videoId: media.video_id, url: src.master_url, time: now });
          }
        }
      }
      if (additions.length) {
        let cache = readCache();
        for (const item of additions) {
          cache = cache.filter((o) => o.fileId !== item.fileId || o.videoId !== item.videoId);
          cache.push(item);
        }
        $persistentStore.write(JSON.stringify(cache.slice(-MAX_ENTRIES)), CACHE_KEY);
      }
    } else if (isSave && Array.isArray(body.data?.datas)) {
      const cache = readCache();
      for (const item of body.data.datas) {
        const src = cache.find((e) => e.fileId === item?.file_id && e.videoId === item?.video_id);
        if (src && item.url !== src.url) {
          item.url = src.url;
          changed = true;
        }
      }
    }

    $done(changed ? { body: JSON.stringify(body) } : {});
  } catch (_) {
    $done({});
  }
})();
