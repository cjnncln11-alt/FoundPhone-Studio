import { z } from "zod";
export const uid = () => crypto.randomUUID();
export const itemSchema = z.object({
  id: z.string(),
  title: z.string().max(1000),
  body: z.string().max(200000),
  richText: z.string().max(400000).default(""),
  meta: z.record(z.string().max(60), z.string().max(400000)).default({}),
  time: z.string(),
  sender: z.string(),
  avatar: z.string().default(""),
  mediaList: z.array(z.string()).max(24).default([]),
  kind: z
    .enum([
      "text",
      "image",
      "audio",
      "video",
      "file",
      "transfer",
      "call",
      "order",
      "note",
      "post",
      "event",
    ])
    .default("text"),
  media: z.string().default(""),
  hidden: z.boolean().default(false),
  unlock: z.string().default(""),
  password: z.string().default(""),
  folder: z.string().default(""),
  favorite: z.boolean().default(false),
  outgoing: z.boolean().default(false),
  read: z.boolean().default(false),
  likes: z.number().default(0),
  comments: z.array(z.string()).default([]),
  // 与 comments 下标一一对应的补充信息（赞数、时间、IP 属地、评论配图）
  // 用真实数据覆盖按 hash 生成的模拟值，null 表示该条走默认模拟
  commentMeta: z
    .array(
      z
        .object({
          likes: z.number().optional(),
          time: z.string().max(60).optional(),
          province: z.string().max(60).optional(),
          image: z.string().max(400000).optional(),
          avatar: z.string().max(400000).optional(),
          /** 博主本人評論：頭像用博文作者頭像並顯示「博主」標籤 */
          owner: z.boolean().optional(),
        })
        .nullable(),
    )
    .default([]),
  reposts: z.array(z.string()).default([]),
  likedBy: z.array(z.string()).default([]),
});
export type Item = z.infer<typeof itemSchema>;
export const conditionSchema = z.object({
  key: z.string(),
  op: z.enum(["eq", "neq", "gt", "lt", "includes"]),
  value: z.union([z.string(), z.number(), z.boolean()]),
});
export type Condition = z.infer<typeof conditionSchema>;
export const actionSchema = z.object({
  type: z.enum([
    "date",
    "variable",
    "unlock",
    "hide",
    "notification",
    "message",
    "time",
    "ending",
    "choice",
    "clue",
    "call",
  ]),
  key: z.string(),
  value: z.union([z.string(), z.number(), z.boolean()]),
});
export type Action = z.infer<typeof actionSchema>;
export const nodeSchema = z.object({
  delayMs: z.number().int().min(0).max(86400000).optional(),
  id: z.string(),
  label: z.string(),
  type: z.enum([
    "start",
    "event",
    "condition",
    "action",
    "choice",
    "delay",
    "ending",
    "comment",
  ]),
  event: z.string(),
  target: z.string(),
  conditions: z.array(conditionSchema),
  logic: z.enum(["and", "or", "not"]).default("and"),
  actions: z.array(actionSchema),
  next: z.array(z.string()),
  once: z.boolean(),
  x: z.number(),
  y: z.number(),
});
export type StoryNode = z.infer<typeof nodeSchema>;
export const workSchema = z.object({
  formatVersion: z.literal(1),
  id: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().max(5000),
  category: z.string(),
  cover: z.string(),
  updatedAt: z.number(),
  phone: z.object({
    owner: z.string(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    passcode: z.string().max(12),
    wallpaper: z.string(),
    lockWallpaper: z.string().optional(),
    freezeTime: z.boolean().optional(),
    theme: z.enum(["light", "dark"]),
    time: z.string(),
    battery: z.number().min(0).max(100),
    network: z.string(),
    notifications: z.boolean(),
  }),
  apps: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        installed: z.boolean().default(true),
        visible: z.boolean(),
        dock: z.boolean(),
        folder: z.string(),
        icon: z.string(),
      }),
    )
    .max(100),
  data: z.record(z.string(), z.array(itemSchema).max(20000)),
  nodes: z.array(nodeSchema).max(2000),
  variables: z.record(
    z.string(),
    z.union([z.string(), z.number(), z.boolean()]),
  ),
  mode: z.enum(["explore", "story", "mixed"]),
});
export type Work = z.infer<typeof workSchema>;
export type UiValue = string | number | boolean | string[];
export type Runtime = {
  date?: string;
  elapsedMs?: number;
  clockRemainderMs?: number;
  scheduled?: { nodeId: string; due: number }[];
  incomingCall?: {
    caller: string;
    target: string;
    status: "ringing" | "answered";
  } | null;
  ui?: Record<string, Record<string, UiValue>>;
  workId: string;
  revision: number;
  variables: Record<string, string | number | boolean>;
  visited: string[];
  read: string[];
  clues: string[];
  unlocked: string[];
  hidden: string[];
  completed: string[];
  notifications: string[];
  endings: string[];
  choices: { label: string; target: string }[];
  messages: Record<string, Item[]>;
  time: string;
  trace: string[];
};
export function initialRuntime(w: Work): Runtime {
  return {
    date: w.phone.date,
    elapsedMs: 0,
    clockRemainderMs: 0,
    scheduled: [],
    incomingCall: null,
    ui: {},
    workId: w.id,
    revision: w.updatedAt,
    variables: { ...w.variables },
    visited: [],
    read: [],
    clues: [],
    unlocked: [],
    hidden: [],
    completed: [],
    notifications: [],
    endings: [],
    choices: [],
    messages: {},
    time: w.phone.time,
    trace: [],
  };
}
export function makeItem(partial: Partial<Item> = {}): Item {
  return itemSchema.parse({
    id: uid(),
    title: "新内容",
    body: "在这里写下故事…",
    time: "2026-09-01 08:30",
    sender: "小林",
    ...partial,
  });
}
export function validateWork(input: unknown): Work {
  return workSchema.parse(input);
}
/**
 * 把以 / 开头的本地媒体路径转成相对于站点根目录的路径。
 * 这样同一份产物既能部署在域名根路径（如平台分享链接），
 * 也能部署在子路径（如 GitHub Pages 的 /<repo>/），不会因绝对路径而 404。
 * data: / http(s): 等外部或内嵌资源保持原样。
 */
export function asset(value: string): string {
  return /^\/(images|videos|audio)\//.test(value) ? "." + value : value;
}

/**
 * 判断一个值是否为「图片来源」：内嵌 data URI、本地图片路径（/images/ 或 ./images/）都算。
 * 壁纸等从「内嵌图片 → 外置文件」迁移过来的字段用它判定，避免只认 data: 导致回退默认图。
 */
export function isImageSource(value: unknown): boolean {
  return (
    typeof value === "string" &&
    (/^data:image\//.test(value) || /^(\.?\/)?images\//.test(value))
  );
}

/**
 * 递归把作品数据里所有以 / 开头的本地媒体路径转成 ./ 相对路径，
 * 让同一份产物在域名根路径和子路径（GitHub Pages /<repo>/）下都能加载。
 * 只处理字符串值，原地修改，不改动数字/布尔等其它字段。
 */
export function normalizeWorkPaths(node: unknown): unknown {
  if (Array.isArray(node)) {
    // 数组元素本身可能是字符串（如 mediaList），需要就地转换
    for (let i = 0; i < node.length; i++) {
      if (typeof node[i] === "string") node[i] = asset(node[i] as string);
      else normalizeWorkPaths(node[i]);
    }
  } else if (node && typeof node === "object") {
    for (const key of Object.keys(node)) {
      const child = (node as Record<string, unknown>)[key];
      if (typeof child === "string") {
        (node as Record<string, unknown>)[key] = asset(child);
      } else {
        normalizeWorkPaths(child);
      }
    }
  }
  return node;
}

export function safeMedia(value: string) {
  // 源码里的硬编码路径与归一化后的数据路径都是 ./images/ 形式。
  // 校验前先把 ./ 归一化成 /，让两种写法都能通过同一套规则，最后统一输出 ./ 相对路径。
  const normalized = /^\.\/(images|videos|audio)\//.test(value)
    ? value.slice(1)
    : value;
  const ok =
    /^data:(image\/(png|jpeg|webp|gif)|audio\/(mpeg|mp3|wav|ogg|webm|mp4)|video\/(mp4|webm));base64,[a-zA-Z0-9+/=\s]+$/.test(
      value,
    ) ||
    // 本地静态大文件（视频/封面）：不内嵌进作品数据，由 public/ 随站点发布
    /^\/videos\/(?:[\w.-]+\/)*[\w.-]+\.(mp4|webm|m3u8|jpg|jpeg|png)$/.test(normalized) ||
    // 本地音频（图集原声 BGM）
    /^\/audio\/(?:[\w.-]+\/)*[\w.-]+\.(mp3|wav|ogg|m4a|aac)$/.test(normalized) ||
    /^\/images\/(?:[\w.-]+\/)*[\w.-]+\.(jpg|jpeg|png|webp|gif)$/.test(normalized);
  return ok ? asset(normalized) : "";
}
