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
        <span>EVERYDAY ESSENTIALS</span>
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
        <section className="premium-hero" aria-label="Bộ sưu tập ICONDENIM">
          <img className="premium-hero-image" src="/images/homepage/hero-desktop-01.jpg" alt="Bộ sưu tập thời trang ICONDENIM" fetchPriority="high" />
          <div className="premium-hero-shade" />
          <div className="premium-hero-content">
            <p className="premium-kicker">ICONDENIM · THE SIGNATURE COLLECTION</p>
            <h1>Elevate your<br /><em>everyday.</em></h1>
            <p>Những thiết kế hiện đại, chỉn chu trong từng chi tiết — dành cho phong cách mang dấu ấn riêng.</p>
            <Link className="premium-button premium-button-light" to="/products">KHÁM PHÁ BỘ SƯU TẬP <span>↗</span></Link>
          </div>
          <div className="premium-hero-foot"><span>01 / 03</span><span>DESIGNED FOR EVERYDAY LIVING</span></div>
          <div className="premium-hero-side"><span>NEW SEASON</span><span>EST. ICONDENIM</span></div>
        </section>

        <section className="premium-service-rail" aria-label="Dịch vụ ICONDENIM">
          <div><span className="premium-service-mark">✳</span><p><strong>SELECTED QUALITY</strong><span>Chất liệu được tuyển chọn</span></p></div>
          <div><span className="premium-service-mark">↗</span><p><strong>EVERYDAY DESIGN</strong><span>Thiết kế cho nhịp sống hiện đại</span></p></div>
          <div><span className="premium-service-mark">◇</span><p><strong>YOUR OWN IDENTITY</strong><span>Tự tin thể hiện chất riêng</span></p></div>
        </section>

        <section className="premium-categories" aria-labelledby="premium-categories-title">
          <div className="premium-section-heading">
            <div><p className="premium-kicker">DISCOVER YOUR STYLE · 01</p><h2 id="premium-categories-title">The wardrobe edit<span>.</span></h2></div>
            <Link className="premium-text-link" to="/products">TẤT CẢ DANH MỤC <span>↗</span></Link>
          </div>
          {categoriesLoading ? <p className="premium-state" role="status">Đang tải danh mục...</p>
            : categoriesError ? <p className="premium-state" role="alert">{categoriesError}</p>
            : visibleCategories.length === 0 ? <p className="premium-state">Chưa có danh mục sản phẩm.</p>
            : <div className="premium-category-grid">
              {visibleCategories.slice(0, 8).map((category, index) => (
                <Link className="premium-category-card" key={category.id} to={`/products?category=${encodeURIComponent(category.slug)}`}>
                  {categoryImageMap[category.slug]
                    ? <img src={categoryImageMap[category.slug]} alt={category.name} loading="lazy" />
                    : <span className="premium-category-fallback">{category.name}</span>}
                  <span className="premium-category-overlay"><small>0{index + 1}</small><strong>{category.name}</strong><i>↗</i></span>
                </Link>
              ))}
            </div>}
        </section>

        <section className="premium-products" aria-labelledby="premium-products-title">
          <div className="premium-section-heading">
            <div><p className="premium-kicker">CURATED FOR YOU · 02</p><h2 id="premium-products-title">Considered essentials<span>.</span></h2></div>
            <p className="premium-section-note">Những lựa chọn nổi bật để hoàn thiện phong cách mỗi ngày.</p>
          </div>
          {productsLoading ? <p className="premium-state" role="status">Đang tải sản phẩm...</p>
            : productsError ? <p className="premium-state" role="alert">{productsError}</p>
            : products.length === 0 ? <p className="premium-state">Hiện chưa có sản phẩm để hiển thị.</p>
            : <div className="premium-product-grid">
              {products.slice(0, 4).map((product, index) => {
                const price = getProductPrice(product);
                return (
                  <article className="premium-product-card" key={product.id}>
                    <Link to={`/products/${product.slug}`}>
                      <div className="premium-product-media"><ProductImage product={product} /><span className="premium-product-number">0{index + 1}</span><span className="premium-product-view">XEM CHI TIẾT ↗</span></div>
                      <div className="premium-product-meta"><span>{product.category.name}</span><span>{price === null ? "Tạm hết hàng" : formatPrice(price)}</span></div>
                      <h3>{product.name}</h3>
                    </Link>
                  </article>
                );
              })}
            </div>}
          <div className="premium-products-footer"><span>THE ICONDENIM SELECTION</span><Link className="premium-button" to="/products">XEM TẤT CẢ SẢN PHẨM <span>↗</span></Link></div>
        </section>

        <section className="premium-story">
          <div className="premium-story-image"><img src="/images/homepage/denim-campaign-01.jpg" alt="Chiến dịch denim ICONDENIM" loading="lazy" /><span>THE DENIM CHAPTER · 2026</span></div>
          <div className="premium-story-copy"><p className="premium-kicker">A DIFFERENT POINT OF VIEW · 03</p><h2>Không chạy theo<br />khuôn mẫu<span>.</span><br /><em>Định hình dấu ấn.</em></h2><p>Phong cách được tạo nên từ những lựa chọn có chủ đích. ICONDENIM đồng hành cùng bạn bằng các thiết kế dễ ứng dụng, hiện đại và giàu cá tính.</p><Link className="premium-text-link" to="/products">TÌM CẢM HỨNG CỦA BẠN <span>↗</span></Link></div>
        </section>

        <section className="premium-lookbook" aria-labelledby="premium-lookbook-title">
          <div className="premium-section-heading"><div><p className="premium-kicker">STYLE NOTES · 04</p><h2 id="premium-lookbook-title">Worn your way<span>.</span></h2></div><p className="premium-section-note">Một tinh thần. Nhiều cách thể hiện.</p></div>
          <div className="premium-lookbook-grid">
            <figure><img src="/images/homepage/lookbook-01.jpg" alt="Phong cách ICONDENIM thường ngày" loading="lazy" /><figcaption>01 / THE EVERYDAY ICON</figcaption></figure>
            <figure><img src="/images/homepage/lookbook-02.jpg" alt="Cảm hứng denim ICONDENIM" loading="lazy" /><figcaption>02 / DENIM STATE OF MIND</figcaption></figure>
            <figure><img src="/images/homepage/lookbook-03.jpg" alt="Phong cách cá tính ICONDENIM" loading="lazy" /><figcaption>03 / OWN YOUR MOMENT</figcaption></figure>
          </div>
        </section>

        <section className="premium-brand">
          <img src="/images/homepage/brand-store.jpg" alt="Không gian cửa hàng ICONDENIM" loading="lazy" />
          <div><p className="premium-kicker">MORE THAN WHAT YOU WEAR · 05</p><h2>Enjoy life.<br /><em>In your own way.</em></h2><p>Không chỉ là trang phục — đó là cảm giác tự tin khi được là chính mình, trong mọi khoảnh khắc.</p><Link className="premium-button premium-button-light" to="/products">KHÁM PHÁ ICONDENIM <span>↗</span></Link></div>
        </section>

        <section className="premium-partner">
          <div><p className="premium-kicker">GROW WITH ICONDENIM</p><h2>Build something<br /><em>distinctive.</em></h2><p>Đồng hành cùng ICONDENIM trong hành trình phát triển kinh doanh và mở rộng kết nối.</p><Link className="premium-text-link" to="/franchise/login">KHÁM PHÁ CƠ HỘI ĐỐI TÁC <span>↗</span></Link></div>
          <img src="/images/homepage/denim-campaign-02.jpg" alt="Tinh thần thương hiệu ICONDENIM" loading="lazy" />
        </section>

        <section className="premium-final">
          <p className="premium-kicker">YOUR STYLE. YOUR SIGNATURE.</p><h2>Make it<br /><em>iconic.</em></h2><Link className="premium-button premium-button-light" to="/products">BẮT ĐẦU MUA SẮM <span>↗</span></Link>
        </section>
      </main>
    </div>
  );
}

export default HomePage;
