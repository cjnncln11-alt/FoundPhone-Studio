import {
  Camera,
  Check,
  ChevronLeft,
  Coins,
  Cross,
  Delete,
  Gamepad2,
  Gift,
  MapPin,
  MessageCircle,
  PlayCircle,
  Receipt,
  ScanLine,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Ticket,
  TreePine,
  User,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { usePay } from "../pay";
import { safeMedia } from "../schema";
import {
  Empty,
  Header,
  Media,
  meta,
  SearchBox,
  Tabs,
  useContent,
  type Props,
} from "./shared";
const yuan = (n: number) =>
  "¥" + n.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const PWD_LEN = 6;
const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];

export function AlipaySkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "帳單");
  const { balance, pending, bills, cancelPay, confirmPay } = usePay();
  const [pwd, setPwd] = useState("");
  const pwdRef = useRef("");
  const [payError, setPayError] = useState("");
  const [paid, setPaid] = useState(false);
  const list =
    tab === "卡包"
      ? items.filter((i) => i.folder === "卡包" || i.folder === "票券")
      : items.filter((i) => !["卡包", "票券"].includes(i.folder));

  const submit = (code: string) => {
    const res = confirmPay(code);
    if (res === "ok") {
      pwdRef.current = "";
      setPwd("");
      setPayError("");
      setPaid(true);
    } else if (res === "wrong") {
      setPayError("支付密碼不正確");
      pwdRef.current = "";
      setPwd("");
    }
  };
  const pressKey = (k: string) => {
    setPayError("");
    let next = pwdRef.current;
    if (k === "del") next = next.slice(0, -1);
    else if (k && next.length < PWD_LEN) next = next + k;
    pwdRef.current = next;
    setPwd(next);
    if (next.length === PWD_LEN) submit(next);
  };

  return (
    <div className="catalog-skin alipay-ui">
      <Header p={p} />
      <div className="alipay-blue">
        <h2>{tab}</h2>
        <div className="alipay-balance" aria-label="支付宝余额">
          <small>餘額（元）</small>
          <strong>{yuan(balance)}</strong>
        </div>
        <div>
          <button onClick={() => setTab("帳單")}>
            <Receipt size={28} />
            帳單
          </button>
          <button onClick={() => setTab("卡包")}>
            <Ticket size={28} />
            卡包
          </button>
        </div>
        <small>作品內的虛構支付記錄</small>
      </div>
      <div className="catalog-scroll">
        <SearchBox value={q} set={setQ} />
        {tab === "帳單" && bills.length > 0 && (
          <>
            {bills.map((b) => (
              <div className="alipay-bill" key={b.id}>
                <Wallet size={27} />
                <div>
                  <strong>{b.title}</strong>
                  <small>
                    {b.source} · {b.time}
                  </small>
                </div>
                <span>
                  <strong>-{yuan(b.amount)}</strong>
                  <small>{b.status}</small>
                </span>
              </div>
            ))}
          </>
        )}
        {list.map((i) =>
          tab === "卡包" ? (
            <button
              className="alipay-ticket"
              key={i.id}
              onClick={() => p.onItem(i)}
            >
              <Ticket size={23} />
              <div>
                <strong>{i.title}</strong>
                <p>{i.body}</p>
                <small>{i.time}</small>
              </div>
            </button>
          ) : (
            <button
              className="alipay-bill"
              key={i.id}
              onClick={() => p.onItem(i)}
            >
              <Wallet size={27} />
              <div>
                <strong>{i.title}</strong>
                <small>
                  {meta(i, "merchant", i.sender)} · {i.time.slice(5, 16)}
                </small>
              </div>
              <span>
                <strong>{meta(i, "amount", "—")}</strong>
                <small>{meta(i, "status", "帳單記錄")}</small>
              </span>
            </button>
          ),
        )}
        <Empty items={list} />
      </div>
      <Tabs
        tabs={["帳單", "卡包"]}
        value={tab}
        set={setTab}
        icons={[<Receipt />, <Ticket />]}
      />

      {paid && !pending && (
        <div className="pay-overlay" role="dialog" aria-label="支付結果">
          <div className="pay-sheet">
            <div className="pay-ok-icon"><Check size={40} /></div>
            <h3>支付成功</h3>
            <p>款項已從餘額扣除</p>
            <button className="pay-primary" onClick={() => setPaid(false)}>完成</button>
          </div>
        </div>
      )}
      {pending && (
        <div className="pay-overlay" role="dialog" aria-label="確認支付">
          <div className="pay-sheet">
            <button className="pay-close" aria-label="取消支付" onClick={cancelPay}>
              <X size={22} />
            </button>
            <div className="pay-brand"><ShieldCheck size={26} /> 支付寶</div>
            <h3>確認支付</h3>
            {pending.media && safeMedia(pending.media) && (
              <img className="pay-thumb" src={safeMedia(pending.media)} alt="" />
            )}
            <p className="pay-title">{pending.title}</p>
            <p className="pay-source">來自{pending.source}</p>
            <strong className="pay-amount">{yuan(pending.amount)}</strong>
            <div className="pay-pwd-boxes" aria-label="支付密碼">
              {Array.from({ length: PWD_LEN }).map((_, n) => (
                <span className="pay-pwd-box" key={n}>
                  {pwd.length > n && <i />}
                </span>
              ))}
            </div>
            {payError && <small className="pay-error">{payError}</small>}
            <div className="pay-keypad">
              {KEYPAD.map((k, idx) =>
                k === "" ? (
                  <span key={idx} />
                ) : k === "del" ? (
                  <button
                    key={idx}
                    className="pay-key pay-key-del"
                    aria-label="刪除"
                    onClick={() => pressKey("del")}
                  >
                    <Delete size={22} />
                  </button>
                ) : (
                  <button
                    key={idx}
                    className="pay-key"
                    aria-label={`支付鍵${k}`}
                    onClick={() => pressKey(k)}
                  >
                    {k}
                  </button>
                ),
              )}
            </div>
            <button className="pay-cancel" onClick={cancelPay}>取消支付</button>
          </div>
        </div>
      )}
    </div>
  );
}
const TAOBAO_TABS = ["关注", "推荐", "闪购", "外卖", "国补", "飞猪", "件件减", "穿搭"];
const TAOBAO_QUICK = [
  { icon: <ShoppingBag size={23} />, label: "淘工厂", badge: "", color: "#ff5a36", bg: "#fff1ec" },
  { icon: <Gift size={23} />, label: "红包签到", badge: "", color: "#f5372b", bg: "#fff0ef" },
  { icon: <Cross size={23} />, label: "买药", badge: "极速版", color: "#3aa6ff", bg: "#eaf5ff" },
  { icon: <Coins size={23} />, label: "领淘金币", badge: "", color: "#f5a623", bg: "#fff7e6" },
  { icon: <TreePine size={23} />, label: "芭芭农场", badge: "日均", color: "#48b24c", bg: "#eef9ee" },
  { icon: <Gamepad2 size={23} />, label: "蛋仔", badge: "", color: "#ffb02e", bg: "#fff8e8" },
];
type TbProduct = {
  title: string;
  price: number;
  media: string;
  tag?: string;
  tmall?: boolean;
  sub?: string;
  sold?: string;
};

export function TaobaoSkin(p: Props) {
  const [tab, setTab] = useState("推荐");
  const [nav, setNav] = useState("淘宝");
  const [coupon, setCoupon] = useState(true);
  const [qtyFor, setQtyFor] = useState<TbProduct | null>(null);
  const [qty, setQty] = useState(1);
  const { requestPay } = usePay();

  const openQty = (prod: TbProduct) => {
    setQtyFor(prod);
    setQty(1);
  };
  const confirmQty = () => {
    if (!qtyFor) return;
    const n = Math.max(1, Math.min(99, qty));
    requestPay({
      title: qtyFor.title + (n > 1 ? ` ×${n}` : ""),
      amount: Math.round(qtyFor.price * n * 100) / 100,
      source: "淘寶",
      media: qtyFor.media,
    });
    setQtyFor(null);
  };
  const BuyBtn = ({ prod }: { prod: TbProduct }) => (
    <button
      className="tb-buy-btn"
      onClick={(e) => {
        e.stopPropagation();
        openQty(prod);
      }}
    >
      立即購買
    </button>
  );
  const Product = ({ prod }: { prod: TbProduct }) => (
    <div className="tb-product">
      <img src={prod.media} alt="" />
      <div className="tb-product-body">
        <div className="tb-product-title">
          {prod.tmall && <span className="tb-tmall">天猫</span>}
          {prod.title}
        </div>
        {prod.sub && <div className="tb-product-sub">{prod.sub}</div>}
        <div className="tb-product-price">
          <b>¥{prod.price.toLocaleString("zh-CN")}</b>{" "}
          {prod.tag}
          {prod.sold && <em>{prod.sold}</em>}
        </div>
        <BuyBtn prod={prod} />
      </div>
    </div>
  );

  const promos: TbProduct[] = [
    {
      title: "理查德米勒 RM 陀飛輪名錶",
      price: 1280000,
      media: "./images/taobao/lux-watch.png",
      tag: "直播間價",
    },
    {
      title: "卡地亞 Juste un Clou 手鐲",
      price: 68800,
      media: "./images/taobao/lux-bracelet.png",
      tag: "補貼價",
    },
    {
      title: "香奈兒 N°5 經典香水",
      price: 15800,
      media: "./images/taobao/lux-perfume.png",
      tag: "秒殺價",
    },
  ];
  const promoTitles = ["淘宝直播", "百亿补贴", "淘宝秒杀"];
  const promoBadges = ["Hi", "领国补", "限时抢"];
  const gridLeft: TbProduct[] = [
    {
      title: "三丽鸥家族 x CASETi 手机壳",
      price: 448,
      media: "./images/taobao/sanliou-case.jpg",
      tag: "补贴价",
      tmall: true,
      sub: "限时补贴10元 先用后付",
      sold: "已售3000+",
    },
    {
      title: "狗狗圣诞帽宠物狗",
      price: 109.8,
      media: "./images/taobao/dog-christmas.jpg",
      tag: "优惠后",
      tmall: true,
      sub: "超级立减10%",
      sold: "4人付款",
    },
    {
      title: "陈立农官方应援棒",
      price: 258,
      media: "./images/taobao/fanlight.jpg",
      tag: "官方正品",
      tmall: true,
      sub: "BY THE NAME OF YOUTH",
      sold: "3W+人付款",
    },
    {
      title: "LA MER 海蓝之谜面霜套装",
      price: 9800,
      media: "./images/taobao/lux-skincare.png",
      tag: "尊享价",
      tmall: true,
      sub: "陈立农同款护肤",
      sold: "2W+人付款",
    },
  ];
  const gridRight: TbProduct[] = [
    {
      title: "【現貨】MINISO名創優品 海綿寶寶路人魚系列毛絨掛件",
      price: 39.9,
      media: "./images/taobao/fish-charm.jpg",
      tag: "後日達",
      tmall: true,
      sub: "退貨寶 包郵 充150得155",
      sold: "4000+人付款",
    },
    {
      title: "【暑假礼物】家用台球桌 标准美式黑八",
      price: 315.51,
      media: "./images/taobao/billiards.jpg",
      tag: "补贴后",
      tmall: true,
      sub: "陈立农爱打台球 包安装",
      sold: "23人付款",
    },
    {
      title: "实木猫屋椭圆柱款鱼窝",
      price: 421.51,
      media: "./images/taobao/cat-house.jpg",
      tag: "补贴后",
      sub: "退货宝",
      sold: "31人付款",
    },
    {
      title: "达亿瓦 路亚竿套装",
      price: 3280,
      media: "./images/taobao/lure-rod.png",
      tag: "钓鱼同款",
      tmall: true,
      sub: "陈立农同款路亚装备",
      sold: "1W+人付款",
    },
  ];
  return (
    <div className="catalog-skin taobao-ui tb-home">
      <div className="tb-toprow">
        <button className="tb-back" onClick={p.onBack} aria-label="返回">
          <ChevronLeft size={19} />
        </button>
        <div className="tb-top-tabs">
          {TAOBAO_TABS.map((t) => (
            <button
              key={t}
              className={tab === t ? "sel" : ""}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="tb-searchrow">
        <ScanLine size={19} />
        <span className="tb-search-input">苹果15手机壳</span>
        <Camera size={18} />
        <button className="tb-search-btn">搜索</button>
      </div>
      <div className="catalog-scroll tb-scroll">
        <div className="tb-quick">
          {TAOBAO_QUICK.map((q, i) => (
            <div className="tb-quick-item" key={i}>
              <span className="tb-quick-icon" style={{ color: q.color, background: q.bg }}>{q.icon}</span>
              {q.badge && <em>{q.badge}</em>}
              <small>{q.label}</small>
            </div>
          ))}
        </div>
        <div className="tb-promo">
          {promos.map((prod, i) => (
            <div className="tb-promo-card" key={prod.title}>
              <div className="tb-promo-title">
                {promoTitles[i]} <em>{promoBadges[i]}</em>
              </div>
              <img src={prod.media} alt="" />
              <div className="tb-promo-price">
                <b>¥{prod.price.toLocaleString("zh-CN")}</b> <span>{prod.tag}</span>
              </div>
              <BuyBtn prod={prod} />
            </div>
          ))}
        </div>
        <div className="tb-redbanner">
          <span className="tb-siren">📢</span>
          <span className="tb-redtext"><b>超级立减</b> 您有超市加补券限时可领</span>
          <button className="tb-redbtn"><b>¥5</b> 立即领取</button>
        </div>
        <div className="tb-grid">
          <div className="tb-col">{gridLeft.map((prod) => <Product key={prod.title} prod={prod} />)}</div>
          <div className="tb-col">{gridRight.map((prod) => <Product key={prod.title} prod={prod} />)}</div>
        </div>
      </div>
      {coupon && (
        <div className="tb-coupon">
          <span>您有3张共950元家电数码券待领取</span>
          <button>领950元</button>
          <button className="tb-coupon-x" onClick={() => setCoupon(false)} aria-label="关闭">×</button>
        </div>
      )}
      <div className="tb-bottomnav">
        <button className={nav === "淘宝" ? "sel" : ""} onClick={() => setNav("淘宝")}>
          <span className="tb-tao-logo">淘</span><small>淘宝</small>
        </button>
        <button className={nav === "视频" ? "sel" : ""} onClick={() => setNav("视频")}>
          <PlayCircle size={22} /><small>视频</small>
        </button>
        <button className={nav === "消息" ? "sel" : ""} onClick={() => setNav("消息")}>
          <span className="tb-nav-ico"><MessageCircle size={22} /><i>10</i></span><small>消息</small>
        </button>
        <button className={nav === "购物车" ? "sel" : ""} onClick={() => setNav("购物车")}>
          <ShoppingCart size={22} /><small>购物车</small>
        </button>
        <button className={nav === "我的淘宝" ? "sel" : ""} onClick={() => setNav("我的淘宝")}>
          <User size={22} /><small>我的淘宝</small>
        </button>
      </div>
      {qtyFor && (
        <div className="tb-qty-mask" onClick={() => setQtyFor(null)}>
          <div className="tb-qty-sheet" onClick={(e) => e.stopPropagation()}>
            <button className="tb-qty-close" aria-label="关闭" onClick={() => setQtyFor(null)}>
              <X size={20} />
            </button>
            <div className="tb-qty-head">
              <img src={qtyFor.media} alt="" />
              <div>
                <strong>{qtyFor.title}</strong>
                <span>¥{qtyFor.price.toLocaleString("zh-CN")}</span>
              </div>
            </div>
            <div className="tb-qty-row">
              <span>购买数量</span>
              <div className="tb-qty-step">
                <button aria-label="减少" onClick={() => setQty((v) => Math.max(1, v - 1))}>−</button>
                <input
                  aria-label="数量"
                  type="number"
                  min={1}
                  max={99}
                  value={qty}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setQty(Number.isFinite(n) ? Math.max(1, Math.min(99, n)) : 1);
                  }}
                />
                <button aria-label="增加" onClick={() => setQty((v) => Math.min(99, v + 1))}>+</button>
              </div>
            </div>
            <div className="tb-qty-total">
              合计 <b>¥{(Math.round(qtyFor.price * qty * 100) / 100).toLocaleString("zh-CN")}</b>
            </div>
            <button className="tb-qty-confirm" onClick={confirmQty}>确认购买</button>
          </div>
        </div>
      )}
    </div>
  );
}
export function DeliverySkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "商家");
  const { requestPay } = usePay();
  const list = items.filter((i) =>
    tab === "訂單" ? i.folder === "訂單" : i.folder !== "訂單",
  );
  return (
    <div className="catalog-skin delivery-ui">
      <Header p={p} />
      <div className="delivery-location">
        <MapPin size={18} />
        <strong>{meta(items[0], "address", "作品配送地址")}</strong>
      </div>
      <SearchBox value={q} set={setQ} placeholder="搜索商家或訂單" />
      <div className="catalog-scroll">
        {tab === "商家"
          ? list.map((i) => (
              <div
                className="delivery-merchant"
                role="button"
                tabIndex={0}
                key={i.id}
                onClick={() => p.onItem(i)}
                onKeyDown={(e) => { if (e.key === "Enter") p.onItem(i); }}
              >
                <Media item={i} />
                <div>
                  <h3>{i.title}</h3>
                  <p>
                    <Star size={12} />
                    {meta(i, "rating", "—")}
                    <span>{meta(i, "duration")}</span>
                  </p>
                  <small>{i.body.split("\n")[0]}</small>
                  <strong>¥ {meta(i, "price", "—")}</strong>
                  <button
                    className="delivery-buy-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      const amount = Number(meta(i, "price", "0")) || 0;
                      requestPay({
                        title: i.title,
                        amount,
                        source: "外送",
                        media: safeMedia(i.media) || i.mediaList.map((m) => safeMedia(m)).find(Boolean) || "",
                      });
                    }}
                  >
                    下單
                  </button>
                </div>
              </div>
            ))
          : list.map((i) => (
              <button
                className="delivery-order"
                key={i.id}
                onClick={() => p.onItem(i)}
              >
                <header>
                  <Utensils size={18} />
                  <strong>{i.sender}</strong>
                  <span>{meta(i, "status", "配送記錄")}</span>
                </header>
                <section>
                  <img
                    src={
                      safeMedia(i.media) ||
                      (i.mediaList.map((m) => safeMedia(m)).find(Boolean) ?? "")
                    }
                    alt=""
                  />
                  <div>
                    <strong>{i.title}</strong>
                    <p>{i.body}</p>
                    <small>{i.time}</small>
                  </div>
                  <b>¥ {meta(i, "price", "—")}</b>
                </section>
                <footer>
                  <MapPin size={13} />
                  {meta(i, "address")}
                </footer>
              </button>
            ))}
        <Empty items={list} />
      </div>
      <Tabs
        tabs={["商家", "訂單"]}
        value={tab}
        set={setTab}
        icons={[<Utensils />, <Receipt />]}
      />
    </div>
  );
}
