import { AudioPlayer, useTrack, type AudioControl } from "../audio";
import { useNowPlaying } from "../nowPlaying";
import { useSkinState } from "../skinState";
import {
  AtSign,
  Bookmark,
  Camera,
  Check,
  ChevronLeft,
  Clock,
  Compass,
  Heart,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  Maximize2,
  Menu,
  MessageCircle,
  Mic,
  MoreVertical,
  MonitorPlay,
  Music,
  Pause,
  Play,
  Plus,
  Search,
  Share2,
  ShoppingBag,
  SkipForward,
  Smile,
  ThumbsDown,
  Trash2,
  User,
  UserPlus,
  Users,
  Video,
  Wallet,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  type UIEvent as ReactUIEvent,
} from "react";
import { safeMedia, type Item } from "../schema";
import {
  PausingVideo,
  pauseAllMedia,
  releaseMedia,
  requestPlay,
  resumeAllMedia,
  setMediaActive,
} from "./shared";
import {
  Avatar,
  Empty,
  groupItems,
  Header,
  Media,
  meta,
  SearchBox,
  Tabs,
  useContent,
  type Props,
} from "./shared";
/** 圖集原聲 BGM：進場自動播，滑走自動停；被自動播放攔截時等任意手勢恢復 */
function PhotoBgm({
  src,
  stage,
}: {
  src: string;
  stage: RefObject<HTMLDivElement | null>;
}) {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    const st = stage.current;
    if (!el || !st || typeof IntersectionObserver === "undefined") return;
    // 觀察器嚴格按真實視口比例（無 rootMargin）：滑出即停，落定才播。
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          const visible = en.isIntersecting && en.intersectionRatio >= 0.6;
          setMediaActive(el, visible);
          if (visible && el.paused) void requestPlay(el);
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    io.observe(st);
    // 自動播放被攔截時，用戶在當前圖集上的首次手勢恢復即可；
    // requestPlay 內置 active 校驗，已滑走的圖集不會被喚醒——杜絕"點一下全都在響"。
    const resume = () => {
      if (el.paused) void requestPlay(el);
    };
    st.addEventListener("pointerdown", resume);
    st.addEventListener("touchstart", resume);
    return () => {
      io.disconnect();
      st.removeEventListener("pointerdown", resume);
      st.removeEventListener("touchstart", resume);
      releaseMedia(el);
    };
  }, [src, stage]);
  return <audio ref={ref} src={src} loop preload="auto" />;
}

/** 信息流強制一次手勢只翻一個作品（抖音式翻頁：觸摸 + 滾輪） */
function useFeedPager(
  ref: RefObject<HTMLDivElement | null>,
  active: boolean,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    let startY = 0;
    let startX = 0;
    let startTop = 0;
    let moved = false;
    let locked = false;
    let wheelLock = false;
    let timer: number | null = null;
    // 一直關閉 CSS 吸附，滾動位置完全由 JS 按頁精確控制，避免原生慣性+吸附與
    // 自定義翻頁疊加導致「一滑跳兩頁」。
    const prevSnap = el.style.scrollSnapType;
    el.style.scrollSnapType = "none";
    const finish = () => {
      locked = false;
      if (timer !== null) window.clearTimeout(timer);
      timer = null;
      el.removeEventListener("scrollend", finish);
    };
    const h = () => el.clientHeight || 1;
    const pageIndex = () => Math.max(0, Math.round(el.scrollHeight / h()) - 1);
    const flip = (target: number) => {
      locked = true;
      const top = target * h();
      el.scrollTo({ top, behavior: "smooth" });
      el.addEventListener("scrollend", finish);
      // scrollend 兼容兜底：動畫時長之上再留一點餘量
      timer = window.setTimeout(finish, 800);
    };
    const onStart = (e: TouchEvent) => {
      if (locked) return;
      const t = e.touches[0];
      if (!t) return;
      startY = t.clientY;
      startX = t.clientX;
      // 鎖定目前的實際頁（scrollTop 一定是 h() 的整數倍）
      startTop = el.scrollTop;
      moved = false;
    };
    const onMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      const dy = startY - t.clientY;
      const dx = t.clientX - startX;
      // 橫向滑動（圖集翻照片）交給原生橫滑，不攔截
      if (!moved && Math.abs(dx) > Math.abs(dy)) return;
      // 縱向：全程阻止原生滾動，只認我们自己的分頁
      e.preventDefault();
      if (locked || moved) return;
      if (Math.abs(dy) > 45) {
        moved = true;
        const idx = Math.round(startTop / h());
        const target = Math.max(0, Math.min(pageIndex(), dy > 0 ? idx + 1 : idx - 1));
        if (target !== idx) flip(target);
        else finish();
      }
    };
    const onEnd = () => {
      // 手勢結束但未觸發翻頁（小幅滑動）：回到當前頁，保持對齊
      if (!locked && !moved) el.scrollTo({ top: Math.round(el.scrollTop / h()) * h(), behavior: "smooth" });
      moved = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 4) return;
      e.preventDefault();
      if (locked || wheelLock) return;
      wheelLock = true;
      window.setTimeout(() => {
        wheelLock = false;
      }, 450);
      const idx = Math.round(el.scrollTop / h());
      const target = Math.max(
        0,
        Math.min(pageIndex(), e.deltaY > 0 ? idx + 1 : idx - 1),
      );
      if (target !== idx) flip(target);
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.style.scrollSnapType = prevSnap;
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("wheel", onWheel);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [ref, active]);
}

/** 互動數格式化：過萬顯示 x.x萬 */
const fmtCount = (n: number) =>
  n >= 10000 ? `${(n / 10000).toFixed(1)}萬` : `${n}`;

/** 抖音「我」頁：資料卡 + 作品九宮格（板塊對照真實抖音個人主頁） */
function DouyinMe({
  items,
  onOpen,
}: {
  items: Item[];
  onOpen: (index: number) => void;
}) {
  const [sub, setSub] = useState("作品");
  const shown = sub === "作品" ? items : [];
  const tools = [
    { icon: <MonitorPlay size={22} />, label: "主播中心" },
    { icon: <ShoppingBag size={22} />, label: "我的訂單" },
    { icon: <Clock size={22} />, label: "觀看歷史" },
    { icon: <Wallet size={22} />, label: "我的錢包" },
    { icon: <LayoutGrid size={22} />, label: "全部功能" },
  ];
  return (
    <div className="dy-me">
      <div className="dy-me-top" aria-hidden="true">
        <span className="dy-me-pill">
          <UserPlus size={15} />
          好友
        </span>
        <span className="dy-me-round">
          <Users size={17} />
        </span>
        <span className="dy-me-round">
          <Search size={17} />
        </span>
        <span className="dy-me-round">
          <Menu size={17} />
        </span>
      </div>
      <div className="dy-me-bg" aria-hidden="true" />
      <div className="dy-me-hero">
        <img
          className="dy-me-avatar"
          src="./images/douyin/avatar-cln.jpg"
          alt="陳立農"
        />
        <div className="dy-me-names">
          <h2>陳立農</h2>
          <small>抖音號：123822946</small>
        </div>
      </div>
      <div className="dy-me-panel">
        <div className="dy-me-stats">
          <div>
            <b>8826.6萬</b>
            <span>獲贊</span>
          </div>
          <div>
            <b>5</b>
            <span>關注</span>
          </div>
          <div>
            <b>469.3萬</b>
            <span>粉絲</span>
          </div>
          <button className="dy-me-edit" type="button">
            編輯主頁
          </button>
        </div>
        <p className="dy-me-bio">傳奇星娛樂藝人 歌手演員</p>
        <div className="dy-me-tools">
          {tools.map((t) => (
            <div key={t.label}>
              {t.icon}
              <span>{t.label}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="dy-me-tabs">
        {["作品", "日常", "收藏", "喜歡"].map((t) => (
          <button
            key={t}
            className={sub === t ? "selected" : ""}
            onClick={() => setSub(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="dy-me-grid">
        {shown.map((i, n) => (
          <button
            key={i.id}
            className="dy-me-cell"
            onClick={() => onOpen(n)}
            aria-label={`播放${i.body || i.title}`}
          >
            <img src={meta(i, "videoCover")} alt="" loading="lazy" />
            {meta(i, "pinned") === "1" && (
              <span className="dy-me-pin">置頂</span>
            )}
            <span className="dy-me-plays">
              <Play size={11} />
              {fmtCount(i.likes)}
            </span>
          </button>
        ))}
        {sub !== "作品" && <Empty items={[]} />}
      </div>
    </div>
  );
}

function TrackPlayer({  item,
  p,
  onNext,
}: {
  item: Item;
  p: Props;
  onNext: () => void;
}) {
  return (
    <div className="track-player">
      <button onClick={() => p.onItem(item)}>
        <Music size={20} />
        <span>
          {item.title}
          <small>{item.sender}</small>
        </span>
      </button>
      {item.kind === "audio" && safeMedia(item.media) ? (
        <AudioPlayer p={p} item={item} />
      ) : (
        <button onClick={() => p.onItem(item)}>查看</button>
      )}
      <button aria-label="下一首" onClick={onNext}>
        <SkipForward size={19} />
      </button>
    </div>
  );
}
export function SpotifySkin(p: Props) {
  const { items } = useContent(p, "首頁");
  const [track, setTrack] = useTrack(p, items);
  const [nav, setNav] = useState("首頁");
  const [filter, setFilter] = useState("全部");
  const audioRef = useRef<AudioControl | null>(null);
  const [playing, setPlaying] = useState(false);
  const [playSeq, setPlaySeq] = useState(0);
  const playTrack = (i: Item | undefined) => {
    if (!i) return;
    setTrack(i);
    setPlaySeq((n) => n + 1);
  };
  // 注册切歌导航给灵动岛菜单
  const { registerNav } = useNowPlaying();
  useEffect(() => {
    if (!items.length) return;
    const step = (dir: number) => {
      const cur = Math.max(0, items.findIndex((i) => i.id === track?.id));
      playTrack(items[(cur + dir + items.length) % items.length]);
    };
    registerNav({ next: () => step(1), prev: () => step(-1) });
    return () => registerNav(null);
  }, [items, track?.id, registerNav]);
  const filters = ["全部", "音乐", "播客", "有声书"];
  const coverColors = ["#8a5a4a", "#b5764e", "#7a6a55", "#9c6b3f", "#6d5a48", "#a06a52"];
  const cover = (n: number, size = 44, item?: Item) => {
    const src = item ? safeMedia(meta(item, "cover")) : "";
    return (
      <span
        className="sp-cover"
        style={{
          width: size,
          height: size,
          background: src
            ? undefined
            : `linear-gradient(135deg, ${coverColors[n % coverColors.length]}, #d8b48a)`,
        }}
      >
        {src ? <img src={src} alt="" /> : <Music size={Math.round(size * 0.4)} />}
      </span>
    );
  };
  return (
    <div className="catalog-skin spotify-ui sp-home">
      <div className="catalog-scroll sp-scroll">
        <div className="sp-toprow">
          <span className="sp-avatar">V</span>
          <div className="sp-filters">
            {filters.map((f) => (
              <button
                key={f}
                className={filter === f ? "selected" : ""}
                onClick={() => setFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <p className="sp-subtitle">体验根据你的音乐品味打造的专属歌单</p>
        <h1 className="sp-title">开始收听</h1>
        <div className="sp-listen">
          {items.map((i, n) => {
            const active = track?.id === i.id;
            return (
              <button
                key={i.id}
                className={`sp-listen-item${active ? " active" : ""}`}
                onClick={() => playTrack(i)}
              >
                {cover(n, 44, i)}
                <span className="sp-listen-info">
                  <strong>{i.title}</strong>
                  <small>{i.sender}</small>
                </span>
                {active ? (
                  <span className="sp-eq"><i /><i /><i /></span>
                ) : (
                  <span className="sp-dots">⋮</span>
                )}
                {active && <Check size={17} className="sp-checked" />}
              </button>
            );
          })}
        </div>
        <div className="sp-section-title">你关注的艺人创作的专辑</div>
        <div className="sp-albums">
          {[
            { name: "无数", src: "./images/spotify/xue-wushu.jpg" },
            { name: "怪咖", src: "./images/spotify/xue-guaika.jpg" },
            { name: "天外来物", src: "./images/spotify/xue-tianwailaiwu.jpg" },
          ].map((album) => (
            <div className="sp-album-nointeract" key={album.name}>
              <span className="sp-album-cover">
                <span className="sp-cover" style={{ width: 118, height: 118 }}>
                  <img src={album.src} alt="" />
                </span>
              </span>
              <strong>{album.name}</strong>
              <small>薛之谦</small>
            </div>
          ))}
        </div>
        <div className="sp-section-title">今日推荐</div>
        <div className="sp-recs">
          {items.map((i, n) => (
            <button key={i.id} onClick={() => playTrack(i)}>
              {cover(n + 2, 100, i)}
              <strong>{meta(i, "album")}</strong>
              <small>{i.sender}</small>
            </button>
          ))}
        </div>
      </div>
      {items.length > 0 && (
        <div className="sp-miniplayer">
          {cover(0, 38, track ?? items[0])}
          <div className="sp-miniplayer-info">
            <strong>{track?.title ?? items[0].title}</strong>
            <small>{track?.sender ?? items[0].sender}</small>
          </div>
          <span className="sp-mini-device">▣</span>
          <Check size={18} className="sp-mini-check" />
          <button
            className="sp-mini-pause"
            aria-label="暂停/播放"
            onClick={() => audioRef.current?.toggle()}
          >
            {playing ? (
              <Pause size={19} fill="currentColor" />
            ) : (
              <Play size={19} fill="currentColor" />
            )}
          </button>
          <AudioPlayer
            p={p}
            item={track ?? items[0]}
            controlRef={audioRef}
            autoPlayKey={playSeq}
            onPlayStateChange={setPlaying}
          />
        </div>
      )}
      <nav className="sp-bottomnav">
        {[
          { key: "首頁", label: "主页", icon: <Home size={21} /> },
          { key: "搜索", label: "搜索", icon: <Search size={21} /> },
          { key: "音乐库", label: "音乐库", icon: <Music size={21} /> },
          { key: "Premium", label: "Premium", icon: <SpotifyIcon /> },
          { key: "创建", label: "创建", icon: <Plus size={23} /> },
        ].map((t) => (
          <button
            key={t.key}
            className={nav === t.key ? "selected" : ""}
            onClick={() => setNav(t.key)}
          >
            {t.icon}
            <small>{t.label}</small>
          </button>
        ))}
      </nav>
    </div>
  );
}

function SpotifyIcon() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="currentColor" />
      <path d="M6.5 9.2c4.2-1.2 8.6-.6 12 1.5M7 12.3c3.5-.9 7.2-.4 10 1.3M7.6 15.3c2.9-.7 5.9-.3 8.2 1.1" stroke="#111" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}
export function NeteaseSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "發現");
  const [folder, setFolder] = useState(""),
    [track, setTrack] = useTrack(p, items);
  const list = folder
    ? items.filter((i) => (i.folder || "我的歌單") === folder)
    : items;
  return (
    <div className="catalog-skin netease-ui">
      <Header p={p} />
      <div className="catalog-scroll">
        <SearchBox value={q} set={setQ} />
        {tab === "發現" ? (
          <>
            <div className="netease-feature">
              <Music size={44} />
              <h2>推薦歌單</h2>
            </div>
            <div className="netease-shelves">
              {groupItems(items, "我的歌單").map((g) => (
                <button
                  key={g}
                  onClick={() => {
                    setFolder(g);
                    setTab("我的");
                  }}
                >
                  <Music size={33} />
                  <strong>{g}</strong>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="netease-profile">
              <Avatar name={p.owner ?? "我"} />
              <h2>{p.owner ?? "我的音樂"}</h2>
            </div>
            <h3>{folder || "我的歌單"}</h3>
          </>
        )}
        {list.map((i, n) => (
          <div className="netease-track" key={i.id}>
            <button
              onClick={() => {
                setTrack(i);
              }}
            >
              <span>{n + 1}</span>
              <div>
                <strong>{i.title}</strong>
                <small>
                  {i.sender} · {meta(i, "album")}
                </small>
              </div>
            </button>
            <button
              aria-label={`歌曲詳情${i.title}`}
              onClick={() => p.onItem(i)}
            >
              <MessageCircle size={18} />
            </button>
          </div>
        ))}
        <Empty items={list} />
      </div>
      {track && (
        <TrackPlayer
          item={track}
          p={p}
          onNext={() =>
            setTrack(
              items[
                (items.findIndex((i) => i.id === track.id) + 1) % items.length
              ],
            )
          }
        />
      )}
      <Tabs
        tabs={["發現", "我的"]}
        value={tab}
        set={(t) => {
          setTab(t);
          setFolder("");
        }}
        icons={[<Compass />, <Music />]}
      />
    </div>
  );
}
export function YouTubeSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "首頁");
  const [category, setCategory] = useState("全部");
  const list = items.filter((i) =>
    tab === "Shorts"
      ? i.folder === "Shorts"
      : tab === "訂閱"
        ? i.folder === "訂閱"
        : tab === "播放列表"
          ? i.favorite || i.folder === "播放列表"
          : category === "全部" || i.folder === category,
  );
  return (
    <div className="catalog-skin youtube-ui">
      <Header p={p} />
      <SearchBox value={q} set={setQ} />
      <div className="youtube-chips">
        {["全部", ...groupItems(items).filter((g) => g !== "未分類")].map(
          (g) => (
            <button
              className={category === g ? "selected" : ""}
              key={g}
              onClick={() => setCategory(g)}
            >
              {g}
            </button>
          ),
        )}
      </div>
      <div className="catalog-scroll">
        <div className={tab === "Shorts" ? "youtube-shorts" : "youtube-videos"}>
          {list.map((i) => (
            <article key={i.id}>
              <button className="youtube-thumb" onClick={() => p.onItem(i)}>
                <Media item={i} />
                {meta(i, "duration") && <time>{meta(i, "duration")}</time>}
              </button>
              <button className="youtube-byline" onClick={() => p.onItem(i)}>
                <Avatar name={i.sender} />
                <div>
                  <strong>{i.title}</strong>
                  <small>
                    {i.sender} · {meta(i, "views", "—")} 次播放
                  </small>
                </div>
              </button>
            </article>
          ))}
        </div>
        <Empty items={list} />
      </div>
      <Tabs
        tabs={["首頁", "Shorts", "訂閱", "播放列表"]}
        value={tab}
        set={setTab}
        icons={[<Home />, <Video />, <Users />, <User />]}
      />
    </div>
  );
}
export function BilibiliSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "首頁");
  const [category, setCategory] = useState("推薦");
  const list =
    tab === "歷史"
      ? items.filter((i) => i.folder === "歷史")
      : tab === "動態"
        ? items.filter((i) => i.folder === "動態")
        : category === "推薦"
          ? items
          : items.filter((i) => i.folder === category);
  return (
    <div className="catalog-skin bilibili-ui">
      <Header p={p} />
      <div className="bili-search">
        <Avatar name={p.owner ?? "我"} />
        <SearchBox value={q} set={setQ} />
      </div>
      <div className="bili-categories">
        {["推薦", "動畫", "音樂", "生活"].map((c) => (
          <button
            key={c}
            className={category === c ? "selected" : ""}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="catalog-scroll">
        <div className="bili-grid">
          {list.map((i) => (
            <button key={i.id} onClick={() => p.onItem(i)}>
              <div>
                <Media item={i} />
                <small>
                  <Play size={10} />
                  {meta(i, "views", "—")}
                  <time>{meta(i, "duration")}</time>
                </small>
              </div>
              <strong>{i.title}</strong>
              <span>UP · {i.sender}</span>
            </button>
          ))}
        </div>
        <Empty items={list} />
      </div>
      <Tabs
        tabs={["首頁", "動態", "歷史"]}
        value={tab}
        set={setTab}
        icons={[<Home />, <MessageCircle />, <User />]}
      />
    </div>
  );
}
function VerticalVideo({
  p,
  item,
  onComments,
  hideFollow = false,
}: {
  p: Props;
  item: Item;
  onComments?: (item: Item) => void;
  /** 自己主頁的作品不顯示關注加號 */
  hideFollow?: boolean;
}) {
  const [liked, setLiked] = useSkinState<boolean>(p, `liked-${item.id}`, false),
    [saved, setSaved] = useSkinState<boolean>(p, `saved-${item.id}`, false);
  // 圖集（抖音圖文帖）：全屏照片 + 左右滑動 + 圓點指示，雙擊同樣可點讚
  const [dot, setDot] = useState(0);
  const [burst, setBurst] = useState<{ x: number; y: number } | null>(null);
  // 橫屏原視頻按原始比例完整顯示（contain），豎屏視頻鋪滿（cover）。
  // 用視頻真實尺寸自動判定，不再按 id 硬編碼，新增橫屏作品也能正確顯示。
  const [landscape, setLandscape] = useState(false);
  const tapRef = useRef<{ t: number } | null>(null);
  const burstTimer = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  // 桌面鼠标拖动图集：原生 overflow-x 只响应触摸，鼠标需手动驱动 scrollLeft
  const dragRef = useRef<{ x: number; left: number; active: boolean; moved: boolean } | null>(null);
  const onTrackPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const el = trackRef.current;
    if (!el) return;
    dragRef.current = { x: e.clientX, left: el.scrollLeft, active: true, moved: false };
    el.setPointerCapture(e.pointerId);
  };
  const onTrackPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = trackRef.current;
    if (!d?.active || !el) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 4) d.moved = true;
    el.scrollLeft = d.left - dx;
    e.preventDefault();
  };
  const onTrackPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d?.active) return;
    d.active = false;
    const el = trackRef.current;
    if (el) {
      el.releasePointerCapture?.(e.pointerId);
      // 拖動後吸附到最近一張
      const idx = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      el.scrollTo({ left: idx * el.clientWidth, behavior: "smooth" });
    }
    if (d.moved) tapRef.current = null; // 拖動不觸發雙擊點讚
  };
  useEffect(
    () => () => {
      if (burstTimer.current) window.clearTimeout(burstTimer.current);
    },
    [],
  );
  const fmt = (n: number) =>
    n >= 10000 ? `${(n / 10000).toFixed(1)}萬` : `${n}`;
  const cCount = Number(meta(item, "commentsCount")) || item.comments.length;
  const sCount = Number(meta(item, "sharesCount"));
  const fCount = Number(meta(item, "collectCount"));
  // 發布日期：存的是 yy-mm-dd HH:MM，顯示成 20yy-mm-dd
  const rawPub = meta(item, "publishedAt");
  const pub = rawPub ? `20${rawPub.slice(0, 8)}` : "";
  // 豎屏流視頻：HLS 循環自動播放，滑走即停（PausingVideo 的可視區檢測）
  const vSrc = safeMedia(item.meta?.video ?? "");
  const vCover = safeMedia(item.meta?.videoCover ?? "");
  const photos: string[] = vSrc ? [] : item.mediaList;
  const musicSrc = safeMedia(item.meta?.audio ?? "");
  /** 圖集雙擊點讚（與視頻一致的 320ms 判定窗口） */
  const onPhotoTap = (e: ReactPointerEvent<HTMLDivElement>) => {
    const now = Date.now();
    const prev = tapRef.current;
    tapRef.current = { t: now };
    if (!prev || now - prev.t > 320) return;
    tapRef.current = null;
    e.preventDefault();
    setLiked(true);
    const rect = e.currentTarget.getBoundingClientRect();
    setBurst({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    if (burstTimer.current) window.clearTimeout(burstTimer.current);
    burstTimer.current = window.setTimeout(() => setBurst(null), 850);
  };
  const onTrackScroll = (e: ReactUIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    setDot(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  };
  return (
    <article className="vertical-video">
      {vSrc ? (
        <PausingVideo
          src={vSrc}
          className={landscape ? "dy-video-contain" : ""}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            setLandscape(v.videoWidth > v.videoHeight);
          }}
          loop
          autoStart
          playsInline
          controls={false}
          preload="metadata"
          poster={vCover || undefined}
          // 抖音交互：單擊暫停/繼續，雙擊點讚（紅心）
          tapToggle
          onDoubleTap={() => setLiked(true)}
        />
      ) : photos.length ? (
        <div className="dy-photo-stage" ref={stageRef} onPointerUp={onPhotoTap}>
          {musicSrc && <PhotoBgm src={musicSrc} stage={stageRef} />}
          <div
            className="dy-photo-track"
            ref={trackRef}
            onScroll={onTrackScroll}
            onPointerDown={onTrackPointerDown}
            onPointerMove={onTrackPointerMove}
            onPointerUp={onTrackPointerUp}
            onPointerCancel={onTrackPointerUp}
          >
            {photos.map((src, i) => (
              <img
                key={i}
                src={src}
                alt={`${item.title} ${i + 1}`}
                draggable={false}
              />
            ))}
          </div>
          {photos.length > 1 && (
            <>
              <span className="dy-photo-hint" aria-hidden="true">
                左右滑動查看照片
              </span>
              <div className="dy-photo-dots" aria-hidden="true">
                {photos.map((_, i) => (
                  <i key={i} className={i === dot ? "on" : ""} />
                ))}
              </div>
            </>
          )}
          {burst && (
            <span
              className="dy-like-burst"
              style={{ left: burst.x, top: burst.y }}
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" width="86" height="86" aria-hidden="true">
                <path
                  d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
                  fill="#fe2c55"
                  stroke="#fe2c55"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          )}
        </div>
      ) : (
        <Media item={item} />
      )}
      <span className="dy-play-badge" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="30" height="30">
          <path d="M8 5.5v13l11-6.5z" fill="#fff" />
        </svg>
      </span>
      <div className="vertical-actions">
        {/* 頭像無任何交互；下方紅色加號為關注按鈕樣式（對照真實抖音） */}
        <button aria-label={`作者${item.sender}`}>
          <Avatar name={item.sender} src={item.avatar} />
          {!hideFollow && (
            <span className="dy-follow-plus" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="13" height="13">
                <path
                  d="M12 5v14M5 12h14"
                  stroke="#fff"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
            </span>
          )}
        </button>
        <button
          aria-label={`喜歡${item.title}`}
          onClick={() => setLiked(!liked)}
        >
          <Heart size={29} fill={liked ? "#f44368" : "white"} />
          <small>{fmt(item.likes + (liked ? 1 : 0))}</small>
        </button>
        <button
          aria-label={`評論${item.title}`}
          onClick={() =>
            onComments ? onComments(item) : p.onItem(item)
          }
        >
          <MessageCircle size={29} />
          <small>{fmt(cCount)}</small>
        </button>
        <button
          aria-label={`收藏${item.title}`}
          onClick={() => setSaved(!saved)}
        >
          <Bookmark size={27} fill={saved ? "#f8cc55" : "none"} />
          <small>{Number.isFinite(fCount) && fCount > 0 ? fmt(fCount) : ""}</small>
        </button>
        <button aria-label={`分享${item.title}`}>
          <Share2 size={26} />
          <small>{Number.isFinite(sCount) && sCount > 0 ? fmt(sCount) : ""}</small>
        </button>
      </div>
      <div className="vertical-caption">
        <strong>@{item.sender}</strong>
        <p>{item.body}</p>
        {pub && <em className="dy-pub-date">{pub}</em>}
        <small>
          <Music size={11} />
          {item.title}
        </small>
      </div>
    </article>
  );
}
/** 抖音搜索頁（對照真實抖音：搜索框 + 歷史搜索 + 猜你想看 + 視頻卡片瀑布流） */
function DouyinSearch({ onClose }: { onClose: () => void }) {
  // 歷史搜索記錄（用戶指定：保留原文）
  const history = [
    "公仔收藏室佈置",
    "公仔展示櫃推薦",
    "金鏟鏟之戰陣容推薦",
    "手串怎麼盤比較漂亮",
    "釣魚穿什麼比較不會曬黑",
    "烏龜的蛋怎麼孵化",
  ];
  //「猜你想看」推薦詞：繁體，兩列排列
  const suggestWords = [
    "路亞",
    "電影推薦",
    "擬餌收藏展示",
    "野生動物",
    "異寵",
    "戶外露營帳篷",
    "民謠歌曲現場",
    "釣魚空軍合集",
  ];
  //「猜你想看」下的兩張固定卡片：照截圖一比一，不聯動推薦流、不交互
  const searchCards = [
    {
      cover: "./images/douyin/search-card-fish.jpg",
      title: "还没有从兴奋中缓过来，竟又偶遇巨翘",
      author: "海边的阿哲",
      avatar: "./images/douyin/avatar-tang.jpg",
      likes: "9424",
    },
    {
      cover: "./images/douyin/search-card-concert.jpg",
      title: "🐰",
      author: "兔子不睡觉",
      avatar: "./images/douyin/avatar-fw-vivi.jpg",
      likes: "3.7万",
    },
  ];
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [sub, setSub] = useState("猜你想看");
  const shownHistory = cleared ? [] : expanded ? history : history.slice(0, 6);
  return (
    <div className="dy-search-page">
      <div className="dy-search-head">
        <button aria-label="返回" onClick={onClose}>
          <ChevronLeft size={24} />
        </button>
        <label className="dy-search-box">
          <input
            aria-label="搜索"
            placeholder="宠物猪"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              className="dy-search-clear"
              aria-label="清空"
              onClick={() => setQuery("")}
              type="button"
            >
              <X size={15} />
            </button>
          )}
          <button className="dy-search-cam" aria-label="相機" type="button">
            <Camera size={19} />
          </button>
        </label>
        <button className="dy-search-go" type="button">
          搜索
        </button>
      </div>
      <div className="dy-search-body">
        {/* 歷史搜索：兩列詞，末行右側為「展開更多歷史」與刪除 */}
        {shownHistory.length > 0 && (
          <div className="dy-search-section dy-search-history">
            <div className="dy-search-history-grid">
              {shownHistory.map((h) => (
                <button key={h} onClick={() => setQuery(h)}>
                  {h}
                </button>
              ))}
              <div className="dy-search-history-foot">
                <button
                  className="dy-search-expand"
                  onClick={() => setExpanded((v) => !v)}
                >
                  {expanded ? "收起" : "展开更多历史"}
                  <ChevronLeft
                    size={13}
                    style={{ transform: expanded ? "rotate(90deg)" : "rotate(-90deg)" }}
                  />
                </button>
                <button
                  className="dy-search-trash"
                  aria-label="刪除歷史"
                  onClick={() => setCleared(true)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 猜你想看推薦詞區（圈選區塊）：兩列詞 + 右側豎排三點 */}
        <div className="dy-search-section dy-search-suggest">
          <div className="dy-search-suggest-grid">
            {suggestWords.map((w) => (
              <button key={w} onClick={() => setQuery(w)}>
                {w}
              </button>
            ))}
          </div>
          <button className="dy-search-suggest-more" aria-label="更多">
            <MoreVertical size={18} />
          </button>
        </div>

        <div className="dy-search-tabs">
          {["猜你想看", "抖音热榜", "台北榜", "直播榜", "团购榜"].map((t) => (
            <button
              key={t}
              className={sub === t ? "selected" : ""}
              onClick={() => setSub(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="dy-search-grid">
          {searchCards.map((c) => (
            <div className="dy-search-card" key={c.title}>
              <div className="dy-search-card-cover">
                <img src={c.cover} alt="" />
              </div>
              <p className="dy-search-card-title">{c.title}</p>
              <div className="dy-search-card-foot">
                <span className="dy-search-card-author">
                  <img className="dy-search-card-avatar" src={c.avatar} alt="" />
                  <span className="dy-search-card-name">{c.author}</span>
                </span>
                <span className="dy-search-card-likes">
                  <Heart size={13} /> {c.likes}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* 右下角語音搜索懸浮鈕 */}
      <button className="dy-search-mic" aria-label="語音搜索">
        <Mic size={24} />
      </button>
    </div>
  );
}

export function DouyinSkin(p: Props) {
  const { tab, setTab, items } = useContent(p, "推薦");
  const [cmItem, setCmItem] = useState<Item | null>(null);
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<HTMLDivElement | null>(null);
  useFeedPager(feedRef, tab !== "我");
  useFeedPager(playerRef, openIdx !== null);
  // 「我的作品」只在個人主頁展示；「關注」博主的視頻只在關注頁展示，都不進推薦流
  const list = (
    tab === "推薦" ? items : items.filter((i) => i.folder === tab)
  ).filter(
    (i) => i.folder !== "我的作品" && !(tab === "推薦" && i.folder === "關注"),
  );
  const myItems = items.filter((i) => i.folder === "我的作品");
  // 個人主頁順序：置頂在前
  const ordered = [
    ...myItems.filter((i) => meta(i, "pinned") === "1"),
    ...myItems.filter((i) => meta(i, "pinned") !== "1"),
  ];
  // 點開作品後定位到對應位置，之後可上下滑連續刷
  useEffect(() => {
    if (openIdx === null) return;
    const el = playerRef.current;
    if (!el) return;
    const t = window.setTimeout(() => {
      el.scrollTop = openIdx * el.clientHeight;
    }, 30);
    return () => window.clearTimeout(t);
  }, [openIdx]);
  // 打開搜索頁：暫停背景視頻/圖集聲音；關閉後恢復視口內那條
  useEffect(() => {
    if (showSearch) pauseAllMedia();
    else resumeAllMedia();
  }, [showSearch]);
  return (
    <div className="catalog-skin douyin-ui">
      <Header p={p} />
      {tab !== "我" && (
        <div className="douyin-top">
          {["關注", "推薦"].map((t) => (
            <button
              className={tab === t ? "selected" : ""}
              key={t}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
          <button
            className="dy-top-search"
            aria-label="搜索"
            onClick={() => setShowSearch(true)}
          >
            <Search size={20} />
          </button>
        </div>
      )}
      {tab === "我" ? (
        <DouyinMe items={ordered} onOpen={setOpenIdx} />
      ) : (
        <div className="vertical-feed" ref={feedRef}>
          {list.map((i) => (
            <VerticalVideo
              key={i.id}
              p={p}
              item={i}
              onComments={setCmItem}
              hideFollow={tab !== "推薦"}
            />
          ))}
          <Empty items={list} />
        </div>
      )}
      {openIdx !== null && (
        <div className="dy-me-player">
          <button
            className="dy-me-back"
            aria-label="返回主頁"
            onClick={() => setOpenIdx(null)}
          >
            <ChevronLeft size={28} />
          </button>
          <button className="dy-me-search" aria-label="搜索" type="button">
            <Search size={24} />
          </button>
          <div
            className="vertical-feed"
            ref={playerRef}
          >
            {ordered.map((i) => (
              <VerticalVideo
                key={i.id}
                p={p}
                item={i}
                onComments={setCmItem}
                hideFollow
              />
            ))}
          </div>
        </div>
      )}
      {cmItem && (
        <DouyinComments item={cmItem} onClose={() => setCmItem(null)} />
      )}
      {showSearch && <DouyinSearch onClose={() => setShowSearch(false)} />}
      <Tabs
        tabs={["推薦", "關注", "我"]}
        value={tab}
        set={setTab}
        icons={[<Home />, <Users />, <User />]}
      />
    </div>
  );
}
/** 抖音評論區：白色抽屜直接覆蓋在仍在播放的信息流視頻下方（視頻不中斷） */
function DouyinComments({
  item,
  onClose,
}: {
  item: Item;
  onClose: () => void;
}) {
  const cCount = Number(meta(item, "commentsCount")) || item.comments.length;
  const hotWord =
    (item.body.match(/#([\u4e00-\u9fa5\w]+)/)?.[1] as string | undefined) ??
    item.sender;
  const fallbackTimes = ["剛剛", "2分鐘前", "15分鐘前", "1小時前", "昨天", "2天前"];
  return (
    <div className="dy-comments">
      {/* 評論以上區域：點擊任意位置收起評論（視頻不受影響） */}
      <div className="dy-comments-stage" onClick={onClose}>
        <button className="dy-cm-search-btn" aria-label="搜索">
          <Search size={24} />
        </button>
      </div>
      <div className="dy-comments-sheet">
        <div className="dy-cm-search">
          <span>
            大家都在搜：<b>{hotWord}</b>
            <i>🔍</i>
          </span>
          <button aria-label="展開搜索">
            <Maximize2 size={16} />
          </button>
          <button className="dy-cm-close" aria-label="關閉評論" onClick={onClose}>
            <X size={17} />
          </button>
        </div>
        <div className="dy-cm-tabs">
          <b>評論 {cCount}</b>
          <span>AI 解析</span>
        </div>
        <div className="dy-cm-list">
          {item.comments.map((c, i) => {
            const sep = c.indexOf("：");
            const name = sep > 0 ? c.slice(0, sep) : `用戶${i + 1}`;
            const text = sep > 0 ? c.slice(sep + 1) : c;
            const m = item.commentMeta[i];
            const time = m?.time || fallbackTimes[i % fallbackTimes.length];
            const prov = m?.province || "北京";
            const author = name === item.sender;
            const replies = ((m?.likes ?? (i + 2) * 7) % 190) + 1;
            return (
              <div className="dy-cm-item" key={i}>
                <span className={`dy-cm-avatar${author ? " is-author" : ""}`} />
                <div className="dy-cm-main">
                  <span className="dy-cm-name">
                    {name}
                    {author && <em className="dy-cm-author">作者</em>}
                  </span>
                  <p>{text}</p>
                  <div className="dy-cm-meta">
                    <time>
                      {time} · {prov}
                    </time>
                    <i>回復</i>
                    <button className="dy-cm-replies">
                      —— 展開{replies}條回復 <span>⌄</span>
                    </button>
                  </div>
                </div>
                <div className="dy-cm-acts">
                  <button aria-label={`贊評論${i}`}>
                    <Heart size={17} />
                    <small>{m?.likes ?? (i + 1) * 3}</small>
                  </button>
                  <button aria-label={`踩評論${i}`}>
                    <ThumbsDown size={15} />
                  </button>
                </div>
              </div>
            );
          })}
          <div className="dy-cm-end">- THE END -</div>
        </div>
        <div className="dy-cm-input">
          <span>有什麼想法，展開說說</span>
          <ImageIcon size={18} />
          <AtSign size={18} />
          <Smile size={18} />
        </div>
      </div>
    </div>
  );
}
export function TikTokSkin(p: Props) {
  const { tab, setTab, items } = useContent(p, "For You");
  const feedRef = useRef<HTMLDivElement | null>(null);
  useFeedPager(feedRef, true);
  const list =
    tab === "For You"
      ? items
      : tab === "Following"
        ? items.filter((i) => i.folder === "關注" || i.folder === "Following")
        : items.filter((i) => i.folder === "個人主頁");
  return (
    <div className="catalog-skin tiktok-ui">
      <Header p={p} />
      <div className="tiktok-top">
        <button
          className={tab === "Following" ? "selected" : ""}
          onClick={() => setTab("Following")}
        >
          Following
        </button>
        <button
          className={tab === "For You" ? "selected" : ""}
          onClick={() => setTab("For You")}
        >
          For You
        </button>
      </div>
      <div className="vertical-feed" ref={feedRef}>
        {list.map((i) => (
          <VerticalVideo key={i.id} p={p} item={i} />
        ))}
        <Empty items={list} />
      </div>
      <Tabs
        tabs={["For You", "Following", "Profile"]}
        value={tab}
        set={setTab}
        icons={[<Home />, <Users />, <User />]}
      />
    </div>
  );
}
export function NetflixSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "首頁");
  const [saved, setSaved] = useSkinState<string[]>(p, "saved", []);
  const list =
    tab === "我的片單"
      ? items.filter((i) => i.favorite || saved.includes(i.id))
      : items;
  const featured = list[0];
  return (
    <div className="catalog-skin netflix-ui">
      <Header p={p} />
      <div className="catalog-scroll">
        <SearchBox value={q} set={setQ} />
        {featured && tab === "首頁" && (
          <div className="netflix-feature">
            <Media item={featured} />
            <div>
              <strong>{featured.title}</strong>
              <small>
                {meta(featured, "year")} · {meta(featured, "genre")} ·{" "}
                {meta(featured, "duration")}
              </small>
              <button onClick={() => p.onItem(featured)}>
                <Play size={16} />
                播放 / 詳情
              </button>
              <button
                onClick={() =>
                  setSaved(
                    saved.includes(featured.id)
                      ? saved.filter((id) => id !== featured.id)
                      : [...saved, featured.id],
                  )
                }
              >
                {saved.includes(featured.id) ? (
                  <Check size={16} />
                ) : (
                  <Plus size={16} />
                )}
                我的片單
              </button>
            </div>
          </div>
        )}
        {groupItems(list, "影片").map((g) => (
          <section className="netflix-shelf" key={g}>
            <h3>{g}</h3>
            <div>
              {list
                .filter((i) => (i.folder || "影片") === g)
                .map((i) => (
                  <button key={i.id} onClick={() => p.onItem(i)}>
                    <Media item={i} />
                    <strong>{i.title}</strong>
                  </button>
                ))}
            </div>
          </section>
        ))}
        <Empty items={list} />
      </div>
      <Tabs
        tabs={["首頁", "我的片單"]}
        value={tab}
        set={setTab}
        icons={[<Home />, <Bookmark />]}
      />
    </div>
  );
}

