import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import StorefrontIcon from "../components/storefront/StorefrontIcon";
import { getProducts, type StorefrontProduct } from "../services/api/product.api";
import { getCategories, type ProductCategory } from "../services/api/category.api";
import { API_BASE_URL } from "../services/api/api-config";
import "./HomePage.css";
import "./HomePageRedesign.css";

const HERO_INTERVAL = 6500;

const heroSlides = [
  {
    eyebrow: "ICONDENIM / ENJOY LIFE",
    title: "MẶC CHẤT",
    highlight: "SỐNG TRỌN.",
    description: "Những thiết kế denim và casual linh hoạt, đồng hành cùng bạn trong từng khoảnh khắc thường ngày.",
    image: "/images/homepage/brand-store.jpg",
    imageAlt: "Không gian cửa hàng ICONDENIM",
    label: "ENJOY EVERY MOMENT",
    cta: "KHÁM PHÁ BỘ SƯU TẬP",
  },
  {
    eyebrow: "ICONDENIM / EVERYDAY STYLE",
    title: "YOUR STYLE.",
    highlight: "YOUR STORY.",
    description: "Tự tin chọn phom dáng, màu sắc và phong cách thể hiện đúng cá tính của bạn.",
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=2000&q=90",
    imageAlt: "Phong cách thời trang hiện đại",
    label: "OWN YOUR STYLE",
    cta: "TÌM PHONG CÁCH CỦA BẠN",
  },
];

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
  const images = [...product.images].sort((a, b) => a.sortOrder - b.sortOrder);
  const image = images.find((item) => item.isPrimary) ?? images[0];
  if (!image?.url) return null;
  if (image.url.startsWith("http://") || image.url.startsWith("https://")) return image.url;
  return `${API_BASE_URL}${image.url.startsWith("/") ? "" : "/"}${image.url}`;
}

function getProductPrice(product: StorefrontProduct): number | null {
  const prices = product.variants
    .filter((variant) => {
      if (!variant.inventory) return false;
      const available = variant.inventory.quantity - variant.inventory.reservedQty;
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

function ProductImage({ product }: { product: StorefrontProduct }) {
  const [imageFailed, setImageFailed] = useState(false);
  const image = getProductImage(product);
  if (!image || imageFailed) {
    return (
      <div className="home-product-image-placeholder" role="img" aria-label={`Sản phẩm ${product.name} chưa có hình ảnh`}>
        <span className="home-placeholder-brand">ICON</span>
        <span className="home-placeholder-name">DENIM</span>
        <span className="home-placeholder-caption">YOUR EVERYDAY STYLE</span>
      </div>
    );
  }
  return <img src={image} alt={product.name} loading="lazy" onError={() => setImageFailed(true)} />;
}

function HomePage() {
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [products, setProducts] = useState<StorefrontProduct[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [productsError, setProductsError] = useState("");
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function loadCategories() {
      try {
        const result = await getCategories();
        if (!cancelled) { setCategories(result); setCategoriesError(""); }
      } catch (error) {
        console.error("Load categories failed:", error);
        if (!cancelled) setCategoriesError("Không thể tải danh mục sản phẩm.");
      } finally {
        if (!cancelled) setCategoriesLoading(false);
      }
    }
    async function loadProducts() {
      try {
        const result = await getProducts();
        if (!cancelled) { setProducts(result); setProductsError(""); }
      } catch (error) {
        console.error("Load products failed:", error);
        if (!cancelled) setProductsError("Không thể tải sản phẩm.");
      } finally {
        if (!cancelled) setProductsLoading(false);
      }
    }
    void loadCategories();
    void loadProducts();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % heroSlides.length);
    }, HERO_INTERVAL);
    return () => window.clearInterval(timer);
  }, []);

  const slide = heroSlides[activeSlide];
  const visibleCategories = categories.filter((category) => !hiddenCategorySlugs.has(category.slug));

  function moveCategoryTrack(direction: number) {
    const track = document.querySelector<HTMLElement>(".home-editorial-category-track");
    track?.scrollBy({ left: direction * track.clientWidth * 0.82, behavior: "smooth" });
  }

  return (
    <div className="home-page home-editorial">
      <main>
        <section className="home-editorial-hero" aria-label="Chiến dịch ICONDENIM">
          <div className="home-editorial-hero-media">
            {heroSlides.map((item, index) => (
              <img
                key={item.label}
                className={index === activeSlide ? "is-active" : ""}
                src={item.image}
                alt={item.imageAlt}
                fetchPriority={index === 0 ? "high" : "auto"}
                loading={index === 0 ? "eager" : "lazy"}
                aria-hidden={index !== activeSlide}
              />
            ))}
          </div>
          <div className="home-editorial-hero-shade" />
          <div className="home-editorial-hero-copy">
            <p className="home-editorial-kicker">{slide.eyebrow}</p>
            <h1 key={slide.label}>{slide.title}<span>{slide.highlight}</span></h1>
            <p className="home-editorial-hero-description">{slide.description}</p>
            <Link to="/products" className="home-editorial-button home-editorial-button-light">
              {slide.cta}<StorefrontIcon name="arrow" />
            </Link>
            <div className="home-editorial-hero-foot">
              <span>{String(activeSlide + 1).padStart(2, "0")} / {slide.label}</span>
              <span>01 — 02</span>
            </div>
          </div>
          <div className="home-editorial-hero-controls">
            <button type="button" onClick={() => setActiveSlide((activeSlide - 1 + heroSlides.length) % heroSlides.length)} aria-label="Chiến dịch trước">←</button>
            <div>{heroSlides.map((item, index) => (
              <button key={item.label} type="button" className={index === activeSlide ? "is-active" : ""} onClick={() => setActiveSlide(index)} aria-label={`Xem chiến dịch ${index + 1}`} aria-current={index === activeSlide ? "true" : undefined} />
            ))}</div>
            <button type="button" onClick={() => setActiveSlide((activeSlide + 1) % heroSlides.length)} aria-label="Chiến dịch tiếp theo">→</button>
          </div>
          <span className="home-editorial-hero-mark">ID.</span>
        </section>

        <section className="home-editorial-promise" aria-label="Tinh thần ICONDENIM">
          <p>EVERYDAY WEAR, <strong>EXTRAORDINARY MOMENTS.</strong></p>
          <span>Thiết kế ứng dụng · Phom dáng hiện đại · Tinh thần Enjoy Life</span>
        </section>

        <section className="home-editorial-categories">
          <div className="home-editorial-section-head">
            <div>
              <p className="home-editorial-kicker">01 / FIND YOUR FIT</p>
              <h2>CHỌN GU.<br /><em>CHỌN CHẤT.</em></h2>
            </div>
            <div className="home-editorial-head-aside">
              <p>Mỗi ngày một phong cách. Bắt đầu với những thiết kế bạn yêu thích.</p>
              <Link to="/products" className="home-editorial-text-link">TẤT CẢ DANH MỤC ↗</Link>
            </div>
          </div>
          <div className="home-editorial-category-wrap">
            <button type="button" className="home-editorial-track-arrow" onClick={() => moveCategoryTrack(-1)} aria-label="Danh mục trước">←</button>
            <div className="home-editorial-category-track">
              {categoriesLoading ? <p className="home-state-message">Đang tải danh mục...</p>
                : categoriesError ? <p className="home-state-message" role="alert">{categoriesError}</p>
                : visibleCategories.length === 0 ? <p className="home-state-message">Chưa có danh mục sản phẩm.</p>
                : visibleCategories.map((category, index) => (
                  <Link key={category.id} to={`/products?category=${encodeURIComponent(category.slug)}`} className="home-editorial-category-card">
                    {categoryImageMap[category.slug]
                      ? <img src={categoryImageMap[category.slug]} alt={category.name} loading="lazy" />
                      : <div className="home-editorial-category-fallback">{category.name}</div>}
                    <span className="home-editorial-category-no">0{index + 1}</span>
                    <span className="home-editorial-category-name">{category.name}</span>
                    <span className="home-editorial-category-cta">KHÁM PHÁ ↗</span>
                  </Link>
                ))}
            </div>
            <button type="button" className="home-editorial-track-arrow" onClick={() => moveCategoryTrack(1)} aria-label="Danh mục tiếp theo">→</button>
          </div>
        </section>

        <section className="home-editorial-products">
          <div className="home-editorial-section-head">
            <div>
              <p className="home-editorial-kicker">02 / THE DAILY ROTATION</p>
              <h2>ITEMS TO<br /><em>LIVE IN.</em></h2>
            </div>
            <div className="home-editorial-head-aside">
              <p>Những lựa chọn nổi bật đang sẵn sàng đồng hành cùng bạn.</p>
              <Link to="/products" className="home-editorial-text-link">KHÁM PHÁ CỬA HÀNG ↗</Link>
            </div>
          </div>
          <div className="home-editorial-product-grid">
            {productsLoading ? <p className="home-state-message">Đang tải sản phẩm...</p>
              : productsError ? <p className="home-state-message" role="alert">{productsError}</p>
              : products.length === 0 ? <p className="home-state-message">Hiện chưa có sản phẩm để hiển thị.</p>
              : products.slice(0, 4).map((product, index) => {
                const price = getProductPrice(product);
                return (
                  <article key={product.id} className="home-editorial-product-card">
                    <Link to={`/products/${product.slug}`} className="home-editorial-product-link">
                      <div className="home-editorial-product-photo">
                        <ProductImage product={product} />
                        <span className="home-editorial-product-number">0{index + 1}</span>
                        <span className="home-editorial-product-open">XEM SẢN PHẨM ↗</span>
                      </div>
                      <div className="home-editorial-product-meta">
                        <span>{product.category.name}</span>
                        <span>{price === null ? "Tạm hết hàng" : formatPrice(price)}</span>
                      </div>
                      <h3>{product.name}</h3>
                    </Link>
                  </article>
                );
              })}
          </div>
          <div className="home-editorial-products-bottom">
            <span>GOOD DESIGN. BETTER EVERYDAY.</span>
            <Link to="/products" className="home-editorial-button home-editorial-button-dark">XEM TẤT CẢ SẢN PHẨM ↗</Link>
          </div>
        </section>

        <section className="home-editorial-brand">
          <div className="home-editorial-brand-image">
            <img src="/images/homepage/brand-store.jpg" alt="Không gian cửa hàng ICONDENIM" loading="lazy" />
            <span>ICONDENIM / STORE EXPERIENCE</span>
          </div>
          <div className="home-editorial-brand-copy">
            <p className="home-editorial-kicker">03 / MORE THAN WHAT YOU WEAR</p>
            <h2>ENJOY<br /><em>YOUR LIFE.</em></h2>
            <p>ICONDENIM tin rằng phong cách không chỉ nằm ở những gì bạn mặc, mà còn ở cách bạn tận hưởng cuộc sống. Những thiết kế dễ ứng dụng, thoải mái và hiện đại để bạn tự tin là chính mình.</p>
            <Link to="/products" className="home-editorial-text-link">TÌM CẢM HỨNG MỚI ↗</Link>
            <span className="home-editorial-brand-sign">LIVE YOUR WAY — ICONDENIM</span>
          </div>
        </section>

        <section className="home-editorial-partners">
          <div className="home-editorial-partners-copy">
            <p className="home-editorial-kicker">04 / GROW WITH US</p>
            <h2>CÙNG NHAU<br /><em>ĐI XA HƠN.</em></h2>
            <p>Đồng hành cùng ICONDENIM trong hành trình phát triển kinh doanh và mở rộng kết nối thương hiệu.</p>
            <ul>
              <li><span>01</span> Theo dõi hoạt động kinh doanh trên hệ thống</li>
              <li><span>02</span> Quản lý mạng lưới giới thiệu và hoa hồng</li>
              <li><span>03</span> Cùng thương hiệu phát triển dài lâu</li>
            </ul>
            <Link to="/franchise/login" className="home-editorial-button home-editorial-button-dark">KHU VỰC ĐỐI TÁC ↗</Link>
          </div>
          <div className="home-editorial-partners-art">
            <span className="home-editorial-partners-monogram">ID.</span>
            <span>BUILT ON CONNECTION.<br />GROWTH WITH PURPOSE.</span>
          </div>
        </section>

        <section className="home-editorial-final">
          <p className="home-editorial-kicker">YOUR LIFE. YOUR DENIM. YOUR WAY.</p>
          <h2>READY TO<br /><em>ENJOY LIFE?</em></h2>
          <Link to="/products" className="home-editorial-button home-editorial-button-light">MUA SẮM NGAY ↗</Link>
        </section>
      </main>
    </div>
  );
}

export default HomePage;
