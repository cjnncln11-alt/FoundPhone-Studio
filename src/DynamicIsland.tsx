import { useEffect, useState } from "react";
import {
  Music,
  Star,
  SkipBack,
  SkipForward,
  Pause,
  Play,
  Volume2,
} from "lucide-react";
import { useNowPlaying } from "./nowPlaying";

// 头像/封面配色，按歌名稳定取色，贴近音乐 App 的渐变封面
const COVER_COLORS = [
  ["#8e6bbf", "#d98a5a"],
  ["#d98a5a", "#c95a86"],
  ["#5a9bd9", "#57a88c"],
  ["#c95a86", "#b0903f"],
  ["#57a88c", "#5a9bd9"],
  ["#b0903f", "#8e6bbf"],
];

function coverColors(title: string) {
  let hash = 0;
  for (let i = 0; i < title.length; i++) hash = (hash * 31 + title.charCodeAt(i)) | 0;
  return COVER_COLORS[Math.abs(hash) % COVER_COLORS.length];
}

function fmtTime(sec: number) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function DynamicIsland({ onOpen }: { onOpen: (appId: string) => void }) {
  const { now, controlRef, navRef } = useNowPlaying();
  const [expanded, setExpanded] = useState(false);
  const [liked, setLiked] = useState(false);
  const [seeking, setSeeking] = useState<number | null>(null);

  const playing = !!now?.playing;
  const active = !!now && playing;

  // 暂停后自动收起卡片
  useEffect(() => {
    if (!active) setExpanded(false);
  }, [active]);

  const openApp = () => {
    if (now?.appId) onOpen(now.appId);
  };

  const cover = (size: number, className = "di-img") => {
    if (!now) return null;
    return now.cover ? (
      <img className={className} src={now.cover} alt="" />
    ) : (
      <span
        className={`${className} di-fallback`}
        style={{
          background: `linear-gradient(135deg, ${coverColors(now.title)[0]}, ${coverColors(now.title)[1]})`,
          width: size,
          height: size,
        }}
      >
        <Music size={Math.round(size * 0.42)} />
      </span>
    );
  };

  const duration = now?.duration ?? 0;
  const shownTime = seeking ?? now?.currentTime ?? 0;
  const pct = duration > 0 ? Math.min(100, (shownTime / duration) * 100) : 0;
  const remaining = duration > 0 ? duration - shownTime : 0;

  const onSeek = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const t = ratio * duration;
    setSeeking(t);
    controlRef.current?.seek(t);
  };

  const togglePlay = () => controlRef.current?.toggle();

  return (
    <div className="di-root">
      <div
        className={`dynamic-island${active ? " di-active" : ""}${playing ? " di-playing" : ""}`}
        role={active ? "button" : undefined}
        aria-label={active ? `正在播放 ${now!.title}，点击查看播放控制` : undefined}
        tabIndex={active ? 0 : undefined}
        onClick={active ? () => setExpanded(true) : undefined}
        onKeyDown={
          active
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") setExpanded(true);
              }
            : undefined
        }
      >
        {active && now ? (
          <>
            <span className="di-cover">{cover(26)}</span>
            <span className="di-info">
              <strong className="di-title">{now.title}</strong>
              <small className="di-artist">{now.sender || "正在播放"}</small>
            </span>
            <span className="di-control" aria-hidden="true">
              <span className={`di-wave${playing ? " di-wave-live" : ""}`}>
                <i /><i /><i /><i /><i />
              </span>
            </span>
          </>
        ) : null}
      </div>

      {expanded && active && now ? (
        <>
          <div className="di-backdrop" onClick={() => setExpanded(false)} />
          <div
            className="di-expanded"
            role="dialog"
            aria-label="音乐播放控制"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 顶部：封面 + 歌名 + 音浪 */}
            <div className="die-head">
              <span className="die-cover">{cover(64, "die-cover-img")}</span>
              <span className="die-meta" onClick={openApp} title="打开音乐 App">
                <strong className="die-title">{now.title}</strong>
                <small className="die-artist">
                  {now.sender || "正在播放"}
                  {now.sender ? " / " : ""}
                  {now.title}
                </small>
              </span>
              <span className="die-wave" aria-hidden="true">
                <i /><i /><i /><i /><i />
              </span>
            </div>

            {/* 中部：进度条 + 时间 */}
            <div className="die-progress">
              <span className="die-time">{fmtTime(shownTime)}</span>
              <div className="die-track" onPointerDown={onSeek}>
                <span className="die-fill" style={{ width: `${pct}%` }} />
                <span className="die-knob" style={{ left: `${pct}%` }} />
              </div>
              <span className="die-time">-{fmtTime(remaining)}</span>
            </div>

            {/* 底部：控制按钮 */}
            <div className="die-controls">
              <button
                className={`die-btn die-like${liked ? " liked" : ""}`}
                aria-label="收藏"
                onClick={() => setLiked((v) => !v)}
              >
                <Star size={24} fill={liked ? "#fff" : "none"} />
              </button>
              <button
                className="die-btn die-skip"
                aria-label="上一首"
                onClick={() => navRef.current?.prev()}
              >
                <SkipBack size={28} fill="currentColor" />
              </button>
              <button
                className="die-btn die-playpause"
                aria-label={playing ? "暂停" : "播放"}
                onClick={togglePlay}
              >
                {playing ? (
                  <Pause size={30} fill="currentColor" />
                ) : (
                  <Play size={30} fill="currentColor" />
                )}
              </button>
              <button
                className="die-btn die-skip"
                aria-label="下一首"
                onClick={() => navRef.current?.next()}
              >
                <SkipForward size={28} fill="currentColor" />
              </button>
              <button className="die-btn die-vol" aria-label="音量">
                <Volume2 size={24} />
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
