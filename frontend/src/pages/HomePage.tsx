import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  getProducts,
  type StorefrontProduct,
} from "../services/api/product.api";
import {
  getCategories,
  type ProductCategory,
} from "../services/api/category.api";
import { API_BASE_URL } from "../services/api/api-config";

import "./HomePagePremium.css";

const categoryImageMap: Record<string, string> = {
  "ao-thun": "/images/categories/ao_thun_1.webp",
  "ao-polo": "/images/categories/ao_polo_2.webp",
  "ao-somi": "/images/categories/ao_somi_3.webp",
  "ao-khoac": "/images/categories/ao_khoac_4.webp",
  "ao-ni": "/images/categories/ao_nivalen_5.webp",
  hoodies: "/images/categories/ao_hoodie_6.webp",
  "tank-top-ao-ba-lo": "/images/categories/ao_balo_7.webp",
  "set-quan-ao": "/images/categories/set_quanao_8.webp",
};

const hiddenCategorySlugs = new Set(["ao", "quan", "phu-kien"]);

function getProductImage(product: StorefrontProduct): string | null {
  const images = [...product.images].sort(
    (first, second) => first.sortOrder - second.sortOrder,
  );
  const image = images.find((item) => item.isPrimary) ?? images[0];

  if (!image?.url) return null;
  if (/^https?:\/\//.test(image.url)) return image.url;

  return `${API_BASE_URL}${image.url.startsWith("/") ? "" : "/"}${image.url}`;
}

function getProductPrice(product: StorefrontProduct): number | null {
  const prices = product.variants
    .filter((variant) => {
      if (!variant.inventory) return false;
      const available =
        variant.inventory.quantity - variant.inventory.reservedQty;
      const price = Number(variant.price);
      return available > 0 && Number.isFinite(price) && price > 0;
    })
    .map((variant) => Number(variant.price));

  return prices.length ? Math.min(...prices) : null;
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(price);
}

function HomeProductImage({ product }: { product: StorefrontProduct }) {
  const [failed, setFailed] = useState(false);
  const image = getProductImage(product);

  if (!image || failed) {
    return (
      <div className="id-product-fallback" role="img" aria-label={product.name}>
        <span>ICON</span>
        <span>DENIM</span>
      </div>
    );
  }

  return (
    <img
      src={image}
      alt={product.name}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export default function HomePage() {
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [products, setProducts] = useState<StorefrontProduct[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [productsError, setProductsError] = useState("");

  useEffect(() => {
    let cancelled = false;

    getCategories()
      .then((result) => {
        if (!cancelled) setCategories(result);
      })
      .catch((error) => {
        console.error("Load categories failed:", error);
        if (!cancelled) setCategoriesError("Không thể tải danh mục sản phẩm.");
      })
      .finally(() => {
        if (!cancelled) setCategoriesLoading(false);
      });

    getProducts()
      .then((result) => {
        if (!cancelled) setProducts(result);
      })
      .catch((error) => {
        console.error("Load products failed:", error);
        if (!cancelled) setProductsError("Không thể tải sản phẩm.");
      })
      .finally(() => {
        if (!cancelled) setProductsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const visibleCategories = categories.filter(
    (category) => !hiddenCategorySlugs.has(category.slug),
  );

  return (
    <main className="id-home">
      <section className="id-hero" aria-labelledby="id-hero-title">
        <div className="id-hero-image">
          <img
            src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=2000&q=90"
            alt="Chiến dịch thời trang IconDenim"
            fetchPriority="high"
          />
          <div className="id-hero-shade" />
          <div className="id-hero-topline">
            <span>ICONDENIM / THE DENIM HOUSE</span>
            <span>COLLECTION  —  2026</span>
          </div>
          <div className="id-hero-content">
            <p className="id-kicker">DRESS FOR YOUR OWN WAY</p>
            <h1 id="id-hero-title">OWN YOUR<br /><em>EVERYDAY.</em></h1>
            <div className="id-hero-bottom">
              <p>Không cần chạy theo mọi xu hướng. Chọn những thiết kế phản ánh đúng cá tính của bạn.</p>
              <Link to="/products" className="id-hero-cta">
                KHÁM PHÁ BỘ SƯU TẬP <span aria-hidden="true">↗</span>
              </Link>
            </div>
          </div>
          <div className="id-hero-foot">
            <span>01 — PERSONAL STYLE, EVERY DAY</span>
            <span>SCROLL TO DISCOVER ↓</span>
          </div>
        </div>
      </section>

      <section className="id-manifesto" aria-label="Tuyên ngôn thương hiệu">
        <p className="id-kicker">A DIFFERENT KIND OF DENIM</p>
        <h2>Không mặc để giống ai.<br /><em>Mặc để là chính mình.</em></h2>
        <p className="id-manifesto-note">
          Phom dáng dễ mặc. Chất liệu có cá tính. Những món đồ được tạo ra để đồng hành cùng bạn mỗi ngày.
        </p>
        <span className="id-manifesto-mark">I.</span>
      </section>

      <section className="id-categories" aria-labelledby="id-categories-title">
        <div className="id-section-intro">
          <div>
            <p className="id-kicker">01 / FIND YOUR UNIFORM</p>
            <h2 id="id-categories-title">SHOP<br /><em>BY CATEGORY</em></h2>
          </div>
          <div className="id-section-intro-aside">
            <p>Khám phá những thiết kế tạo nên tủ đồ mang dấu ấn riêng.</p>
            <Link to="/products" className="id-text-link">XEM TẤT CẢ DANH MỤC <span>↗</span></Link>
          </div>
        </div>

        {categoriesLoading ? (
          <div className="id-category-grid id-category-skeleton" aria-label="Đang tải danh mục">
            {Array.from({ length: 6 }).map((_, index) => <div className="id-skeleton" key={index} />)}
          </div>
        ) : categoriesError ? (
          <p className="id-state" role="alert">{categoriesError}</p>
        ) : visibleCategories.length === 0 ? (
          <p className="id-state">Chưa có danh mục sản phẩm.</p>
        ) : (
          <div className="id-category-grid">
            {visibleCategories.slice(0, 6).map((category, index) => (
              <Link
                key={category.id}
                to={`/products?category=${encodeURIComponent(category.slug)}`}
                className={`id-category id-category-${index + 1}`}
              >
                <div className="id-category-image">
                  {categoryImageMap[category.slug] ? (
                    <img src={categoryImageMap[category.slug]} alt={category.name} loading="lazy" />
                  ) : (
                    <div className="id-category-placeholder">{category.name}</div>
                  )}
                  <span className="id-category-index">0{index + 1}</span>
                  <span className="id-category-arrow" aria-hidden="true">↗</span>
                </div>
                <div className="id-category-meta">
                  <h3>{category.name}</h3>
                  <span>DISCOVER</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="id-products" aria-labelledby="id-products-title">
        <div className="id-products-heading">
          <div>
            <p className="id-kicker">02 / THE CURRENT EDIT</p>
            <h2 id="id-products-title">SELECTED<br /><em>PIECES.</em></h2>
          </div>
          <div className="id-products-heading-side">
            <p>Những lựa chọn được tuyển chọn cho phong cách thường ngày.</p>
            <Link to="/products" className="id-text-link">SHOP ALL PRODUCTS <span>↗</span></Link>
          </div>
        </div>

        {productsLoading ? (
          <div className="id-product-grid id-product-skeleton" aria-label="Đang tải sản phẩm">
            {Array.from({ length: 4 }).map((_, index) => <div className="id-skeleton" key={index} />)}
          </div>
        ) : productsError ? (
          <p className="id-state" role="alert">{productsError}</p>
        ) : products.length === 0 ? (
          <p className="id-state">Hiện chưa có sản phẩm để hiển thị.</p>
        ) : (
          <div className="id-product-grid">
            {products.slice(0, 4).map((product, index) => {
              const price = getProductPrice(product);
              return (
                <article className="id-product" key={product.id}>
                  <Link to={`/products/${product.slug}`} className="id-product-image" aria-label={`Xem ${product.name}`}>
                    <HomeProductImage product={product} />
                    <span className="id-product-index">0{index + 1}</span>
                    <span className="id-product-view">VIEW PRODUCT <span aria-hidden="true">↗</span></span>
                  </Link>
                  <div className="id-product-info">
                    <p>{product.category.name}</p>
                    <h3><Link to={`/products/${product.slug}`}>{product.name}</Link></h3>
                    <strong>{price === null ? "Tạm hết hàng" : formatPrice(price)}</strong>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <div className="id-products-bottom">
          <span>LESS, BUT BETTER. — ICONDENIM</span>
          <Link to="/products" className="id-round-link" aria-label="Xem tất cả sản phẩm">↗</Link>
        </div>
      </section>

      <section className="id-campaign">
        <div className="id-campaign-image">
          <img
            src="https://images.unsplash.com/photo-1523398002811-999ca8dec234?auto=format&fit=crop&w=1800&q=90"
            alt="Phong cách denim thường ngày"
            loading="lazy"
          />
          <span>THE DAILY UNIFORM / ICONDENIM</span>
        </div>
        <div className="id-campaign-copy">
          <p className="id-kicker">03 / MADE TO BE YOURS</p>
          <h2>THE ART OF<br /><em>EVERYDAY</em><br />DRESSING.</h2>
          <p>Chúng tôi tin vào một tủ đồ có chọn lọc. Những món đồ bạn muốn mặc lại, phối theo nhiều cách và mang dấu ấn riêng mà không cần cố gắng.</p>
          <Link to="/products" className="id-text-link">TÌM PHONG CÁCH CỦA BẠN <span>↗</span></Link>
          <span className="id-campaign-index">ICD / 003</span>
        </div>
      </section>

      <section className="id-partner">
        <div className="id-partner-image">
          <img
            src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1500&q=90"
            alt="Chiến dịch thời trang IconDenim"
            loading="lazy"
          />
        </div>
        <div className="id-partner-copy">
          <p className="id-kicker">A PARTNERSHIP WITH PURPOSE</p>
          <h2>GROW<br /><em>WITH</em><br />ICON.</h2>
          <p>Đồng hành cùng IconDenim để phát triển hoạt động kinh doanh, kết nối cộng đồng và mở rộng hành trình cùng thương hiệu.</p>
          <Link to="/franchise/login" className="id-partner-link">TÌM HIỂU CƠ HỘI HỢP TÁC <span>↗</span></Link>
          <span className="id-partner-number">04 — BE PART OF THE STORY</span>
        </div>
      </section>

      <section className="id-last-call">
        <p className="id-kicker">ICONDENIM — YOUR EVERYDAY STYLE</p>
        <h2>WEAR YOUR<br /><em>OWN STORY.</em></h2>
        <Link to="/products" className="id-last-button">BẮT ĐẦU KHÁM PHÁ <span aria-hidden="true">↗</span></Link>
        <span className="id-last-wordmark">ICON<span>DENIM</span></span>
      </section>
    </main>
  );
}
