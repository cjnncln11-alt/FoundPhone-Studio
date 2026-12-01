#!/usr/bin/env node
/**
 * 读取「捡到了一只🐰的手机」的访客计数（不蒜子）。
 * 用法: node scripts/view-counter.mjs
 * 说明: 用固定 cookie 读取 site_uv（独立访客），不会污染计数。
 * 基线 6 为接入前调试产生的测试计数，粉丝实际人数 = site_uv - 6。
 */
import { readFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";

const COOKIE_FILE = join(homedir(), ".workbuddy-view-counter-cookie");
const BASELINE_FILE = join(homedir(), ".workbuddy-view-counter-baseline.json");
const REFERER = "https://addeaa0842bce9fe1.app.workbuddy.host/";
const API = "https://busuanzi.ibruce.info/busuanzi?jsonpCallback=cb";

let cookie = "";
let baseline = 0;
try {
  cookie = readFileSync(COOKIE_FILE, "utf-8")
    .split("\n")
    .filter(l => l.includes("busuanzi") && l.includes("\t")) // 有效 cookie 行（含 #HttpOnly_ 前缀）
    .map(l => { const p = l.replace(/^#HttpOnly_/, "").split("\t"); return `${p[5]}=${p[6]}`; })
    .join("; ");
} catch {}
try { baseline = JSON.parse(readFileSync(BASELINE_FILE, "utf-8")).baseline_uv || 0; } catch {}

try {
  const res = await fetch(API, {
    headers: { Referer: REFERER, "User-Agent": "Mozilla/5.0", Cookie: cookie },
  });
  const text = await res.text();
  const uv = Number(text.match(/"site_uv":(\d+)/)?.[1] ?? 0);
  const pv = Number(text.match(/"site_pv":(\d+)/)?.[1] ?? 0);
  console.log(`独立访客(总): ${uv}`);
  console.log(`浏览量(总): ${pv}`);
  console.log(`粉丝实际人数(减去调试基线 ${baseline}): ${Math.max(0, uv - baseline)}`);
} catch (e) {
  console.error("读取失败:", e.message);
  process.exit(1);
}
