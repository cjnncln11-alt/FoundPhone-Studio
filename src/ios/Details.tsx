import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  MoreHorizontal,
  Share,
  Heart,
  Phone,
  MessageCircle,
  Video,
  Folder,
  Search,
  Copy,
  Check,
  Play,
  Pause,
} from "lucide-react";
import { RichText } from "../RichText";
import { safeMedia, type Item } from "../schema";
/** 通话录音播放器：拟真的 iOS 录音条，含波形/播放进度/时长 */
function CallRecording({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(23);
  // 固定的伪波形高度，模拟真实录音波形
  const bars = useRef(
    Array.from({ length: 42 }, (_, i) =>
      18 + Math.round(Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.43)) * 82),
    ),
  );
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => setCurrent(a.currentTime || 0);
    const onMeta = () =>
      setDuration(Number.isFinite(a.duration) ? a.duration : 23);
    const onEnd = () => setPlaying(false);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onMeta);
    a.addEventListener("ended", onEnd);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onMeta);
      a.removeEventListener("ended", onEnd);
    };
  }, []);
  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      void a.play().then(() => setPlaying(true)).catch(() => {});
    } else {
      a.pause();
      setPlaying(false);
    }
  };
  const fmt = (t: number) =>
    `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  const pct = duration ? Math.min(100, (current / duration) * 100) : 0;
  return (
    <div className="call-recording">
      <audio ref={audioRef} src={src} preload="metadata" />
      <button
        className="call-rec-play"
        onClick={toggle}
        aria-label={playing ? "暫停錄音" : "播放錄音"}
      >
        {playing ? <Pause size={20} fill="#fff" /> : <Play size={20} fill="#fff" />}
      </button>
      <div className="call-rec-body">
        <div className="call-rec-head">
          <strong>通話錄音</strong>
          <time>{fmt(playing || current ? current : duration)}</time>
        </div>
        <div className="call-rec-wave" aria-hidden="true">
          {bars.current.map((h, i) => (
            <i
              key={i}
              className={i / bars.current.length <= pct / 100 ? "played" : ""}
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export const nativeDetailApps = new Set([
  "notes",
  "photos",
  "contacts",
  "phone",
  "calendar",
  "files",
  "safari",
]);
export function NativeDetail({
  app,
  item,
  back,
  siblings,
  onNavigate,
}: {
  app: string;
  item: Item;
  back: () => void;
  siblings?: Item[];
  onNavigate?: (item: Item) => void;
}) {
  const [favorite, setFavorite] = useState(item.favorite),
    [copied, setCopied] = useState(false),
    [call, setCall] = useState(false);
  // 切換照片時同步收藏狀態
  useEffect(() => setFavorite(item.favorite), [item.id]);
  // 左右滑動切換照片（同一組 siblings 內）
  const touch = useRef<{ x: number; y: number; id: number } | null>(null);
  const photoIndex = siblings?.findIndex((s) => s.id === item.id) ?? -1;
  const goPhoto = (d: number) => {
    if (!siblings?.length || photoIndex < 0 || !onNavigate) return;
    const n = siblings.length;
    onNavigate(siblings[(photoIndex + d + n) % n]);
  };
  const media = safeMedia(item.media),
    name =
      app === "notes"
        ? "備忘錄"
        : app === "contacts"
          ? "通訊錄"
          : app === "photos"
            ? "所有照片"
            : app === "phone"
              ? "最近通話"
              : app === "calendar"
                ? "日曆"
                : app === "files"
                  ? "瀏覽"
                  : "書籤";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.body);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className={"native-detail native-detail-" + app}>
      <header className="app-nav">
        <button aria-label="返回" onClick={back}>
          <ChevronLeft size={24} />
          {name}
        </button>
        <strong>{app === "photos" ? item.time.slice(0, 10) : ""}</strong>
        <button aria-label="更多操作" onClick={() => setCopied(!copied)}>
          <MoreHorizontal size={23} />
        </button>
      </header>
      {copied && (
        <div className="native-action-sheet">
          <button onClick={copy}>
            <Copy size={18} />
            複製文字
          </button>
          <button onClick={() => setCopied(false)}>取消</button>
        </div>
      )}
      {app === "photos" ? (
        <>
          <div
            className="native-photo-stage"
            onPointerDown={(e) => {
              if (!e.isPrimary) return;
              touch.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
            }}
            onPointerCancel={() => (touch.current = null)}
            onPointerLeave={() => (touch.current = null)}
            onPointerUp={(e) => {
              const start = touch.current;
              touch.current = null;
              if (!start || start.id !== e.pointerId) return;
              const dx = e.clientX - start.x,
                dy = e.clientY - start.y;
              if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5)
                goPhoto(dx < 0 ? 1 : -1);
            }}
          >
            {media ? (
              <img src={media} alt={item.title} draggable={false} />
            ) : (
              <div className="native-photo-caption">
                <h2>{item.title}</h2>
                <p>{item.body}</p>
              </div>
            )}
            {siblings && siblings.length > 1 && (
              <span className="photo-counter">
                {photoIndex + 1} / {siblings.length}
              </span>
            )}
          </div>
          <footer className="native-detail-toolbar">
            <button aria-label="分享照片說明" onClick={copy}>
              <Share />
            </button>
            <button
              aria-label="收藏照片"
              onClick={() => setFavorite(!favorite)}
            >
              <Heart fill={favorite ? "#007aff" : "none"} />
            </button>
            <span>{copied ? "已複製" : item.title}</span>
          </footer>
        </>
      ) : app === "contacts" || app === "phone" ? (
        <div className="native-detail-scroll">
          <div className="native-contact-hero">
            <span>{item.title.slice(0, 1)}</span>
            <h1>{item.title}</h1>
          </div>
          <div className="native-contact-actions">
            {[
              [MessageCircle, "信息"],
              [Phone, "呼叫"],
              [Video, "視頻"],
            ].map(([Icon, label]) => {
              const Glyph = Icon as typeof Phone;
              return (
                <button key={String(label)} onClick={() => setCall(true)}>
                  <Glyph size={23} />
                  {String(label)}
                </button>
              );
            })}
          </div>
          <div className="native-detail-group">
            <small>手機</small>
            <p className="native-blue">{item.meta.phone || item.meta.number || "未設置號碼"}</p>
          </div>
          {app === "phone" && item.meta.recording && (
            <div className="native-detail-group">
              <small>{item.meta.recordingLabel || "通話錄音"}</small>
              <CallRecording src={item.meta.recording} />
            </div>
          )}
          <div className="native-detail-group">
            <small>備註</small>
            <p>{item.body}</p>
          </div>
          {call && (
            <div className="native-detail-group">
              <p>作品內模擬 · {item.title}</p>
              <button onClick={() => setCall(false)}>結束</button>
            </div>
          )}
        </div>
      ) : app === "notes" ? (
        <>
          <div className="native-detail-scroll native-note-paper">
            <time>{item.time}</time>
            <h1>{item.title}</h1>
            <RichText value={item.richText} fallback={item.body} />
          </div>
          <footer className="native-detail-toolbar">
            <button aria-label="返回文件夾" onClick={back}>
              <Folder />
            </button>
            <span />
            <button aria-label="複製備忘錄" onClick={copy}>
              {copied ? <Check /> : <Share />}
            </button>
          </footer>
        </>
      ) : app === "calendar" ? (
        <div className="native-detail-scroll native-event-paper">
          <h1>{item.title}</h1>
          <p>{item.time}</p>
          <div className="native-detail-group">
            <small>日程</small>
            <p>{item.body}</p>
          </div>
          {Object.entries(item.meta).map(([k, v]) => (
            <div className="native-detail-group" key={k}>
              <small>{k}</small>
              <p>{v}</p>
            </div>
          ))}
        </div>
      ) : app === "safari" ? (
        <>
          <div className="native-detail-scroll native-reader">
            <h1>{item.title}</h1>
            <RichText value={item.richText} fallback={item.body} />
          </div>
          <footer className="native-reader-address">
            <Search size={16} />
            <span>{item.meta.url || item.title}</span>
            <Share size={18} />
          </footer>
        </>
      ) : (
        <div className="native-detail-scroll native-file-preview">
          <Folder size={64} color="#007aff" />
          <h2>{item.title}</h2>
          <p>{item.body}</p>
          <small>{item.time}</small>
          <button onClick={copy}>複製內容</button>
        </div>
      )}
    </div>
  );
}
