import { z } from "zod";
import { useState, useEffect, useMemo } from "react";
import { workSchema, type Work } from "../schema";
export const widgetSchema = z.object({
  id: z
    .string()
    .regex(/^widget-[a-zA-Z0-9-]+$/)
    .max(80),
  type: z.enum(["calendar", "clock", "weather", "notes", "battery"]),
  size: z.enum(["small", "medium", "large"]),
});
export const layoutSchema = z
  .object({
    version: z.literal(1),
    workId: z.string(),
    previewLayoutRevision: z.number().int().min(0).default(0),
    apps: workSchema.shape.apps,
    widgets: z.array(widgetSchema).max(24),
    order: z.array(z.string().max(150)).max(500),
    cleared: z.array(z.string()).max(100),
    positions: z
      .record(
        z.string().max(150),
        z.object({
          page: z.number().int().min(0).max(19),
          x: z.number().int().min(0).max(3),
          y: z.number().int().min(0).max(5),
        }),
      )
      .default({}),
  })
  .strict();
export type DeviceLayout = z.infer<typeof layoutSchema>;
export type Widget = z.infer<typeof widgetSchema>;
export type AppConfig = Work["apps"][number];
export function ensureAppStore(work: Work): Work {
  return work.apps.some((a) => a.id === "appstore")
    ? work
    : {
        ...work,
        apps: [
          ...work.apps,
          {
            id: "appstore",
            name: "App Store",
            installed: true,
            visible: true,
            dock: false,
            folder: "",
            icon: "",
          },
        ],
      };
}
// 桌面第二页的 App（由新到旧依次放入第 2 页固定坐标）
const SECOND_PAGE_APPS = [
  "bilibili",
  "alipay",
  "taobao",
  "delivery",
  "health",
  "wallet",
];
// 出厂即卸载的 App（可在 App Store 重新下载）；用户主动重装后不再强制卸载
const FACTORY_UNINSTALLED = new Set(["qq", "youtube"]);
// 第三批出厂卸载：「指南針」（Safari 羅盤圖標）/ bilibili（B站）
const FACTORY_UNINSTALLED_V11 = new Set(["safari", "bilibili"]);
// 第四批出厂卸载：「錢包」（Wallet）
const FACTORY_UNINSTALLED_V12 = new Set(["wallet"]);
// 第五批出厂卸载：「健康」（Health）
const FACTORY_UNINSTALLED_V13 = new Set(["health"]);
export function defaultLayout(input: Work): DeviceLayout {
  const w = ensureAppStore(input);
  const positions: DeviceLayout["positions"] = {};
  const factoryUninstalled = new Set([
    ...FACTORY_UNINSTALLED,
    ...FACTORY_UNINSTALLED_V11,
    ...FACTORY_UNINSTALLED_V12,
    ...FACTORY_UNINSTALLED_V13,
  ]);
  if (w.id === "ui-test-phone-v2") {
    const page2 = SECOND_PAGE_APPS.filter((id) => !factoryUninstalled.has(id));
    page2.forEach((id, n) => {
      positions[id] = { page: 1, x: n % 4, y: Math.floor(n / 4) };
    });
    // 補齊第二頁空缺：spotify 緊隨其後，消除首位空格
    positions["spotify"] = {
      page: 1,
      x: page2.length % 4,
      y: Math.floor(page2.length / 4),
    };
    // QQ音乐 与 Spotify 互换位置：Spotify 到首页原 QQ音乐 位，QQ音乐 到第二页原 Spotify 位
    positions["spotify"] = { page: 0, x: 0, y: 2 };
    positions["music"] = { page: 1, x: 3, y: 0 };
    // 支付宝放到微信右侧
    positions["alipay"] = { page: 0, x: 2, y: 0 };
    // 抖音移到第一页（与游戏互换位置）
    positions["douyin"] = { page: 0, x: 3, y: 3 };
    positions["game"] = { page: 1, x: 0, y: 0 };
  }
  return {
    version: 1,
    workId: w.id,
    previewLayoutRevision: w.id === "ui-test-phone-v2" ? 17 : 0,
    apps: structuredClone(w.apps)
      .sort((a, b) => (a.id === "appstore" ? -1 : b.id === "appstore" ? 1 : 0))
      .map((a) => {
        if (a.id === "appstore")
          return { ...a, installed: true, visible: true, folder: "", dock: false };
        // 「聯絡人」（通訊錄）出廠即卸載，可在 App Store 重新下載
        if (w.id === "ui-test-phone-v2" && a.id === "contacts")
          return { ...a, installed: false, visible: false, dock: false, folder: "" };
        // YouTube / QQ 出廠即卸載，可在 App Store 重新下載
        if (w.id === "ui-test-phone-v2" && FACTORY_UNINSTALLED.has(a.id))
          return { ...a, installed: false, visible: false, dock: false, folder: "" };
        // Safari（指南針圖標）/ bilibili（B站）出廠即卸載，可在 App Store 重新下載
        if (w.id === "ui-test-phone-v2" && FACTORY_UNINSTALLED_V11.has(a.id))
          return { ...a, installed: false, visible: false, dock: false, folder: "" };
        // 「錢包」（Wallet）出廠即卸載，可在 App Store 重新下載
        if (w.id === "ui-test-phone-v2" && FACTORY_UNINSTALLED_V12.has(a.id))
          return { ...a, installed: false, visible: false, dock: false, folder: "" };
        // 「健康」（Health）出廠即卸載，可在 App Store 重新下載
        if (w.id === "ui-test-phone-v2" && FACTORY_UNINSTALLED_V13.has(a.id))
          return { ...a, installed: false, visible: false, dock: false, folder: "" };
        return a;
      }),
    widgets: [],
    order: [],
    cleared: [],
    positions,
  };
}
export function validateLayout(raw: unknown, input: Work) {
  const w = ensureAppStore(input);
  const layout = layoutSchema.parse(raw);
  if (layout.workId !== w.id) throw Error("布局属于其他作品");
  const known = new Set(w.apps.map((a) => a.id));
  if (layout.apps.some((a) => !known.has(a.id))) throw Error("布局含未注册App");
  if (new Set(layout.apps.map((a) => a.id)).size !== layout.apps.length)
    throw Error("App ID重复");
  if (new Set(layout.widgets.map((a) => a.id)).size !== layout.widgets.length)
    throw Error("小组件ID重复");
  if (layout.apps.filter((a) => a.installed && a.visible && a.dock).length > 4)
    throw Error("Dock最多4个App");
  if (layout.widgets.some((w) => known.has(w.id)))
    throw Error("小组件与App ID冲突");
  layout.apps.push(
    ...w.apps.filter((a) => !layout.apps.some((b) => b.id === a.id)),
  );
  const store = layout.apps.find((a) => a.id === "appstore");
  if (store) {
    store.installed = true;
    store.visible = true;
    store.folder = "";
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 1) {
    const visibleApps = ["wechat", "douyin"];
    for (const app of layout.apps) {
      if (
        visibleApps.includes(app.id) ||
        ["中国", "国内", "国际", "海外", "国内App", "国际App"].includes(
          app.folder,
        )
      ) {
        app.folder = "";
        delete layout.positions[app.id];
        if (visibleApps.includes(app.id)) {
          app.installed = true;
          app.visible = true;
          app.dock = false;
        }
      }
    }
    layout.order = [
      ...visibleApps,
      ...layout.order.filter((id) => !visibleApps.includes(id)),
    ];
    layout.previewLayoutRevision = 1;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 2) {
    // 出厂即卸载的海外 App：老布局也要同步卸载，可在 App Store 重新下载
    const removed = new Set([
      "whatsapp",
      "tiktok",
      "twitter",
      "telegram",
      "line",
      "snapchat",
      "facebook",
      "messenger",
      "spotify",
      "netflix",
      "pinterest",
      "threads",
      "kakao",
    ]);
    for (const app of layout.apps) {
      if (removed.has(app.id)) {
        app.installed = false;
        app.visible = false;
        app.dock = false;
      }
    }
    layout.order = layout.order.filter((id) => !removed.has(id));
    for (const k of Object.keys(layout.positions))
      if (removed.has(k)) delete layout.positions[k];
    layout.previewLayoutRevision = 2;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 3) {
    // Instagram 不在卸载名单里：把它装回桌面
    const ig = layout.apps.find((a) => a.id === "instagram");
    if (ig) {
      ig.installed = true;
      ig.visible = true;
    }
    layout.previewLayoutRevision = 3;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 4) {
    // 第二批卸载：网易云音乐 / 论坛 / Discord / Reddit，可在 App Store 重新下载
    const removed2 = new Set(["netease", "forum", "discord", "reddit"]);
    for (const app of layout.apps) {
      if (removed2.has(app.id)) {
        app.installed = false;
        app.visible = false;
        app.dock = false;
      }
    }
    layout.order = layout.order.filter((id) => !removed2.has(id));
    for (const k of Object.keys(layout.positions))
      if (removed2.has(k)) delete layout.positions[k];
    layout.previewLayoutRevision = 4;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 5) {
    // 卸載「尋找」（可在 App Store 重新下載），並把桌面分為兩頁
    const found = layout.apps.find((a) => a.id === "find");
    if (found) {
      found.installed = false;
      found.visible = false;
      found.dock = false;
    }
    layout.order = layout.order.filter((id) => id !== "find");
    delete layout.positions["find"];
    SECOND_PAGE_APPS.forEach((id, n) => {
      const app = layout.apps.find((a) => a.id === id);
      if (app && app.installed && app.visible)
        layout.positions[id] = { page: 1, x: n % 4, y: Math.floor(n / 4) };
    });
    layout.previewLayoutRevision = 5;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 6) {
    // 把微博移回第一頁：清除其第二頁固定位置，並按新列表重排第二頁
    for (const key of ["weibo", ...SECOND_PAGE_APPS])
      delete layout.positions[key];
    SECOND_PAGE_APPS.forEach((id, n) => {
      const app = layout.apps.find((a) => a.id === id);
      if (app && app.installed && app.visible)
        layout.positions[id] = { page: 1, x: n % 4, y: Math.floor(n / 4) };
    });
    layout.previewLayoutRevision = 6;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 7) {
    // 新增「金铲铲之战」到桌面第一页
    let game = layout.apps.find((a) => a.id === "game");
    if (!game) {
      const src = w.apps.find((a) => a.id === "game");
      if (src) {
        game = structuredClone(src);
        layout.apps.push(game);
      }
    }
    if (game) {
      game.installed = true;
      game.visible = true;
      game.dock = false;
      // 释放可能存在的第二页固定位置，让它回填到第一页
      delete layout.positions["game"];
    }
    layout.previewLayoutRevision = 7;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 8) {
    // 卸载 QQ 与檔案：从桌面移除（App Store 可恢复）
    for (const id of ["qq", "files"]) {
      const app = layout.apps.find((a) => a.id === id);
      if (app) {
        app.installed = false;
        app.visible = false;
        app.dock = false;
      }
      delete layout.positions[id];
    }
    layout.previewLayoutRevision = 8;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 9) {
    // 卸载「聯絡人」（通訊錄）：从桌面移除（App Store 可恢复）
    const contacts = layout.apps.find((a) => a.id === "contacts");
    if (contacts) {
      contacts.installed = false;
      contacts.visible = false;
      contacts.dock = false;
    }
    layout.order = layout.order.filter((id) => id !== "contacts");
    delete layout.positions["contacts"];
    layout.previewLayoutRevision = 9;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 10) {
    // YouTube / QQ 出廠即卸載：糾正舊布局中被標為已安裝的狀態（App Store 可重新下載）
    for (const id of FACTORY_UNINSTALLED) {
      const app = layout.apps.find((a) => a.id === id);
      if (app) {
        app.installed = false;
        app.visible = false;
        app.dock = false;
        app.folder = "";
      }
      delete layout.positions[id];
    }
    layout.order = layout.order.filter((id) => !FACTORY_UNINSTALLED.has(id));
    layout.previewLayoutRevision = 10;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 11) {
    // 卸載「指南針」（Safari 羅盤圖標）與 bilibili（B站）：從桌面與 Dock 移除（App Store 可恢復）
    for (const id of FACTORY_UNINSTALLED_V11) {
      const app = layout.apps.find((a) => a.id === id);
      if (app) {
        app.installed = false;
        app.visible = false;
        app.dock = false;
        app.folder = "";
      }
      delete layout.positions[id];
    }
    layout.order = layout.order.filter((id) => !FACTORY_UNINSTALLED_V11.has(id));
    layout.previewLayoutRevision = 11;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 12) {
    // 卸載「錢包」（Wallet）：從桌面移除（App Store 可恢復）
    for (const id of FACTORY_UNINSTALLED_V12) {
      const app = layout.apps.find((a) => a.id === id);
      if (app) {
        app.installed = false;
        app.visible = false;
        app.dock = false;
        app.folder = "";
      }
      delete layout.positions[id];
    }
    layout.order = layout.order.filter((id) => !FACTORY_UNINSTALLED_V12.has(id));
    layout.previewLayoutRevision = 12;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 13) {
    // 卸載「健康」（Health）：從桌面移除（App Store 可恢復）
    for (const id of FACTORY_UNINSTALLED_V13) {
      const app = layout.apps.find((a) => a.id === id);
      if (app) {
        app.installed = false;
        app.visible = false;
        app.dock = false;
        app.folder = "";
      }
      delete layout.positions[id];
    }
    layout.order = layout.order.filter((id) => !FACTORY_UNINSTALLED_V13.has(id));
    layout.previewLayoutRevision = 13;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 14) {
    // 用戶重新下載 Spotify：強制裝回桌面（第二頁），確保出廠卸載狀態被糾正
    const spotify = layout.apps.find((a) => a.id === "spotify");
    if (spotify) {
      spotify.installed = true;
      spotify.visible = true;
      spotify.dock = false;
      spotify.folder = "";
      layout.positions["spotify"] = { page: 1, x: 2, y: 2 };
    }
    if (!layout.order.includes("spotify")) layout.order.push("spotify");
    layout.previewLayoutRevision = 14;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 15) {
    // 補齊第二頁空缺：把第二頁已安裝 App 從左到右連續排列，消除首位空格
    for (const key of Object.keys(layout.positions)) {
      if (layout.positions[key].page === 1) delete layout.positions[key];
    }
    const page2 = SECOND_PAGE_APPS.filter((id) => {
      const app = layout.apps.find((a) => a.id === id);
      return app && app.installed && app.visible;
    });
    page2.forEach((id, n) => {
      layout.positions[id] = { page: 1, x: n % 4, y: Math.floor(n / 4) };
    });
    // 也把 spotify 補進第二頁連續位置（若已安裝）
    const spotify = layout.apps.find((a) => a.id === "spotify");
    if (spotify && spotify.installed && spotify.visible) {
      const n = page2.length;
      layout.positions["spotify"] = { page: 1, x: n % 4, y: Math.floor(n / 4) };
    }
    layout.previewLayoutRevision = 15;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 16) {
    // QQ音乐 与 Spotify 互换位置；支付宝移到微信右侧，抖音补到第二页首位
    layout.positions["spotify"] = { page: 0, x: 0, y: 2 };
    layout.positions["music"] = { page: 1, x: 3, y: 0 };
    layout.positions["alipay"] = { page: 0, x: 2, y: 0 };
    layout.positions["douyin"] = { page: 1, x: 0, y: 0 };
    layout.previewLayoutRevision = 16;
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 17) {
    // 抖音移到第一页（与游戏互换位置）
    layout.positions["douyin"] = { page: 0, x: 3, y: 3 };
    layout.positions["game"] = { page: 1, x: 0, y: 0 };
    layout.previewLayoutRevision = 17;
  }
  const entries = homeEntries(layout),
    packed = packHome(entries, layout.positions);
  for (const entry of entries) {
    const requested = layout.positions[entry.key];
    if (!requested) continue;
    const actual = packed[requested.page]?.find(
      (c) => c.entry.key === entry.key,
    );
    if (!actual || actual.x !== requested.x || actual.y !== requested.y)
      throw Error("桌面位置冲突或超出范围");
  }
  return layout;
}
export function useDeviceLayout(authored: Work, creator = false) {
  const base = useMemo(() => ensureAppStore(authored), [authored]);
  const key = "foundphone-layout-v1:" + base.id;
  const [stored, setStored] = useState(() => {
      try {
        const text = localStorage.getItem(key);
        return text
          ? validateLayout(JSON.parse(text), base)
          : defaultLayout(base);
      } catch {
        return defaultLayout(base);
      }
    }),
    [error, setError] = useState("");
  const layout = stored.workId === base.id ? stored : defaultLayout(base);
  useEffect(() => {
    if (creator) return;
    try {
      localStorage.setItem(key, JSON.stringify(layout));
    } catch {
      setError("桌面布局保存失败，请检查本地存储空间");
    }
  }, [layout, key, creator]);
  const change = (fn: (draft: DeviceLayout) => void) =>
    setStored((old) => {
      const next = structuredClone(
        old.workId === base.id ? old : defaultLayout(base),
      );
      fn(next);
      return next;
    });
  const work = useMemo(() => {
    if (creator) return base;
    const known = new Map(base.apps.map((a) => [a.id, a]));
    const apps = [
      ...layout.apps.filter((a) => known.has(a.id)),
      ...base.apps.filter((a) => !layout.apps.some((b) => b.id === a.id)),
    ];
    return {
      ...base,
      apps,
      data: Object.fromEntries(
        Object.entries(base.data).map(([id, items]) => [
          id,
          layout.cleared.includes(id) ? [] : items,
        ]),
      ),
    };
  }, [base, creator, layout]);
  return {
    work,
    layout,
    error,
    change,
    importLayout: (raw: unknown) => setStored(validateLayout(raw, base)),
  };
}
export type HomeEntry = {
  key: string;
  kind: "app" | "folder" | "widget";
  app?: AppConfig;
  folder?: string;
  widget?: Widget;
};
export function homeEntries(layout: DeviceLayout): HomeEntry[] {
  const apps = layout.apps.filter((a) => a.installed && a.visible && !a.dock);
  const folders = [
    ...new Set(apps.filter((a) => a.folder).map((a) => a.folder)),
  ];
  const entries: HomeEntry[] = [
    ...apps
      .filter((a) => !a.folder)
      .map((app) => ({ key: app.id, kind: "app" as const, app })),
    ...folders.map((folder) => ({
      key: "folder:" + folder,
      kind: "folder" as const,
      folder,
    })),
    ...layout.widgets.map((widget) => ({
      key: widget.id,
      kind: "widget" as const,
      widget,
    })),
  ];
  return entries.sort((a, b) => {
    const x = layout.order.indexOf(a.key),
      y = layout.order.indexOf(b.key);
    return (x < 0 ? 999 : x) - (y < 0 ? 999 : y);
  });
}
export function packHome(
  entries: HomeEntry[],
  positions: DeviceLayout["positions"] = {},
) {
  type Cell = { entry: HomeEntry; x: number; y: number; w: number; h: number };
  const pages: Cell[][] = [[]],
    busy: boolean[][] = [Array(24).fill(false)],
    fixed = new Set<string>();
  const ensure = (n: number) => {
    while (pages.length <= n) {
      pages.push([]);
      busy.push(Array(24).fill(false));
    }
  };
  const size = (e: HomeEntry) => ({
    w: e.widget ? (e.widget.size === "small" ? 2 : 4) : 1,
    h: e.widget ? (e.widget.size === "large" ? 4 : 2) : 1,
  });
  const free = (page: number, x: number, y: number, w: number, h: number) => {
    if (x + w > 4 || y + h > 6) return false;
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++)
        if (busy[page][(y + dy) * 4 + x + dx]) return false;
    return true;
  };
  const place = (
    e: HomeEntry,
    page: number,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => {
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++) busy[page][(y + dy) * 4 + x + dx] = true;
    pages[page].push({ entry: e, x, y, w, h });
  };
  for (const e of entries) {
    const p = positions[e.key];
    if (!p) continue;
    ensure(p.page);
    const { w, h } = size(e);
    if (free(p.page, p.x, p.y, w, h)) {
      place(e, p.page, p.x, p.y, w, h);
      fixed.add(e.key);
    }
  }
  for (const e of entries) {
    if (fixed.has(e.key)) continue;
    const { w, h } = size(e);
    let done = false;
    for (let page = 0; page < pages.length && !done; page++)
      for (let y = 0; y <= 6 - h && !done; y++)
        for (let x = 0; x <= 4 - w && !done; x++)
          if (free(page, x, y, w, h)) {
            place(e, page, x, y, w, h);
            done = true;
          }
    if (!done) {
      ensure(pages.length);
      place(e, pages.length - 1, 0, 0, w, h);
    }
  }
  for (const page of pages)
    page.sort((a, b) => entries.indexOf(a.entry) - entries.indexOf(b.entry));
  return pages;
}
export function moveHome(layout: DeviceLayout, key: string, target: string) {
  const order = homeEntries(layout).map((e) => e.key);
  const from = order.indexOf(key),
    to = order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return;
  order.splice(from, 1);
  order.splice(to, 0, key);
  layout.order = order;
}
