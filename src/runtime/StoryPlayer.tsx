import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Phone } from "../Phone";
import { validateWork, normalizeWorkPaths, type Work } from "../schema";
import { resetPlayerState } from "../freshStart";
import "../styles.css";
import "./player.css";
function StoryPlayer() {
  const [work, setWork] = useState<Work | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams(location.search);
    // 平台启用了 sharecode 访问控制：任何资源请求都必须带上 sharecode，
    // 否则服务端返回 403（在微信内置浏览器等无会话 cookie 的环境尤其明显）。
    // 因此把当前链接上的 sharecode 透传到作品文件的请求上，确保各环境都能加载。
    const sharecode = params.get("sharecode");
    const file =
      params.get("preview") === "test"
        ? "./test-work.json"
        : params.get("template") === "blank"
          ? "./blank-work.json"
          : "./work.json";
    const url = sharecode
      ? `${file}?sharecode=${encodeURIComponent(sharecode)}`
      : file;
    fetch(url, { signal: abort.signal, cache: "no-cache" })
      .then((r) => {
        if (!r.ok) throw Error("缺少作品文件，请运行 npm run story:build");
        return r.json();
      })
      .then(async (x) => {
        const w = validateWork(x);
        // 把剧本里的本地媒体路径统一转成相对路径，兼容部署在子路径（GitHub Pages）
        normalizeWorkPaths(w);
        document.title =
          w.title === "捡手机" ? "捡到了一只🐰的手机" : w.title + " · 捡手机";
        // 每次重新打开链接都从初始状态开始，不留上一次的交互痕迹
        await resetPlayerState();
        setWork(w);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(String(e));
      });
    return () => abort.abort();
  }, []);
  return (
    <main className="story-runtime">
      {work ? (
        <Phone work={work} />
      ) : (
        <p role="status">{error || "正在打开手机…"}</p>
      )}
    </main>
  );
}
if ("serviceWorker" in navigator) {
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadController) location.reload();
    hadController = true;
  });
}
createRoot(document.getElementById("root")!).render(<StoryPlayer />);
