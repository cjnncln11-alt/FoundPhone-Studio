export { WeatherSkin, HealthSkin } from "./CalibratedSystemApps";
import { AudioPlayer, useTrack, type AudioControl } from "../audio";
import { useNowPlaying } from "../nowPlaying";
import { useSkinState } from "../skinState";
import {
  Calendar,
  Camera,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Folder,
  Globe,
  Grid,
  Heart,
  Home,
  Image,
  ListMusic,
  LockKeyhole,
  MapPin,
  Music,
  Pause,
  Phone,
  Play,
  Search,
  SkipForward,
  Star,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { download } from "../io";
import { safeMedia, type Item } from "../schema";
import {
  Add,
  Avatar,
  Empty,
  groupItems,
  Header,
  Media,
  meta,
  Row,
  SearchBox,
  Tabs,
  useContent,
  type Props,
} from "./shared";
export function PhoneSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "最近通話");
  const [digits, setDigits] = useState(""),
    [call, setCall] = useState("");
  const list = tab === "收藏" ? items.filter((i) => i.favorite) : items;
  return (
    <div className="catalog-skin native-phone">
      <Header p={p} />
      <div className="catalog-scroll">
        <h1>{tab}</h1>
        {tab === "撥號鍵盤" ? (
          <div className="dialer">
            <output>{digits || "輸入號碼"}</output>
            <div>
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map(
                (k) => (
                  <button key={k} onClick={() => setDigits((s) => s + k)}>
                    {k}
                    <small>
                      {
                        (
                          {
                            "2": "ABC",
                            "3": "DEF",
                            "4": "GHI",
                            "5": "JKL",
                            "6": "MNO",
                            "7": "PQRS",
                            "8": "TUV",
                            "9": "WXYZ",
                          } as Record<string, string>
                        )[k]
                      }
                    </small>
                  </button>
                ),
              )}
            </div>
            <button
              className="dial-call"
              disabled={!digits}
              aria-label="模擬撥號"
              onClick={() => {
                setCall(digits);
                const i = items.find((i) => meta(i, "number") === digits);
                if (i) p.onRead(i.id);
              }}
            >
              <Phone size={24} />
            </button>
            <button onClick={() => setDigits((s) => s.slice(0, -1))}>
              刪除
            </button>
          </div>
        ) : (
          <>
            <SearchBox value={q} set={setQ} />
            {list.map((i) => {
              const number = meta(i, "number", i.sender);
              const titleColor = meta(i, "titleColor");
              const statusColor = meta(i, "statusColor");
              return (
                <button
                  className={`call-row ${meta(i, "status") === "未接" ? "missed" : ""}`}
                  key={i.id}
                  onClick={() => p.onItem(i)}
                >
                  <Phone size={17} />
                  <span>
                    <strong style={titleColor ? { color: titleColor } : undefined}>
                      {i.title}
                    </strong>
                    <small>
                      {number && <>{number} · </>}
                      <span
                        style={
                          statusColor ? { color: statusColor } : undefined
                        }
                      >
                        {meta(i, "status", "通話記錄")}
                      </span>
                    </small>
                  </span>
                  <time>{i.time.slice(5, 10)}</time>
                </button>
              );
            })}
            <Empty items={list} />
          </>
        )}
      </div>
      <Tabs
        tabs={["收藏", "最近通話", "通訊錄", "撥號鍵盤"]}
        value={tab}
        set={setTab}
        icons={[<Star />, <Clock />, <Users />, <Grid />]}
      />
      {call && (
        <div className="virtual-call">
          <small>虛擬通話</small>
          <Avatar name={call} />
          <h2>{call}</h2>
          <p>這是作品內的通話模擬</p>
          <button aria-label="掛斷" onClick={() => setCall("")}>
            <Phone />
          </button>
        </div>
      )}
    </div>
  );
}
export function ContactsSkin(p: Props) {
  const { q, setQ, items } = useContent(p, "所有聯繫人");
  return (
    <div className="catalog-skin native-contacts">
      <Header p={p} />
      <div className="catalog-scroll">
        <h1>通訊錄</h1>
        <SearchBox value={q} set={setQ} />
        <button
          className="contact-self"
          onClick={() => {
            if (items[0]) p.onItem(items[0]);
            else if (p.creator) p.onAdd();
          }}
        >
          <Avatar name={p.owner ?? "我"} />
          <span>
            <strong>{p.owner ?? "我的名片"}</strong>
            <small>我的名片</small>
          </span>
        </button>
        {groupItems(items, "所有聯繫人").map((g) => (
          <section key={g}>
            <h4 className="native-section">{g}</h4>
            {items
              .filter((i) => (i.folder || "所有聯繫人") === g)
              .sort((a, b) => a.title.localeCompare(b.title, "zh-CN"))
              .map((i) => (
                <Row
                  key={i.id}
                  item={i}
                  onItem={p.onItem}
                  leading={<Avatar name={i.title} />}
                />
              ))}
          </section>
        ))}
        <Empty items={items} />
      </div>
    </div>
  );
}
export function PhotosSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "圖庫");
  const [album, setAlbum] = useState("");
  const list =
    tab === "收藏"
      ? items.filter((i) => i.favorite)
      : album
        ? items.filter((i) => (i.folder || "未分類") === album)
        : items;
  // 依拍攝時間（年/月）由新到舊分組
  const monthLabel = (t: string) => {
    const m = (t || "").match(/^(\d{4})-(\d{2})/);
    return m ? `${m[1]}年${Number(m[2])}月` : "未知日期";
  };
  const groups: { label: string; items: Item[] }[] = [];
  for (const i of [...list].sort((a, b) => (b.time || "").localeCompare(a.time || ""))) {
    const label = monthLabel(i.time);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(i);
    else groups.push({ label, items: [i] });
  }
  return (
    <div className="catalog-skin native-photos">
      <Header p={p} />
      <div className="catalog-scroll">
        <h1>{album || tab}</h1>
        {tab === "相簿" && !album ? (
          <div className="album-grid">
            {groupItems(items, "未分類").map((g) => (
              <button key={g} onClick={() => setAlbum(g)}>
                <Media
                  item={items.find((i) => (i.folder || "未分類") === g)!}
                />
                <strong>{g}</strong>
                <small>
                  {items.filter((i) => (i.folder || "未分類") === g).length} 項
                </small>
              </button>
            ))}
          </div>
        ) : (
          <>
            <SearchBox value={q} set={setQ} />
            {groups.map((g) => (
              <section className="photo-group" key={g.label}>
                <h2 className="photo-group-title">
                  {g.label} <span>{g.items.length}</span>
                </h2>
                <div className="photo-mosaic">
                  {g.items.map((i) => (
                    <button
                      aria-label={`查看${i.title}`}
                      key={i.id}
                      onClick={() => p.onItem(i)}
                    >
                      <Media item={i} onImage={() => p.onItem(i)} />
                      {i.favorite && <Heart size={12} fill="white" />}
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <p className="media-count">{list.length} 個項目</p>
          </>
        )}
        <Empty items={list} />
      </div>
      <Tabs
        tabs={["圖庫", "相簿", "收藏"]}
        value={tab}
        set={(t) => {
          setTab(t);
          setAlbum("");
        }}
        icons={[<Image />, <Folder />, <Heart />]}
      />
    </div>
  );
}
export function CameraSkin(p: Props) {
  const [mode, setMode] = useState("照片"),
    [index, setIndex] = useState(0);
  const frames = p.items.filter((i) =>
    mode === "視頻" ? i.kind === "video" : i.kind !== "video",
  );
  // 取景畫面：第一張為指定的自拍；左下角縮圖用標記為「相簿縮圖」的那張
  const frame = frames[index % Math.max(frames.length, 1)];
  const thumbItem = p.items.find((i) => i.folder === "相簿縮圖") || p.items[1];
  return (
    <div className="catalog-skin native-camera">
      <Header p={p} />
      <div className="camera-top">
        <span>閃光燈關閉</span>
        <span>{mode === "視頻" ? "HD · 30" : "4:3"}</span>
      </div>
      <div className="camera-view">
        {frame ? <Media item={frame} /> : <p>未設置取景畫面</p>}
        <div className="camera-grid" />
      </div>
      <div className="camera-mode">
        {["視頻", "照片"].map((m) => (
          <button
            className={mode === m ? "selected" : ""}
            key={m}
            onClick={() => {
              setMode(m);
              setIndex(0);
            }}
          >
            {m}
          </button>
        ))}
      </div>
      <div className="camera-controls">
        <span className="camera-album-thumb" aria-hidden="true">
          {thumbItem && thumbItem.media ? (
            <img src={thumbItem.media} alt="" />
          ) : (
            <Image size={24} />
          )}
        </span>
        <button
          className="camera-shutter"
          aria-label={p.creator ? "編輯拍攝畫面" : "查看拍攝內容"}
          disabled={!p.creator && !frame}
          onClick={() => (p.creator ? p.onAdd() : frame && p.onItem(frame))}
        >
          <span />
        </button>
        <button
          aria-label="切換取景畫面"
          disabled={frames.length < 2}
          onClick={() => setIndex((i) => i + 1)}
        >
          <Camera size={24} />
        </button>
      </div>
      <small className="camera-caption">作者設置的虛構取景內容</small>
    </div>
  );
}
export function SafariSkin(p: Props) {
  const [q, setQ] = useState(""),
    [tab, setTab] = useState("書籤");
  const items = p.items
    .filter((i) =>
      (i.title + i.body + meta(i, "url"))
        .toLowerCase()
        .includes(q.toLowerCase()),
    )
    .filter((i) =>
      tab === "書籤"
        ? i.favorite || i.folder !== "歷史記錄"
        : i.folder === "歷史記錄",
    );
  return (
    <div className="catalog-skin native-safari">
      <Header p={p} />
      <div className="catalog-scroll">
        <h1>{tab}</h1>
        <div className="safari-favorites">
          {items.map((i) => (
            <button key={i.id} onClick={() => p.onItem(i)}>
              <span>
                <Globe size={28} />
              </span>
              <strong>{i.title}</strong>
              <small>{meta(i, "url")}</small>
            </button>
          ))}
        </div>
        <Empty items={items} label="沒有匹配的虛構網頁" />
      </div>
      <label className="safari-address">
        <LockKeyhole size={13} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜索或輸入虛構網址"
          aria-label="地址欄"
          onKeyDown={(e) => {
            if (e.key === "Enter" && items[0]) p.onItem(items[0]);
          }}
        />
        <Search size={16} />
      </label>
      <Tabs
        tabs={["書籤", "歷史記錄"]}
        value={tab}
        set={setTab}
        icons={[<Globe />, <Clock />]}
      />
    </div>
  );
}
export function NotesSkin(p: Props) {
  const { q, setQ, items } = useContent(p, "備忘錄");
  const [folder, setFolder] = useState<string | null>(null);
  const list = folder
    ? items.filter((i) => (i.folder || "備忘錄") === folder)
    : items;
  return (
    <div className="catalog-skin native-notes">
      <Header p={p} />
      <div className="catalog-scroll">
        <button className="notes-back" onClick={() => setFolder(null)}>
          <Folder size={17} />
          文件夾
        </button>
        <h1>{folder || "所有備忘錄"}</h1>
        <SearchBox value={q} set={setQ} />
        {!folder && (
          <div className="note-folders">
            {groupItems(items, "備忘錄").map((g) => (
              <button key={g} onClick={() => setFolder(g)}>
                <Folder size={17} />
                {g}
                <small>
                  {items.filter((i) => (i.folder || "備忘錄") === g).length}
                </small>
              </button>
            ))}
          </div>
        )}
        <div className="notes-list">
          {list.map((i) => (
            <button key={i.id} onClick={() => p.onItem(i)}>
              <strong>
                {i.password && <LockKeyhole size={12} />} {i.title}
              </strong>
              <p>
                <time>{i.time.slice(5, 10)}</time>{" "}
                {i.password ? "已鎖定的備忘錄" : i.body.split("\n")[0]}
              </p>
              <small>{i.folder}</small>
            </button>
          ))}
        </div>
        <Empty items={list} />
      </div>
      <div className="notes-footer">
        <span>{list.length} 則備忘錄</span>
        <Add p={p} label="新建備忘錄" />
      </div>
    </div>
  );
}
export function CalendarSkin(p: Props) {
  const [initY, initM, initD] = (p.virtualDate || "2026-09-01")
    .split("-")
    .map(Number);
  const [month, setMonth] = useState(initM - 1),
    [year, setYear] = useState(initY),
    [day, setDay] = useState(initD);
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const list = p.items.filter((i) =>
    i.time.startsWith(`${prefix}-${String(day).padStart(2, "0")}`),
  );
  const move = (d: number) => {
    const date = new Date(Date.UTC(year, month + d, 1));
    setYear(date.getUTCFullYear());
    setMonth(date.getUTCMonth());
    setDay(1);
  };
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay(),
    days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return (
    <div className="catalog-skin native-calendar">
      <Header p={p} />
      <div className="catalog-scroll">
        <div className="month-title">
          <button aria-label="上個月" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <h2>
            {year} 年 {month + 1} 月
          </h2>
          <button aria-label="下個月" onClick={() => move(1)}>
            <ChevronRight />
          </button>
        </div>
        <div className="calendar-grid">
          {["日", "一", "二", "三", "四", "五", "六"].map((t) => (
            <small key={t}>{t}</small>
          ))}
          {Array.from({ length: first }, (_, i) => (
            <span key={"blank" + i} />
          ))}
          {Array.from({ length: days }, (_, i) => (
            <button
              className={day === i + 1 ? "selected" : ""}
              key={i}
              onClick={() => setDay(i + 1)}
            >
              {i + 1}
              {p.items.some((x) =>
                x.time.startsWith(
                  `${prefix}-${String(i + 1).padStart(2, "0")}`,
                ),
              ) && <i />}
            </button>
          ))}
        </div>
        <h4 className="native-section">
          {month + 1} 月 {day} 日
        </h4>
        {list.map((i) => (
          <button
            className="calendar-event"
            key={i.id}
            onClick={() => p.onItem(i)}
          >
            <time>{i.time.slice(-5)}</time>
            <div>
              <strong>{i.title}</strong>
              <p>{meta(i, "location", i.body)}</p>
            </div>
          </button>
        ))}
        <Empty items={list} label="當天沒有日程" />
        <Add p={p} label="添加日程" />
      </div>
    </div>
  );
}
export function MailSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "收件箱");
  const list = items.filter(
    (i) =>
      tab === "全部郵件" ||
      i.folder === tab ||
      (tab === "收件箱" &&
        (!i.folder || !["草稿", "已發送"].includes(i.folder))),
  );
  return (
    <div className="catalog-skin native-mail">
      <Header p={p} />
      <div className="mail-folders">
        {["收件箱", "草稿", "已發送", "全部郵件"].map((t) => (
          <button
            key={t}
            className={tab === t ? "selected" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="catalog-scroll">
        <h1>{tab}</h1>
        <SearchBox value={q} set={setQ} />
        {list.map((i) => (
          <button
            className="mail-preview"
            key={i.id}
            onClick={() => p.onItem(i)}
          >
            <i className={!i.read ? "unread" : ""} />
            <div>
              <strong>{i.sender}</strong>
              <h3>{i.title}</h3>
              <p>{i.body}</p>
            </div>
            <time>{i.time.slice(5, 10)}</time>
          </button>
        ))}
        <Empty items={list} />
      </div>
      <footer className="mail-footer">
        <span>{list.length} 封郵件</span>
        <Add p={p} label="寫郵件" />
      </footer>
    </div>
  );
}
export function ClockSkin(p: Props) {
  const { tab, setTab, items } = useContent(p, "鬧鐘");
  const defaultOn = items.filter((i) => i.meta?.on === "1").map((i) => i.id);
  const [enabled, setEnabled] = useSkinState<string[]>(p, "alarms", defaultOn),
    [seconds, setSeconds] = useState(0),
    [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return (
    <div className="catalog-skin native-clock">
      <Header p={p} />
      <div className="catalog-scroll">
        <h1>{tab}</h1>
        {tab === "秒表" ? (
          <div className="stopwatch">
            <output>
              {String(Math.floor(seconds / 60)).padStart(2, "0")}:
              {String(seconds % 60).padStart(2, "0")}
            </output>
            <div>
              <button
                onClick={() => {
                  setSeconds(0);
                  setRunning(false);
                }}
              >
                復位
              </button>
              <button onClick={() => setRunning(!running)}>
                {running ? "暫停" : "開始"}
              </button>
            </div>
          </div>
        ) : (
          items.map((i) => (
            <div className="alarm-row" key={i.id}>
              <button onClick={() => p.onItem(i)}>
                <time>{meta(i, "clock", i.time.slice(-5))}</time>
                <small>
                  {tab === "世界時鐘" ? meta(i, "city", i.title) : i.title}
                </small>
              </button>
              {tab === "鬧鐘" ? (
                <button
                  role="switch"
                  aria-label={`鬧鐘${i.title}`}
                  aria-checked={enabled.includes(i.id)}
                  className={`native-switch ${enabled.includes(i.id) ? "on" : ""}`}
                  onClick={() =>
                    setEnabled(
                      enabled.includes(i.id)
                        ? enabled.filter((x) => x !== i.id)
                        : [...enabled, i.id],
                    )
                  }
                >
                  <span />
                </button>
              ) : (
                <Clock size={35} />
              )}
            </div>
          ))
        )}
      </div>
      <Tabs
        tabs={["世界時鐘", "鬧鐘", "秒表"]}
        value={tab}
        set={setTab}
        icons={[<Globe />, <Clock />, <Clock />]}
      />
    </div>
  );
}
export function RemindersSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "全部");
  const [checked, setChecked] = useSkinState<string[]>(p, "checked", []);
  const list =
    tab === "已完成"
      ? items.filter((i) => checked.includes(i.id))
      : items.filter((i) => !checked.includes(i.id));
  return (
    <div className="catalog-skin native-reminders">
      <Header p={p} />
      <div className="catalog-scroll">
        <SearchBox value={q} set={setQ} />
        <div className="reminder-categories">
          {["全部", "已完成"].map((t) => (
            <button key={t} onClick={() => setTab(t)}>
              <Calendar size={22} />
              <strong>
                {t === "全部" ? items.length - checked.length : checked.length}
              </strong>
              <span>{t}</span>
            </button>
          ))}
        </div>
        <h1>{tab}</h1>
        {list.map((i) => (
          <div className="reminder-row" key={i.id}>
            <button
              aria-label={`完成${i.title}`}
              role="checkbox"
              aria-checked={checked.includes(i.id)}
              onClick={() =>
                setChecked(
                  checked.includes(i.id)
                    ? checked.filter((x) => x !== i.id)
                    : [...checked, i.id],
                )
              }
            >
              <CheckCircle size={21} />
            </button>
            <button onClick={() => p.onItem(i)}>
              <strong>{i.title}</strong>
              <small>
                {i.time} · {i.folder}
              </small>
            </button>
          </div>
        ))}
        <Add p={p} label="新提醒事項" />
      </div>
    </div>
  );
}
export function FilesSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "最近項目");
  const [folder, setFolder] = useState("");
  const list = folder
    ? items.filter((i) => (i.folder || "我的iPhone") === folder)
    : items;
  return (
    <div className="catalog-skin native-files">
      <Header p={p} />
      <div className="catalog-scroll">
        <h1>{folder || tab}</h1>
        <SearchBox value={q} set={setQ} />
        {tab === "瀏覽" && !folder ? (
          <div className="file-folders">
            {groupItems(items, "我的iPhone").map((g) => (
              <button key={g} onClick={() => setFolder(g)}>
                <Folder size={45} />
                <strong>{g}</strong>
              </button>
            ))}
          </div>
        ) : (
          <div className="file-grid">
            {list.map((i) => (
              <div key={i.id}>
                <button onClick={() => p.onItem(i)}>
                  {i.media ? <Media item={i} /> : <FileText size={49} />}
                  <strong>{i.title}</strong>
                  <small>
                    {meta(i, "extension", "文件")} ·{" "}
                    {meta(i, "size", i.time.slice(0, 10))}
                  </small>
                </button>
                <button
                  aria-label={`下載${i.title}文本`}
                  onClick={() =>
                    download(
                      new Blob([i.body], { type: "text/plain" }),
                      `${i.title}.txt`,
                    )
                  }
                >
                  <Download size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
        <Empty items={list} />
      </div>
      <Tabs
        tabs={["最近項目", "瀏覽"]}
        value={tab}
        set={(t) => {
          setTab(t);
          setFolder("");
        }}
        icons={[<Clock />, <Folder />]}
      />
    </div>
  );
}
export function MusicSkin(p: Props) {
  const { items } = useContent(p, "資料庫");
  const [song, setSong] = useTrack(p, items);
  const [showDaily, setShowDaily] = useState(true);
  const [liked, setLiked] = useState(false);
  const audioRef = useRef<AudioControl | null>(null);
  const [playing, setPlaying] = useState(false);
  const [playSeq, setPlaySeq] = useState(0);
  // 點歌即播放：切換歌曲並自增播放信號觸發 AudioPlayer 自動播放
  const playSong = (i: Item | undefined) => {
    if (!i) return;
    setSong(i);
    setPlaySeq((n) => n + 1);
  };
  // 注册切歌导航给灵动岛菜单
  const { registerNav } = useNowPlaying();
  useEffect(() => {
    if (!items.length) return;
    const step = (dir: number) => {
      const cur = Math.max(0, items.findIndex((i) => i.id === song?.id));
      playSong(items[(cur + dir + items.length) % items.length]);
    };
    registerNav({ next: () => step(1), prev: () => step(-1) });
    return () => registerNav(null);
  }, [items, song?.id, registerNav]);
  // 每日三首：固定兩首 Live，剩下一首從非 Live 歌曲隨機（不同玩家不同）
  const daily = useMemo(() => {
    const live = items.filter((i) => i.title.includes("Live"));
    const rest = items.filter((i) => !i.title.includes("Live"));
    // Live 随机固定一首，非 Live 随机两首，共三首
    const oneLive = live.length ? [live[Math.floor(Math.random() * live.length)]] : [];
    const pool = [...rest];
    const two: Item[] = [];
    while (pool.length && two.length < 2) {
      two.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    return [...oneLive, ...two];
  }, [items.length]);
  const coverColors = [
    "#8e6bbf", "#d98a5a", "#5a9bd9", "#c95a86", "#57a88c", "#b0903f",
  ];
  const cover = (i: number, size = 46, item?: Item) => {
    const src = item ? safeMedia(meta(item, "cover")) : "";
    return (
      <span
        className="qq-cover"
        style={{
          width: size,
          height: size,
          background: src
            ? undefined
            : `linear-gradient(135deg, ${coverColors[i % coverColors.length]}, ${coverColors[(i + 3) % coverColors.length]})`,
        }}
      >
        {src ? <img src={src} alt="" /> : <Music size={Math.round(size * 0.42)} />}
      </span>
    );
  };
  return (
    <div className="catalog-skin native-music qqmusic-ui">
      <div className="qq-search">
        <Search size={17} />
        <span>陈立农应援棒</span>
        <span className="qq-search-crown">¥</span>
        <span className="qq-search-music"><Music size={19} /></span>
      </div>
      <div className="catalog-scroll qq-scroll">
        <div className="qq-profile">
          <span className="qq-avatar"><img src="./images/douyin/avatar-cln.jpg" alt="" /></span>
          <div className="qq-profile-name">
            <strong>n30201</strong>
          </div>
          <button className="qq-dna">查看我的音乐DNA <ChevronRight size={14} /></button>
        </div>
        <div className="qq-carousel">
          <div className="qq-carousel-card qq-relax">
            <div className="qq-relax-text">
              <b>放松吧</b>
              <small>听旋律逐渐展开，等…</small>
            </div>
            <span className="qq-relax-play">
              <Play size={17} fill="currentColor" />
            </span>
            <div className="qq-relax-cover">{cover(2, 74)}</div>
          </div>
          <div className="qq-carousel-card qq-daily30">
            <span className="qq-daily30-art"><Music size={38} /></span>
            <div className="qq-daily30-label"><b>Daily 30</b></div>
            <small>每日30首</small>
            <span className="qq-daily30-play">
              <Play size={14} fill="currentColor" />
            </span>
          </div>
        </div>
        {showDaily && (
          <div className="qq-daily-block">
            <div className="qq-daily-head">
              <strong>周四，给歌单加点料</strong>
              <Music size={16} />
              <button className="qq-daily-playall" aria-label="播放全部" onClick={() => playSong(daily[0])}>
                <Play size={17} fill="currentColor" />
              </button>
              <button className="qq-daily-close" aria-label="关闭" onClick={() => setShowDaily(false)}>
                <X size={17} />
              </button>
            </div>
            <div className="qq-daily-songs">
              {daily.map((i, n) => (
                <button
                  className={`qq-song${song?.id === i.id ? " playing" : ""}`}
                  key={i.id}
                  onClick={() => playSong(i)}
                >
                  {cover(n, 46, i)}
                  <span className="qq-song-info">
                    <strong>
                      {i.title}
                      {i.id === "qqsong-13" && <em className="qq-song-tag">甜甜の歌</em>}
                    </strong>
                    <small>{i.sender}</small>
                  </span>
                  <Heart size={17} className="qq-song-heart" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {items.length > 0 && (
        <div className="qq-player">
          <div className="qq-player-cover">{cover(0, 40, song ?? items[0])}</div>
          <div className="qq-player-title">
            <strong>{song?.title ?? items[0].title}</strong>
            <small>Studio：新奇鹿录音室</small>
          </div>
          <button
            className={`qq-player-heart${liked ? " liked" : ""}`}
            aria-label="喜欢"
            onClick={() => setLiked(!liked)}
          >
            <Heart size={20} fill={liked ? "#f0390f" : "none"} color={liked ? "#f0390f" : "#555"} />
          </button>
          <button
            className="qq-player-toggle"
            aria-label="播放/暂停"
            onClick={() => audioRef.current?.toggle()}
          >
            {playing ? (
              <Pause size={20} fill="currentColor" />
            ) : (
              <Play size={20} fill="currentColor" />
            )}
          </button>
          <button className="qq-player-list" aria-label="播放列表">
            <ListMusic size={21} />
          </button>
          <AudioPlayer
            p={p}
            item={song ?? items[0]}
            controlRef={audioRef}
            autoPlayKey={playSeq}
            onPlayStateChange={setPlaying}
          />
        </div>
      )}
      <Tabs
        tabs={["推薦", "資料庫", "歌單"]}
        value={"推薦"}
        set={() => {}}
        icons={[<Home />, <Music />, <Folder />]}
      />
    </div>
  );
}
function LocationMap({
  items,
  onItem,
  find = false,
}: {
  items: Item[];
  onItem: (i: Item) => void;
  find?: boolean;
}) {
  return (
    <div className={`fiction-map ${find ? "find-map" : ""}`}>
      <svg viewBox="0 0 300 300" aria-label="原創虛構地圖">
        <rect width="300" height="300" fill="#e4e5d8" />
        {[35, 100, 190, 260].map((n) => (
          <path
            key={n}
            d={`M0 ${n} H300 M${n} 0 V300`}
            stroke="#fff"
            strokeWidth="11"
          />
        ))}
        <path
          d="M20 0 Q190 110 120 300"
          stroke="#b6d8df"
          strokeWidth="24"
          fill="none"
        />
        <rect x="205" y="112" width="42" height="65" rx="7" fill="#bdcfac" />
      </svg>
      {items.map((i, n) => (
        <button
          key={i.id}
          aria-label={`地圖位置${i.title}`}
          className="map-pin"
          style={{
            left: `${Math.max(5, Math.min(90, Number(meta(i, "x", String(20 + ((n * 17) % 65))))))}%`,
            top: `${Math.max(8, Math.min(80, Number(meta(i, "y", String(25 + ((n * 13) % 50))))))}%`,
          }}
          onClick={() => onItem(i)}
        >
          {find ? <Avatar name={i.title} /> : <MapPin size={24} />}
        </button>
      ))}
    </div>
  );
}
export function MapsSkin(p: Props) {
  const { q, setQ, items } = useContent(p, "地點");
  return (
    <div className="catalog-skin native-maps">
      <Header p={p} />
      <LocationMap items={items} onItem={p.onItem} />
      <div className="map-sheet">
        <SearchBox value={q} set={setQ} placeholder="搜索虛構地點" />
        <div className="map-places">
          {items.map((i) => (
            <Row key={i.id} item={i} onItem={p.onItem} leading={<MapPin />} />
          ))}
        </div>
      </div>
    </div>
  );
}
export function WalletSkin(p: Props) {
  const [selected, setSelected] = useState("");
  const [showBalance, setShowBalance] = useState(false);
  const balanceItem = p.items.find((i) => i.folder === "餘額");
  const rawBalance = balanceItem ? meta(balanceItem, "balance", "0") : "0";
  const balanceNum = Number(rawBalance) || 0;
  const balanceText = balanceNum.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const cards = p.items.filter((i) => i.folder !== "交易" && i.folder !== "餘額"),
    transactions = p.items.filter((i) => i.folder === "交易");
  return (
    <div className="catalog-skin native-wallet">
      <Header p={p} />
      <div className="catalog-scroll">
        <h1>錢包</h1>
        {balanceItem && (
          <div className="wallet-balance">
            <div className="wallet-balance-label">
              <span>餘額(元)</span>
              <button
                className="wallet-balance-eye"
                aria-label={showBalance ? "隱藏餘額" : "顯示餘額"}
                onClick={() => setShowBalance((v) => !v)}
              >
                {showBalance ? <Eye size={20} /> : <EyeOff size={20} />}
              </button>
            </div>
            <div className="wallet-balance-amount">
              {showBalance ? balanceText : "＊＊＊＊＊＊＊＊"}
            </div>
          </div>
        )}
        <div className="wallet-stack">
          {cards.map((i, n) => (
            <button
              key={i.id}
              className={selected === i.id ? "selected" : ""}
              style={{
                background: ["#252d38", "#716456", "#4a655d", "#735e6b"][n % 4],
              }}
              onClick={() => {
                setSelected(i.id);
                p.onItem(i);
              }}
            >
              <strong>{i.title}</strong>
              <span>{meta(i, "number", "••••")}</span>
              <small>{meta(i, "amount", i.sender)}</small>
            </button>
          ))}
        </div>
        <h4 className="native-section">交易記錄</h4>
        {transactions.map((i) => (
          <Row key={i.id} item={i} onItem={p.onItem} leading={<Wallet />}>
            <strong>{meta(i, "amount")}</strong>
          </Row>
        ))}
        <Empty items={p.items} />
      </div>
    </div>
  );
}
export function FindSkin(p: Props) {
  const { tab, setTab, items } = useContent(p, "設備");
  const list = items.filter((i) =>
    tab === "設備" ? i.folder !== "人物" : i.folder === "人物",
  );
  return (
    <div className="catalog-skin native-find">
      <Header p={p} />
      <LocationMap items={list} onItem={p.onItem} find />
      <div className="find-sheet">
        <h2>{tab}</h2>
        {list.map((i) => (
          <Row
            key={i.id}
            item={i}
            onItem={p.onItem}
            leading={<Avatar name={i.title} />}
          >
            {meta(i, "status", "位置記錄")}
          </Row>
        ))}
        <Empty items={list} />
      </div>
      <Tabs
        tabs={["人物", "設備"]}
        value={tab}
        set={setTab}
        icons={[<Users />, <MapPin />]}
      />
    </div>
  );
}
