import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getProducts, type StorefrontProduct } from "../services/api/product.api";
import { getCategories, type ProductCategory } from "../services/api/category.api";
import { API_BASE_URL } from "../services/api/api-config";
import "./HomePage.css";
import "./HomePageLanding.css";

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

const campaignStories = [
  {
    number: "01",
    eyebrow: "DENIM / CAMPAIGN",
    title: "Chất riêng\ntrong từng chuyển động.",
    image: "/images/homepage/denim-campaign-01.jpg",
    alt: "Chiến dịch thời trang denim ICONDENIM",
    link: "/products",
    linkText: "KHÁM PHÁ SẢN PHẨM",
  },
  {
    number: "02",
    eyebrow: "EVERYDAY / CAMPAIGN",
    title: "Mỗi ngày\nmột phiên bản mới.",
    image: "/images/homepage/denim-campaign-02.jpg",
    alt: "Bộ ảnh chiến dịch thời trang ICONDENIM",
    link: "/products",
    linkText: "TÌM PHONG CÁCH CỦA BẠN",
  },
];

const lookbookImages = [
  { src: "/images/homepage/lookbook-01.jpg", alt: "Lookbook ICONDENIM - phong cách thường ngày", label: "THE EVERYDAY ICON" },
  { src: "/images/homepage/lookbook-02.jpg", alt: "Lookbook ICONDENIM - cảm hứng denim", label: "DENIM STATE OF MIND" },
  { src: "/images/homepage/lookbook-03.jpg", alt: "Lookbook ICONDENIM - phong cách cá tính", label: "OWN YOUR MOMENT" },
];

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
      <div className="landing-product-placeholder" role="img" aria-label={`Sản phẩm ${product.name} chưa có hình ảnh`}>
        <span>ICONDENIM</span>
        <span>YOUR EVERYDAY STYLE</span>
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

  const visibleCategories = categories.filter((category) => !hiddenCategorySlugs.has(category.slug));

  return (
    <div className="home-page landing-page">
      <main>
        <section className="landing-hero" aria-label="Giới thiệu ICONDENIM">
          <div className="landing-hero-copy">
            <p>ICONDENIM / ENJOY LIFE</p>
            <h1>MẶC CHẤT.<br /><em>SỐNG TRỌN.</em></h1>
            <p>Không chỉ là trang phục. Đó là cách bạn tự tin thể hiện chất riêng trong mọi khoảnh khắc.</p>
            <Link to="/products">KHÁM PHÁ BỘ SƯU TẬP <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="landing-hero-visual">
            <img src="/images/homepage/hero-desktop-01.jpg" alt="Chiến dịch chủ đạo ICONDENIM" fetchPriority="high" />
            <div className="landing-hero-secondary">
              <img src="/images/homepage/hero-desktop-02.jpg" alt="Phong cách thời trang ICONDENIM" />
              <span>YOUR STYLE. YOUR STORY.</span>
            </div>
            <span className="landing-hero-index">01 — 02 / THE NEW EVERYDAY</span>
          </div>
        </section>

        <section className="landing-intro">
          <p>ICONDENIM — EVERYDAY WEAR, EVERYDAY ICON.</p>
          <h2>Phong cách không cần khuôn mẫu.<br /><em>Chỉ cần là chính bạn.</em></h2>
        </section>

        <section className="landing-categories" aria-labelledby="landing-categories-title">
          <header>
            <div><p>EXPLORE YOUR STYLE / 01</p><h2 id="landing-categories-title">CHỌN DANH MỤC</h2></div>
            <Link to="/products">XEM TẤT CẢ ↗</Link>
          </header>
          {categoriesLoading ? <p role="status">Đang tải danh mục...</p>
            : categoriesError ? <p role="alert">{categoriesError}</p>
            : visibleCategories.length === 0 ? <p>Chưa có danh mục sản phẩm.</p>
            : <div className="landing-category-grid">
              {visibleCategories.map((category, index) => (
                <Link key={category.id} to={`/products?category=${encodeURIComponent(category.slug)}`}>
                  {categoryImageMap[category.slug]
                    ? <img src={categoryImageMap[category.slug]} alt={category.name} loading="lazy" />
                    : <span>{category.name}</span>}
                  <span>{String(index + 1).padStart(2, "0")} / {category.name} ↗</span>
                </Link>
              ))}
            </div>}
        </section>

        <section className="landing-products" aria-labelledby="landing-products-title">
          <header>
            <div><p>THE DAILY ROTATION / 02</p><h2 id="landing-products-title">ITEMS TO LIVE IN.</h2></div>
            <p>Những thiết kế nổi bật cho tủ đồ mỗi ngày.</p>
          </header>
          {productsLoading ? <p role="status">Đang tải sản phẩm...</p>
            : productsError ? <p role="alert">{productsError}</p>
            : products.length === 0 ? <p>Hiện chưa có sản phẩm để hiển thị.</p>
            : <div className="landing-product-grid">
              {products.slice(0, 4).map((product, index) => {
                const price = getProductPrice(product);
                return (
                  <article key={product.id}>
                    <Link to={`/products/${product.slug}`}>
                      <div className="landing-product-image"><ProductImage product={product} /><span>0{index + 1}</span></div>
                      <p><span>{product.category.name}</span><span>{price === null ? "Tạm hết hàng" : formatPrice(price)}</span></p>
                      <h3>{product.name}</h3>
                    </Link>
                  </article>
                );
              })}
            </div>}
          <Link to="/products">KHÁM PHÁ TOÀN BỘ SẢN PHẨM ↗</Link>
        </section>

        <section className="landing-campaigns" aria-label="Chiến dịch thời trang">
          {campaignStories.map((story) => (
            <article key={story.number}>
              <img src={story.image} alt={story.alt} loading="lazy" />
              <div><p>{story.eyebrow} / {story.number}</p><h2>{story.title.split("\n").map((line) => <span key={line}>{line}<br /></span>)}</h2><Link to={story.link}>{story.linkText} ↗</Link></div>
            </article>
          ))}
        </section>

        <section className="landing-lookbook" aria-labelledby="landing-lookbook-title">
          <header><div><p>VISUAL DIARY / 03</p><h2 id="landing-lookbook-title">THE ICONDENIM LOOKBOOK</h2></div><p>Những khoảnh khắc, những cá tính, một tinh thần tự do.</p></header>
          <div className="landing-lookbook-grid">
            {lookbookImages.map((item, index) => (
              <figure key={item.src}><img src={item.src} alt={item.alt} loading="lazy" /><figcaption><span>0{index + 1}</span>{item.label}</figcaption></figure>
            ))}
          </div>
        </section>

        <section className="landing-brand">
          <img src="/images/homepage/brand-store.jpg" alt="Không gian cửa hàng ICONDENIM" loading="lazy" />
          <div><p>MORE THAN WHAT YOU WEAR / 04</p><h2>ENJOY<br /><em>YOUR LIFE.</em></h2><p>Những thiết kế hiện đại, dễ ứng dụng, đồng hành cùng bạn sống trọn từng khoảnh khắc.</p><Link to="/products">TÌM CẢM HỨNG MỚI ↗</Link></div>
        </section>

        <section className="landing-partners">
          <div><p>GROW WITH US / 05</p><h2>CÙNG ICONDENIM<br /><em>ĐI XA HƠN.</em></h2><p>Đồng hành cùng thương hiệu trong hành trình phát triển kinh doanh và mở rộng kết nối.</p><Link to="/franchise/login">KHU VỰC ĐỐI TÁC ↗</Link></div>
          <img src="/images/homepage/denim-campaign-02.jpg" alt="Tinh thần kết nối cùng ICONDENIM" loading="lazy" />
        </section>

        <section className="landing-final">
          <p>YOUR LIFE. YOUR DENIM. YOUR WAY.</p><h2>READY TO<br /><em>ENJOY LIFE?</em></h2><Link to="/products">MUA SẮM NGAY ↗</Link>
        </section>
      </main>
    </div>
  );
}

export default HomePage;
