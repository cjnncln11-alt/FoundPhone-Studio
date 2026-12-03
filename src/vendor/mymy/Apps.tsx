/* React/data adapters for dudwo5/Mymy UI templates: kt/ktn/KHD/bub,
 * igHome/igProfile/igDM/igSheet, xHome. See NOTICE.txt for permission.
 * Author content, DOM globals, timers and media dependencies are excluded. */
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Search,
  Plus,
  Settings,
  Users,
  MessageCircle,
  MoreHorizontal,
  Heart,
  Home,
  Grid,
  Send,
  Bookmark,
  Repeat2,
  BarChart2,
  Share,
  User,
  Bell,
  X,
  Smile,
  Menu,
  Compass,
  ChevronDown,
  AtSign,
  UserRoundPlus,
  Clapperboard,
  Link2,
  Check,
  BadgeCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { SkinProps } from "../../AppSkins";
import {
  Avatar,
  Media,
  setMediaActive,
  requestPlay,
  releaseMedia,
} from "../../skins/shared";
import { useSkinState } from "../../skinState";
import { makeItem, type Item } from "../../schema";
import { IG_POSTS } from "./igPosts";
import "./ui.css";
import "./adapter.css";
function grouped(items: Item[]) {
  return [...new Set(items.map((i) => i.title))].map((title) => ({
    title,
    items: items.filter((i) => i.title === title),
  }));
}
export function messageRun(items: Item[], index: number) {
  const m = items[index],
    previous = items[index - 1],
    next = items[index + 1];
  return {
    first:
      !previous ||
      previous.outgoing !== m.outgoing ||
      previous.sender !== m.sender,
    last: !next || next.outgoing !== m.outgoing || next.sender !== m.sender,
  };
}
const read = (p: SkinProps, i: Item) =>
  p.creator || i.password ? p.onItem(i) : p.onRead(i.id);
function Blank() {
  return <p className="mymy-empty">暫無內容</p>;
}
function Back({ onClick }: { onClick: () => void }) {
  return (
    <button aria-label="返回" onClick={onClick}>
      <ArrowLeft size={22} />
    </button>
  );
}
export function MymyKakao(p: SkinProps) {
  const [tab, setTab] = useSkinState<string>(p, "mymyTab", "聊天"),
    [sent, setSent] = useSkinState<string[]>(p, "mymyKktSent", []),
    [draft, setDraft] = useState(""),
    [query, setQuery] = useState(""),
    [menu, setMenu] = useState(false);
  const list = grouped(p.items),
    messages = [
      ...p.items.filter((i) => i.title === p.thread),
      ...sent.flatMap((raw, index) => {
        try {
          const entry: unknown = JSON.parse(raw);
          if (
            !Array.isArray(entry) ||
            entry.length !== 3 ||
            !entry.every((v) => typeof v === "string") ||
            entry[0] !== p.thread
          )
            return [];
          return [
            makeItem({
              id: "local-kkt-" + index,
              title: entry[0],
              body: entry[1],
              time: entry[2],
              sender: p.owner || "機主",
              outgoing: true,
              meta: { local: "true" },
            }),
          ];
        } catch {
          return [];
        }
      }),
    ],
    scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = scroll.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [p.thread, messages.length]);
  return (
    <div className="mymy-ui mymy-kakao" data-mymy="kakao">
      {p.thread ? (
        <>
          <header className="kzth">
            <Back onClick={() => p.onThread("")} />
            <span className="kzname">{p.thread}</span>
            <span className="kzpill">
              <button aria-label="聊天菜單" onClick={() => setMenu(!menu)}>
                <Menu size={21} />
              </button>
            </span>
          </header>
          <div className="msgs kk" ref={scroll}>
            {messages.map((m, i) => {
              const run = messageRun(messages, i);
              return (
                <div
                  key={m.id}
                  className={
                    "kzm " +
                    (m.outgoing ? "kzmy" : "kzot") +
                    (run.first ? " first" : "")
                  }
                >
                  {!m.outgoing && run.first && (
                    <>
                      <div className="kzmav">
                        <Avatar name={m.sender} src={m.avatar} />
                      </div>
                      <div className="kzmn">{m.sender}</div>
                    </>
                  )}
                  {m.outgoing && run.last && (
                    <span className="kzt">
                      {m.meta.unread || ""}
                      <br />
                      {m.time.slice(-5)}
                    </span>
                  )}
                  <button
                    className={"kzbub" + (m.media ? " kzimg" : "")}
                    onClick={() => m.meta.local !== "true" && read(p, m)}
                  >
                    {m.media ? <Media item={m} /> : m.body}
                  </button>
                  {!m.outgoing && run.last && (
                    <span className="kzt">{m.time.slice(-5)}</span>
                  )}
                </div>
              );
            })}
            {!messages.length && <Blank />}
          </div>
          <form
            className="kzinp"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim()) {
                setSent([
                  ...sent,
                  JSON.stringify([
                    p.thread,
                    draft.trim(),
                    p.virtualTime || "09:41",
                  ]),
                ]);
                setDraft("");
              }
            }}
          >
            <button
              type="button"
              aria-label="添加聊天內容"
              onClick={() => (p.creator ? p.onAdd() : setMenu(!menu))}
            >
              <Plus size={21} />
            </button>
            <input
              aria-label="KKT消息"
              placeholder="輸入消息"
              value={draft}
              maxLength={2000}
              onChange={(e) => setDraft(e.target.value)}
            />
            <Smile size={22} />
            <button
              className={draft.trim() ? "go" : ""}
              aria-label="發送KKT消息"
              disabled={!draft.trim()}
            >
              ↑
            </button>
          </form>
          {menu && (
            <div className="mymy-local-menu">
              <strong>{p.thread}</strong>
              <p>
                群成員：{[...new Set(messages.map((m) => m.sender))].join("、")}
              </p>
              <button onClick={() => setMenu(false)}>完成</button>
            </div>
          )}
        </>
      ) : (
        <div className="kzkk">
          <div className="kzhd">
            <header className="kzkh">
              <b className="kzti">
                {tab === "好友" ? p.owner || "好友" : "聊天"}
              </b>
              <span className="kzic">
                <button
                  aria-label="搜索聊天"
                  onClick={() => setQuery(query ? "" : " ")}
                >
                  <Search size={21} />
                </button>
                {p.creator && (
                  <button aria-label="新增內容" onClick={p.onAdd}>
                    <Plus />
                  </button>
                )}
                <button aria-label="KKT設置" onClick={() => setMenu(!menu)}>
                  <Settings size={21} />
                </button>
              </span>
            </header>
            <div className="kzkc2">
              {["好友", "聊天"].map((t) => (
                <button
                  key={t}
                  className={
                    "kzkpl " +
                    (t === tab || (t === "為你推薦" && tab === "推薦")
                      ? "on"
                      : "")
                  }
                  onClick={() => setTab(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            {query !== "" && (
              <input
                className="mymy-search"
                aria-label="搜索KKT"
                value={query.trimStart()}
                onChange={(e) => setQuery(e.target.value || " ")}
                placeholder="搜索"
              />
            )}
          </div>
          <div className="kzkb">
            <div className="kzksec">
              {tab === "好友" ? "好友" : "全部聊天"} {list.length}
            </div>
            {list
              .filter((g) => g.title.includes(query.trim()))
              .map((g) => {
                const last = g.items.at(-1)!;
                return (
                  <button
                    className="kzkr kzkcr"
                    key={g.title}
                    onClick={() => p.onThread(g.title)}
                  >
                    <Avatar name={last.sender || g.title} src={last.avatar} />
                    <span className="kzkn">
                      <b>{g.title}</b>
                      <small>{tab === "好友" ? last.sender : last.body}</small>
                    </span>
                    <span className="kzkmt">
                      {last.time.slice(-5)}
                      {last.meta.unread && (
                        <i className="kzkbd">{last.meta.unread}</i>
                      )}
                    </span>
                  </button>
                );
              })}
            {!list.length && <Blank />}
          </div>
          <nav className="kzknv">
            {[Users, MessageCircle, Compass, Grid, MoreHorizontal].map(
              (Icon, i) => (
                <button
                  key={i}
                  aria-label={["好友", "聊天", "發現", "更多功能", "設置"][i]}
                  className={(tab === "好友" ? 0 : 1) === i ? "on" : ""}
                  onClick={() =>
                    i < 2 ? setTab(["好友", "聊天"][i]) : setMenu(true)
                  }
                >
                  <Icon />
                </button>
              ),
            )}
          </nav>
          {menu && (
            <div className="mymy-local-menu">
              <strong>KakaoTalk</strong>
              <p>作品內聊天</p>
              <button onClick={() => setMenu(false)}>完成</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
/** 陳立農 Instagram 個人主頁資料（n30201，2018年4月及之前的帖子） */
const IG_PROFILE = {
  id: "n30201",
  name: "陳立農",
  avatar: "./images/instagram/avatar-cln.png",
  posts: "1,070",
  followers: "111.3万",
  following: "27",
  category: "歌手/乐队",
  bio: "-傳奇星娛樂 A LEGEND STAR-",
  bioAction: "查看翻譯",
  link: "chenlinongwmt.lnk.to/GoingMyWay1和另1條",
};

export function MymyInstagram(p: SkinProps) {
  const [tab, setTab] = useSkinState<string>(p, "mymyTab", "主頁"),
    [liked, setLiked] = useSkinState<string[]>(p, "mymyLiked", []),
    [saved, setSaved] = useSkinState<string[]>(p, "mymySaved", []),
    [replies, setReplies] = useSkinState<string[]>(p, "mymyReplies", []),
    [seen, setSeen] = useSkinState<string[]>(p, "mymySeen", []);
  const [sheet, setSheet] = useState<Item | null>(null),
    [selected, setSelected] = useState<Item | null>(null),
    [story, setStory] = useState(0),
    [draft, setDraft] = useState(""),
    [pop, setPop] = useState(""),
    [igProfileTab, setIgProfileTab] = useState(0),
    [igOpen, setIgOpen] = useState<number | null>(null),
    [igSlides, setIgSlides] = useState<Record<number, number>>({}),
    [igExpandeds, setIgExpandeds] = useState<Record<number, boolean>>({}),
    [igLiked, setIgLiked] = useState<string[]>([]),
    [igSaved, setIgSaved] = useState<string[]>([]),
    [igLikedPop, setIgLikedPop] = useState<number | null>(null),
    [igReelOpen, setIgReelOpen] = useState<number | null>(null),
    // 每個 feed 影片的靜音狀態；默認靜音（與真實 Ins 一致），只有用戶點喇叭才出聲
    [igMuted, setIgMuted] = useState<Record<number, boolean>>({});
  // undefined 視為靜音；只有明確設為 false 才代表用戶主動開了聲音
  const igIsMuted = (n: number) => igMuted[n] !== false;
  const igFeedRef = useRef<HTMLDivElement | null>(null);
  const igSwipeX = useRef<number | null>(null);
  const igReelTouchY = useRef<number | null>(null);
  const igReelFrom = useRef<number | null>(null);
  const igReelVideo = useRef<HTMLVideoElement | null>(null);
  // 點九宮格進入詳情頁時，捲動定位到點開的那一則帖子（連續資訊流）
  useEffect(() => {
    if (igOpen === null) return;
    const t = setTimeout(() => {
      const feed = igFeedRef.current;
      const node = feed?.querySelector(`[data-ig-post="${igOpen}"]`);
      node?.scrollIntoView({ block: "start" });
    }, 80);
    return () => clearTimeout(t);
  }, [igOpen]);
  // 從 Reels 返回時，回到點進前的那一則帖子位置
  useEffect(() => {
    if (igReelOpen !== null) return;
    const from = igReelFrom.current;
    if (from === null) return;
    const t = setTimeout(() => {
      const feed = igFeedRef.current;
      const node = feed?.querySelector(`[data-ig-post="${from}"]`);
      node?.scrollIntoView({ block: "start" });
    }, 90);
    return () => clearTimeout(t);
  }, [igReelOpen]);
  // 詳情頁影片捲出可視區時自動暫停並釋放聲道：用戶手動開聲某條影片後滑走，
  // 該影片不應繼續在背景出聲（與抖音、Reels 一致的互斥行為）。
  // 只管理「已開聲」的影片——默認靜音的影片本就不佔聲道，交給瀏覽器 autoPlay 即可。
  useEffect(() => {
    if (igOpen === null) return;
    const feed = igFeedRef.current;
    if (!feed || typeof IntersectionObserver === "undefined") return;
    const videos = Array.from(feed.querySelectorAll("video"));
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          const v = en.target as HTMLVideoElement;
          // 只處理用戶主動開過聲的影片；靜音影片保持瀏覽器原生 autoPlay，完全不碰
          if (v.muted) return;
          const visible = en.isIntersecting && en.intersectionRatio >= 0.6;
          if (visible) {
            // 回到視口：恢復互斥起播（喇叭按鈕會同步 v.muted）
            setMediaActive(v, true);
            if (v.paused) void requestPlay(v);
          } else {
            // 滑出視口：暫停並撤銷資格，杜絕背景殘留聲音
            releaseMedia(v);
          }
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    videos.forEach((v) => io.observe(v));
    return () => {
      io.disconnect();
      videos.forEach((v) => releaseMedia(v));
    };
  }, [igOpen, igReelOpen]);
  // 進入 Reels 取消靜音並播放（進入與滑動都是使用者手勢，容許有聲播放）；
  // 走互斥入口，搶佔時停掉抖音等其它 App 的媒體，避免多條影片同時出聲。
  useEffect(() => {
    if (igReelOpen === null) return;
    const v = igReelVideo.current;
    if (!v) return;
    v.muted = false;
    setMediaActive(v, true);
    const t = setTimeout(() => { void requestPlay(v); }, 30);
    return () => {
      clearTimeout(t);
      setMediaActive(v, false);
    };
  }, [igReelOpen]);
  // 離開 Ins 時停掉所有影片並註銷，避免聲音殘留或與其它 App 串音
  useEffect(
    () => () => {
      const feedVideos = igFeedRef.current?.querySelectorAll("video") ?? [];
      feedVideos.forEach((v) => setMediaActive(v as HTMLVideoElement, false));
      if (igReelVideo.current) setMediaActive(igReelVideo.current, false);
    },
    [],
  );
  const posts = p.items.filter(
      (i) => i.folder !== "私信" && i.meta.story !== "true",
    ),
    stories = p.items.filter((i) => i.meta.story === "true"),
    dms = p.items.filter((i) => i.folder === "私信"),
    active = stories[story - 1];
  const toggle = (id: string, values: string[], set: (v: string[]) => void) =>
    set(values.includes(id) ? values.filter((v) => v !== id) : [...values, id]);
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(
      () => setStory((n) => (n < stories.length ? n + 1 : 0)),
      5000,
    );
    return () => clearTimeout(t);
  }, [active, stories.length]);
  const openStory = (i: number) => {
    const m = stories[i];
    setSeen([...new Set([...seen, m.id])]);
    read(p, m);
    setStory(i + 1);
  };
  const openPost = (i: Item) => {
    if (p.creator || i.password) p.onItem(i);
    else {
      read(p, i);
      setSelected(i);
    }
  };
  const post = (i: Item) => (
    <article className="igp" key={i.id}>
      <header className="igph">
        <Avatar name={i.sender} src={i.avatar} />
        <div className="igpn">
          <button onClick={() => setTab("個人主頁")}>
            <b>{i.sender}</b>
          </button>
          <small>{i.meta.location || i.time}</small>
        </div>
        <button aria-label="帖子詳情" onClick={() => openPost(i)}>
          <MoreHorizontal />
        </button>
      </header>
      <div
        className="carw"
        onDoubleClick={() => {
          if (!liked.includes(i.id)) setLiked([...liked, i.id]);
          setPop(i.id);
        }}
      >
        <Media item={i} />
        {pop === i.id && (
          <Heart
            className="mymy-heart-pop"
            fill="white"
            onAnimationEnd={() => setPop("")}
          />
        )}
      </div>
      <div className="iga">
        <button
          aria-label={"點讚" + i.title}
          aria-pressed={liked.includes(i.id)}
          onClick={() => toggle(i.id, liked, setLiked)}
        >
          <Heart
            fill={liked.includes(i.id) ? "#ff3040" : "none"}
            color={liked.includes(i.id) ? "#ff3040" : "currentColor"}
          />
        </button>
        <button
          aria-label={"評論" + i.title}
          onClick={() => {
            read(p, i);
            setSheet(i);
          }}
        >
          <MessageCircle />
        </button>
        <button aria-label="分享帖子" onClick={() => setTab("私信")}>
          <Send />
        </button>
        <button
          className="mymy-save"
          aria-label={"收藏" + i.title}
          aria-pressed={saved.includes(i.id)}
          onClick={() => toggle(i.id, saved, setSaved)}
        >
          <Bookmark fill={saved.includes(i.id) ? "currentColor" : "none"} />
        </button>
      </div>
      <p className="lk2">{i.likes + (liked.includes(i.id) ? 1 : 0)} 次贊</p>
      <button
        className="igc"
        onClick={() => {
          openPost(i);
        }}
      >
        <b>{i.sender}</b> {i.body}
      </button>
      <button className="cmall" onClick={() => setSheet(i)}>
        查看評論{" "}
        {i.comments.length +
          replies.filter((r) => r.startsWith(i.id + "\t")).length}
      </button>
      <p className="igt">{i.time}</p>
    </article>
  );

  // 全屏 Reels 播放畫面（點影片帖進入）：黑底、影片滿屏、右側豎排操作欄、底部文案與評論框
  if (!selected && tab === "個人主頁" && igReelOpen !== null && IG_POSTS[igReelOpen]) {
    const videoIds = IG_POSTS.map((x, i) => (!x.carousel && x.video ? i : -1)).filter((i) => i >= 0);
    const pos = videoIds.indexOf(igReelOpen);
    const g = IG_POSTS[igReelOpen];
    const isLiked = igLiked.includes(String(igReelOpen));
    const isSaved = igSaved.includes(String(igReelOpen));
    const switchReel = (dir: number) => {
      const next = pos + dir;
      if (next < 0 || next >= videoIds.length) return;
      const v = videoIds[next];
      if (v !== undefined) setIgReelOpen(v);
    };
    return (
      <div className="mymy-ui mymy-instagram" data-mymy="instagram">
        <div className="igreel">
          <div
            className="igreel-stage"
            onTouchStart={(e) => { igReelTouchY.current = e.touches[0].clientY; }}
            onTouchEnd={(e) => {
              if (igReelTouchY.current === null) return;
              const dy = e.changedTouches[0].clientY - igReelTouchY.current;
              igReelTouchY.current = null;
              if (Math.abs(dy) < 50) return;
              switchReel(dy < 0 ? 1 : -1);
            }}
          >
            <video
              key={g.video}
              ref={igReelVideo}
              src={g.video}
              poster={g.img}
              autoPlay
              loop
              playsInline
              className="igreel-video"
            />
            {/* 頂部列 */}
            <div className="igreel-top">
              <button aria-label="返回" onClick={() => setIgReelOpen(null)}><ArrowLeft size={26} color="#fff" /></button>
              <b>Reels</b>
              <button aria-label="創建" onClick={() => setPop("創建")}><Plus size={26} color="#fff" /></button>
            </div>
            {/* 右側豎排操作欄 */}
            <div className="igreel-rail">
              <button aria-label="點讚" className={isLiked ? "liked" : ""} onClick={() => toggle(String(igReelOpen), igLiked, setIgLiked)}>
                <Heart size={30} fill={isLiked ? "#ff3040" : "none"} color="#fff" strokeWidth={1.6} />
                <span>{g.likes}</span>
              </button>
              <button aria-label="評論" onClick={() => setPop("查看全部 " + g.comments + " 則評論")}>
                <MessageCircle size={30} color="#fff" strokeWidth={1.6} />
                <span>{g.comments}</span>
              </button>
              <button aria-label="轉發" onClick={() => setPop("轉發")}>
                <Repeat2 size={30} color="#fff" strokeWidth={1.6} />
                <span>{g.reposts ?? "—"}</span>
              </button>
              <button aria-label="分享" onClick={() => setPop("分享")}>
                <Send size={30} color="#fff" strokeWidth={1.6} />
                <span>{g.shares ?? "—"}</span>
              </button>
              <button aria-label="收藏" onClick={() => { toggle(String(igReelOpen), igSaved, setIgSaved); setPop(isSaved ? "已取消收藏" : "已收藏"); }}>
                <Bookmark size={30} color="#fff" strokeWidth={1.6} fill={isSaved ? "#fff" : "none"} />
                <span>{isSaved ? "已收藏" : "收藏"}</span>
              </button>
              <div className="igreel-avatar"><img src={IG_PROFILE.avatar} alt="" /></div>
            </div>
            {/* 底部文案 */}
            <div className="igreel-bottom">
              <div className="igreel-owner">
                <img src={IG_PROFILE.avatar} alt="" />
                <b>{IG_PROFILE.id}</b>
                <BadgeCheck size={14} fill="#3897f0" color="#fff" />
              </div>
              <p className="igreel-caption">{g.caption}</p>
              <div className="igreel-comment" onClick={() => setPop("添加評論")}>添加評論…</div>
            </div>
          </div>
          {pop && <div className="igp302-toast" onAnimationEnd={() => setPop("")}>{pop}</div>}
        </div>
      </div>
    );
  }

  // n30201 真實貼文「連續資訊流」詳情頁：點九宮格後定位到該帖，所有帖子一則挨一則自然捲動
  if (!selected && tab === "個人主頁" && igOpen !== null && IG_POSTS[igOpen]) {
    return (
      <div className="mymy-ui mymy-instagram" data-mymy="instagram">
        <div className="igd">
          <header className="igd-top">
            <button aria-label="返回" onClick={() => setIgOpen(null)}><ArrowLeft /></button>
            <div className="igd-user">
              <img src={IG_PROFILE.avatar} alt="" />
              <b>{IG_PROFILE.id}</b>
            </div>
            <button aria-label="更多" onClick={() => setPop("更多選項")}><MoreHorizontal /></button>
          </header>

          <div className="igd-feed" ref={igFeedRef}>
            {IG_POSTS.map((g, n) => {
              const media = g.carousel || [g.img];
              const isVideo = !g.carousel && !!g.video;
              const slide = igSlides[n] ?? 0;
              const expanded = igExpandeds[n] ?? false;
              const isLiked = igLiked.includes(String(n));
              const isSaved = igSaved.includes(String(n));
              const longText = g.caption.length > 60 || g.caption.split("\n").length > 3;
              return (
                <article className="igd-feed-post" data-ig-post={n} key={g.img}>
                  <header className="igd-post-head">
                    <div className="igd-post-user">
                      <img src={IG_PROFILE.avatar} alt="" />
                      <b>{IG_PROFILE.id}</b>
                      <BadgeCheck className="igd-verified" size={15} fill="#3897f0" color="#fff" />
                    </div>
                    <button aria-label="更多" onClick={() => setPop("更多選項")}><Menu size={22} /></button>
                  </header>

                  <div
                    className={`igd-media${isVideo ? " is-video" : ""}`}
                    onClick={() => { if (isVideo) { igReelFrom.current = n; setIgReelOpen(n); } }}
                    onDoubleClick={() => {
                      if (isVideo) return;
                      if (!isLiked) setIgLiked([...igLiked, String(n)]);
                      setIgLikedPop(n);
                    }}
                    onTouchStart={(e) => { if (!isVideo && media.length > 1) igSwipeX.current = e.touches[0].clientX; }}
                    onTouchEnd={(e) => {
                      if (isVideo || media.length <= 1 || igSwipeX.current === null) return;
                      const dx = e.changedTouches[0].clientX - igSwipeX.current;
                      igSwipeX.current = null;
                      if (Math.abs(dx) < 40) return;
                      const next = dx < 0 ? slide + 1 : slide - 1;
                      if (next >= 0 && next < media.length) setIgSlides({ ...igSlides, [n]: next });
                    }}
                  >
                    {isVideo ? (
                      <video
                        key={g.video}
                        src={g.video}
                        poster={g.img}
                        autoPlay
                        muted={igIsMuted(n)}
                        loop
                        playsInline
                        preload="auto"
                        onCanPlay={(e) => {
                          const v = e.currentTarget;
                          setMediaActive(v, true);
                          // 默認靜音自動播放（不與其它 App 搶聲道）；
                          // 只有用戶點喇叭主動開聲才走互斥搶佔，停掉抖音等其它媒體。
                          if (!igIsMuted(n)) {
                            v.muted = false;
                            void requestPlay(v);
                          }
                        }}
                      />
                    ) : (
                      <img src={media[slide]} alt={g.date} />
                    )}
                    {media.length > 1 && !isVideo && (
                      <div className="igd-dots">
                        {media.map((_, i) => <span key={i} className={i === slide ? "on" : ""} />)}
                      </div>
                    )}
                    {isVideo && (
                      <button
                        className="igd-sound-btn"
                        aria-label={igIsMuted(n) ? "開啟聲音" : "靜音"}
                        onClick={(e) => {
                          e.stopPropagation();
                          const media = e.currentTarget.closest(".igd-media");
                          const v = media?.querySelector("video") as HTMLVideoElement | null;
                          const nextMuted = !igIsMuted(n);
                          if (v) {
                            v.muted = nextMuted;
                            if (nextMuted) setMediaActive(v, false);
                            else { setMediaActive(v, true); void requestPlay(v); }
                          }
                          setIgMuted({ ...igMuted, [n]: nextMuted });
                        }}
                      >
                        {igIsMuted(n) ? <VolumeX size={16} /> : <Volume2 size={16} />}
                      </button>
                    )}
                    {igLikedPop === n && <Heart className="mymy-heart-pop" fill="white" onAnimationEnd={() => setIgLikedPop(null)} />}
                  </div>

                  <div className="igd-actions">
                    <button aria-label="點讚" onClick={() => toggle(String(n), igLiked, setIgLiked)}>
                      <Heart size={26} strokeWidth={1.8} fill={isLiked ? "#ff3040" : "none"} color={isLiked ? "#ff3040" : "currentColor"} />
                      <span>{g.likes}</span>
                    </button>
                    <button aria-label="評論" onClick={() => setPop("查看全部 " + g.comments + " 則評論")}>
                      <MessageCircle size={26} strokeWidth={1.8} />
                      <span>{g.comments}</span>
                    </button>
                    <button aria-label="轉發" onClick={() => setPop("轉發")}>
                      <Repeat2 size={26} strokeWidth={1.8} />
                      <span>{g.reposts ?? "—"}</span>
                    </button>
                    <button aria-label="分享" onClick={() => setPop("分享")}>
                      <Send size={26} strokeWidth={1.8} />
                      <span>{g.shares ?? "—"}</span>
                    </button>
                    <button
                      aria-label="收藏"
                      aria-pressed={isSaved}
                      className={isSaved ? "igd-saved" : ""}
                      onClick={() => {
                        toggle(String(n), igSaved, setIgSaved);
                        setPop(isSaved ? "已取消收藏" : "已收藏");
                      }}
                    >
                      <Bookmark size={26} strokeWidth={1.8} fill={isSaved ? "currentColor" : "none"} />
                    </button>
                  </div>

                  <div className="igd-body">
                    <p className="igd-caption">
                      <b>{IG_PROFILE.id}</b>{" "}
                      {longText && !expanded
                        ? g.caption.split("\n").slice(0, 2).join("\n") + "…"
                        : g.caption}
                    </p>
                    {longText && (
                      <button className="igd-more" onClick={() => setIgExpandeds({ ...igExpandeds, [n]: !expanded })}>
                        {expanded ? "收起" : "更多"}
                      </button>
                    )}
                    <p className="igd-date">{g.date}</p>
                  </div>
                </article>
              );
            })}
          </div>

          <nav className="igp302-nav">
            <button aria-label="主頁" onClick={() => { setIgOpen(null); setTab("主頁"); setIgProfileTab(0); }}><Home size={27} strokeWidth={2} /></button>
            <button aria-label="Reels" onClick={() => setPop("Reels")}><Clapperboard size={27} /></button>
            <button aria-label="創建" onClick={() => setPop("創建")}><Plus size={29} strokeWidth={2} /></button>
            <button aria-label="搜索" onClick={() => { setIgOpen(null); setTab("搜索"); }}><Search size={27} strokeWidth={2} /></button>
            <button aria-label="個人主頁" className="on" onClick={() => setIgOpen(null)}><img src={IG_PROFILE.avatar} alt="" /></button>
          </nav>
          {pop && <div className="igp302-toast" onAnimationEnd={() => setPop("")}>{pop}</div>}
        </div>
      </div>
    );
  }

  // 陳立農個人主頁（n30201）：照 p3 排版 + p2 資料，n30201 真實帖子九宮格
  if (!selected && tab === "個人主頁") {
    const pfTabs = [
      { icon: <Grid size={24} strokeWidth={2.6} />, label: "帖子" },
      { icon: <Clapperboard size={24} />, label: "Reels" },
      { icon: <Repeat2 size={25} />, label: "轉發" },
      { icon: <UserRoundPlus size={24} />, label: "標記" },
    ];
    return (
      <div className="mymy-ui mymy-instagram" data-mymy="instagram">
        <div className="ig ig-profile-30201">
          <div className="igp302-body">
            <header className="igp302-top">
              <button className="igp302-plus" aria-label="新建帖子" onClick={() => setPop("新增")}>
                <Plus size={30} strokeWidth={1.8} />
              </button>
              <button className="igp302-id" aria-label="切換帳號">
                {IG_PROFILE.id}
                <ChevronDown size={17} strokeWidth={2.4} />
              </button>
              <div className="igp302-top-right">
                <button aria-label="Threads"><AtSign size={26} strokeWidth={2} /></button>
                <button aria-label="選單"><Menu size={28} strokeWidth={2} /></button>
              </div>
            </header>

            <div className="igp302-info">
              <div className="igp302-avatar-row">
                <div className="igp302-avatar-wrap">
                  <button className="igp302-note" aria-label="便簽" onClick={() => setPop("便簽")}>便簽…</button>
                  <img className="igp302-avatar" src={IG_PROFILE.avatar} alt={IG_PROFILE.name} />
                  <button className="igp302-avatar-add" aria-label="新增精選" onClick={() => setPop("新增精選")}>
                    <Plus size={18} strokeWidth={2.6} />
                  </button>
                </div>
                <div className="igp302-stats">
                  <div className="igp302-stat"><b>{IG_PROFILE.posts}</b><span>帖子</span></div>
                  <div className="igp302-stat"><b>{IG_PROFILE.followers}</b><span>粉絲</span></div>
                  <div className="igp302-stat"><b>{IG_PROFILE.following}</b><span>關注</span></div>
                </div>
              </div>

              <div className="igp302-bio">
                <p className="igp302-name">{IG_PROFILE.name}</p>
                <p className="igp302-category">{IG_PROFILE.category}</p>
                <p className="igp302-bio-text">{IG_PROFILE.bio}</p>
                <p className="igp302-bio-action">{IG_PROFILE.bioAction}</p>
                <p className="igp302-link"><Link2 size={15} />{IG_PROFILE.link}</p>
              </div>

              <div className="igp302-actions">
                <button className="igp302-banner" onClick={() => setPop("添加橫幅")}>
                  <Plus size={17} /> 添加橫幅
                </button>
                <div className="igp302-btns">
                  <button className="igp302-btn-main" onClick={() => setPop("編輯主頁")}>編輯主頁</button>
                  <button className="igp302-btn-main" onClick={() => setPop("分享主頁")}>分享主頁</button>
                  <button className="igp302-btn-icon" aria-label="尋找 Friends" onClick={() => setPop("尋找朋友")}>
                    <UserRoundPlus size={22} />
                  </button>
                </div>
              </div>
            </div>

            <div className="igp302-tabs">
              {pfTabs.map((t, n) => (
                <button
                  key={t.label}
                  aria-label={t.label}
                  className={igProfileTab === n ? "on" : ""}
                  onClick={() => setIgProfileTab(n)}
                >
                  {t.icon}
                </button>
              ))}
            </div>

            <div className="igp302-grid">
              {igProfileTab === 0 ? (
                <>
                  {IG_POSTS.map((g, n) => {
                    const multi = !!g.carousel || !!g.video;
                    return (
                      <button
                        key={g.img}
                        aria-label={g.date}
                        className={multi ? "multi" : ""}
                        onClick={() => setIgOpen(n)}
                      >
                        <img src={g.img} alt={g.date} />
                      </button>
                    );
                  })}
                  <div className="igp302-grid-end">
                    <div className="igp302-end-icon"><Check size={22} strokeWidth={3} /></div>
                    <span>你已看完全部帖子</span>
                  </div>
                </>
              ) : (
                <p className="igp302-empty">暫無{pfTabs[igProfileTab].label}</p>
              )}
            </div>
          </div>

          <nav className="igp302-nav">
            <button aria-label="主頁" onClick={() => { setTab("主頁"); setIgProfileTab(0); }}><Home size={27} strokeWidth={2} /></button>
            <button aria-label="Reels" onClick={() => setPop("Reels")}><Clapperboard size={27} /></button>
            <button aria-label="創建" onClick={() => setPop("創建")}><Plus size={29} strokeWidth={2} /></button>
            <button aria-label="搜索" onClick={() => setTab("搜索")}><Search size={27} strokeWidth={2} /></button>
            <button aria-label="個人主頁" className="on"><img src={IG_PROFILE.avatar} alt="" /></button>
          </nav>
        </div>
        {pop && (
          <div className="igp302-toast" onAnimationEnd={() => setPop("")}>{pop}</div>
        )}
      </div>
    );
  }

  return (
    <div className="mymy-ui mymy-instagram" data-mymy="instagram">
      <div className="ig">
        <header className="igh">
          <button
            aria-label={selected ? "返回Instagram動態" : "關閉當前App"}
            onClick={() => (selected ? setSelected(null) : p.onBack())}
          >
            <ArrowLeft />
          </button>
          <span className="igl2">
            {selected ? "帖子" : tab === "主頁" ? "Instagram" : tab}
          </span>
          <button aria-label="打開私信" onClick={() => setTab("私信")}>
            <Send />
          </button>
        </header>
        <div className="igb">
          {selected && post(selected)}
          {!selected && tab === "主頁" && (
            <>
              <div className="sts">
                {stories.map((s, n) => (
                  <button
                    className="st"
                    key={s.id}
                    onClick={() => openStory(n)}
                  >
                    <span
                      className={"sr on " + (seen.includes(s.id) ? "seen" : "")}
                    >
                      <Avatar name={s.sender} src={s.avatar} />
                    </span>
                    <small>{s.sender}</small>
                  </button>
                ))}
              </div>
              {posts.map(post)}
              {!posts.length && <Blank />}
            </>
          )}
          {!selected && tab === "個人主頁" && (
            <>
              <div className="pf">
                <Avatar name={p.owner || "機主"} />
                <div className="ps">
                  <div>
                    <b>{posts.length}</b>
                    <small>帖子</small>
                  </div>
                  <div>
                    <b>—</b>
                    <small>粉絲</small>
                  </div>
                  <div>
                    <b>—</b>
                    <small>關注</small>
                  </div>
                </div>
              </div>
              <p className="pn">{p.owner}</p>
              <div className="ptab">
                <div className="on">
                  <Grid />
                </div>
              </div>
              <div className="pg2">
                {posts.map((i) => (
                  <button key={i.id} onClick={() => openPost(i)}>
                    <Media item={i} />
                  </button>
                ))}
              </div>
            </>
          )}
          {!selected && tab === "私信" && (
            <>
              {dms.map((i) => (
                <button className="kzkr" key={i.id} onClick={() => openPost(i)}>
                  <Avatar name={i.sender} src={i.avatar} />
                  <span className="kzkn">
                    <b>{i.title}</b>
                    <small>{i.body}</small>
                  </span>
                </button>
              ))}
              {!dms.length && <Blank />}
            </>
          )}
          {!selected && tab === "搜索" && (
            <>
              <input
                className="mymy-search"
                aria-label="搜索Instagram"
                placeholder="搜索"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              {posts
                .filter((i) => (i.title + i.body + i.sender).includes(draft))
                .map(post)}
            </>
          )}
        </div>
        <nav className="mymy-ig-nav">
          {[Home, Search, Send, User].map((Icon, n) => (
            <button
              key={n}
              aria-label={["主頁", "搜索", "私信", "個人主頁"][n]}
              aria-pressed={
                !selected && tab === ["主頁", "搜索", "私信", "個人主頁"][n]
              }
              onClick={() => {
                setSelected(null);
                setTab(["主頁", "搜索", "私信", "個人主頁"][n]);
              }}
            >
              <Icon />
            </button>
          ))}
        </nav>
      </div>
      {sheet && (
        <div className="kzcs">
          <button
            className="kzbk"
            aria-label="關閉評論"
            onClick={() => setSheet(null)}
          />
          <section className="kzsh" role="dialog" aria-label="Instagram評論">
            <div className="mymy-sheet-handle" />
            <header>
              <b>評論</b>
              <button aria-label="關閉評論面板" onClick={() => setSheet(null)}>
                <X />
              </button>
            </header>
            <div className="mymy-comments">
              {[
                ...sheet.comments,
                ...replies
                  .filter((r) => r.startsWith(sheet.id + "\t"))
                  .map((r) => r.split("\t").slice(1).join("\t")),
              ].map((c, n) => (
                <p key={n}>
                  <Avatar name={c.split(":")[0]} />
                  {c}
                </p>
              ))}
            </div>
            <form
              className="cmb2"
              onSubmit={(e) => {
                e.preventDefault();
                if (draft.trim()) {
                  setReplies([...replies, sheet.id + "\t" + draft.trim()]);
                  setDraft("");
                }
              }}
            >
              <input
                aria-label="添加評論"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="添加評論"
                maxLength={500}
              />
              <button>發布</button>
            </form>
          </section>
        </div>
      )}
      {active && (
        <div
          className="mymy-story"
          onPointerDown={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const next =
              e.clientX - box.left < box.width * 0.3 ? story - 1 : story + 1;
            setStory(next > stories.length ? 0 : Math.max(0, next));
          }}
        >
          <div className="mymy-story-bars">
            {stories.map((s, n) => (
              <i key={s.id} className={n < story ? "seen" : ""} />
            ))}
          </div>
          <header>
            <Avatar name={active.sender} src={active.avatar} />
            <b>{active.sender}</b>
            <button
              aria-label="關閉快拍"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setStory(0)}
            >
              <X />
            </button>
          </header>
          <Media item={active} />
          <p>{active.body}</p>
        </div>
      )}
    </div>
  );
}
export function MymyX(p: SkinProps) {
  const [dark, setDark] = useSkinState<boolean>(p, "x-dark", true);
  const [tab, setTab] = useSkinState<string>(p, "mymyTab", "推薦"),
    [likes, setLikes] = useSkinState<string[]>(p, "mymyXLikes", []),
    [reposts, setReposts] = useSkinState<string[]>(p, "mymyXReposts", []),
    [marks, setMarks] = useSkinState<string[]>(p, "mymyXMarks", []),
    [query, setQuery] = useState("");
  const isLiked = (id: string) =>
    typeof p.ui?.["liked-" + id] === "boolean"
      ? Boolean(p.ui["liked-" + id])
      : likes.includes(id);
  const isSaved = (id: string) =>
    typeof p.ui?.["saved-" + id] === "boolean"
      ? Boolean(p.ui["saved-" + id])
      : marks.includes(id);
  const toggle = (id: string, v: string[], set: (x: string[]) => void) =>
    set(v.includes(id) ? v.filter((x) => x !== id) : [...v, id]);
  return (
    <div
      className={"mymy-ui mymy-x " + (dark ? "x-reference-dark" : "")}
      data-mymy="twitter"
    >
      <div className="kzxw">
        <header className="kzxh">
          <button aria-label="關閉當前App" onClick={p.onBack}>
            <ArrowLeft />
          </button>
          <div className="kzxlg">𝕏</div>
          <button aria-label="切換X外觀" onClick={() => setDark(!dark)}>
            <User />
          </button>
        </header>
        <div className="kzxtb">
          {["為你推薦", "正在關注", "添加 +", "時間"].map((t) => (
            <button
              className={t === tab ? "on" : ""}
              key={t}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "搜索" && (
          <input
            className="mymy-search"
            aria-label="搜索X"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索"
          />
        )}
        <div className="kzxfd">
          {p.items
            .filter((i) => (i.title + i.body).includes(query))
            .map((i) => (
              <article className="kzxt" key={i.id}>
                <Avatar name={i.sender} src={i.avatar} />
                <div className="kzxb">
                  <div className="kzxn">
                    <b>{i.sender}</b>
                    <small>
                      @{i.meta.handle || "user"} · {i.time.slice(-5)}
                    </small>
                    <em>
                      <MoreHorizontal size={18} />
                    </em>
                  </div>
                  <button
                    className="kzxx"
                    onClick={() => {
                      read(p, i);
                      p.onItem(i);
                    }}
                  >
                    {i.body}
                  </button>
                  {i.media && (
                    <button
                      className="kzxv"
                      aria-label="打開媒體"
                      onClick={() => p.onItem(i)}
                    >
                      <Media item={i} />
                    </button>
                  )}
                  <div className="kzxac">
                    <button
                      aria-label={"評論" + i.title}
                      onClick={() => p.onItem(i)}
                    >
                      <MessageCircle />
                      {i.comments.length}
                    </button>
                    <button
                      aria-label={"轉發" + i.title}
                      aria-pressed={reposts.includes(i.id)}
                      onClick={() => toggle(i.id, reposts, setReposts)}
                    >
                      <Repeat2 />
                      {reposts.includes(i.id) ? 1 : 0}
                    </button>
                    <button
                      aria-label={"點讚" + i.title}
                      aria-pressed={isLiked(i.id)}
                      onClick={() => {
                        toggle(i.id, likes, setLikes);
                        p.onUi?.("liked-" + i.id, !isLiked(i.id));
                      }}
                    >
                      <Heart fill={isLiked(i.id) ? "#f91880" : "none"} />
                      {i.likes + (isLiked(i.id) ? 1 : 0)}
                    </button>
                    <span>
                      <BarChart2 />
                      {i.meta.views || "—"}
                    </span>
                    <button
                      aria-label={"收藏" + i.title}
                      aria-pressed={isSaved(i.id)}
                      onClick={() => {
                        toggle(i.id, marks, setMarks);
                        p.onUi?.("saved-" + i.id, !isSaved(i.id));
                      }}
                    >
                      <Bookmark />
                    </button>
                    <button aria-label="分享" onClick={() => p.onItem(i)}>
                      <Share />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          {!p.items.length && <Blank />}
        </div>
        <nav className="kzxnav">
          {[Home, Search, Bell, MessageCircle].map((Icon, n) => (
            <button
              key={n}
              aria-label={["時間線", "搜索", "通知", "私信"][n]}
              onClick={() => n < 2 && setTab(n ? "搜索" : "推薦")}
              disabled={n > 1}
            >
              <Icon />
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
