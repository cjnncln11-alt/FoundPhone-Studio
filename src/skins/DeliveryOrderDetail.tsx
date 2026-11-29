import {
  ChevronLeft,
  ChevronRight,
  Star,
  ClipboardList,
  MessageSquareText,
  Store,
} from "lucide-react";
import { safeMedia, type Item } from "../schema";
import { meta } from "./shared";

/**
 * 外送订单详情页：高保真还原外卖 App 的「已完成」订单详情。
 * 结构与用户提供的郝家板面订单详情截图一致：
 *  - 顶部商家头像 + 店名 + 已完成 + 超出配送范围标签
 *  - 商品行：商品图 + 名称 + 价格 + 件数
 *  - 评价可帮助 N 人选购 + 五星
 *  - 底部「小问卷 / 评价 / 相似商家」按钮
 */
export function DeliveryOrderDetail({
  item,
  back,
}: {
  item: Item;
  back: () => void;
}) {
  const avatar = safeMedia(item.avatar);
  const dish = safeMedia(item.media);
  const status = meta(item, "status", "已完成");
  const tag = meta(item, "tag");
  const price = meta(item, "price", "—");
  const count = meta(item, "count", "共 1 件");
  const rate = meta(item, "rate", "评价可帮助 21 人选购");
  const dishes = item.mediaList
    .map((m) => safeMedia(m))
    .filter((m): m is string => !!m);
  const isDual = meta(item, "layout") === "dual" && dishes.length >= 2;

  return (
    <div className="phone-content detail-content delivery-order-detail">
      <div className="app-nav do-nav">
        <button aria-label="返回" onClick={back}>
          <ChevronLeft size={23} />
        </button>
        <strong>订单详情</strong>
        <span />
      </div>

      <div className="do-body">
        <div className="do-merchant">
          {avatar ? (
            <img className="do-merchant-avatar" src={avatar} alt="" />
          ) : (
            <span className="do-merchant-avatar do-avatar-fallback">
              {item.sender?.slice(0, 1)}
            </span>
          )}
          <div className="do-merchant-main">
            <div className="do-merchant-title">
              <strong>{item.title}</strong>
              <ChevronRight size={16} className="do-merchant-arrow" />
              <span className="do-status">{status}</span>
            </div>
            {tag && <span className="do-tag">{tag}</span>}
          </div>
        </div>

        {isDual ? (
          <div className="do-product-dual">
            <div className="do-dual-images">
              {dishes.slice(0, 2).map((src, i) => (
                <div className="do-dual-item" key={i}>
                  <img className="do-dual-img" src={src} alt="" />
                  <span className="do-dual-caption">
                    {meta(item, i === 0 ? "dish1" : "dish2")}
                  </span>
                </div>
              ))}
            </div>
            <div className="do-product-price">
              <strong>¥{price}</strong>
              <small>{count}</small>
            </div>
          </div>
        ) : (
          <div className="do-product">
            {dish && <img className="do-product-img" src={dish} alt="" />}
            <div className="do-product-info">
              <p className="do-product-name">{item.body}</p>
            </div>
            <div className="do-product-price">
              <strong>¥{price}</strong>
              <small>{count}</small>
            </div>
          </div>
        )}

        <div className="do-review">
          <span
            dangerouslySetInnerHTML={{
              __html: rate.replace(
                /(\d+)/,
                '<em class="do-rate-num">$1</em>',
              ),
            }}
          />
          <span className="do-stars">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} size={17} />
            ))}
          </span>
        </div>

        <div className="do-actions">
          <button className="do-btn">
            <ClipboardList size={14} />
            小问卷
          </button>
          <button className="do-btn">
            <MessageSquareText size={14} />
            评价
          </button>
          <button className="do-btn do-btn-primary">
            <Store size={14} />
            相似商家
          </button>
        </div>
      </div>
    </div>
  );
}
