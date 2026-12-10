import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import StorefrontIcon from "../../../components/storefront/StorefrontIcon";
import { getCategories, type ProductCategory } from "../../../services/api/category.api";
import { getProducts, type StorefrontProduct } from "../../../services/api/product.api";
import { API_BASE_URL } from "../../../services/api/api-config";
import "./ProductsPage.css";

type SortOption = "default" | "price-asc" | "price-desc";
const PRODUCTS_PER_PAGE = 6;

function normalizeSearchText(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/Ä‘/g, "d").replace(/Ä/g, "D").toLocaleLowerCase("vi").trim();
}
function formatPrice(price: number): string {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(price);
}
function getProductPrice(product: StorefrontProduct): number | null {
  const prices = product.variants.map((variant) => Number(variant.price)).filter(Number.isFinite);
  return prices.length ? Math.min(...prices) : null;
}
function getCompareAtPrice(product: StorefrontProduct, price: number | null): number | null {
  if (price === null) return null;
  const prices = product.variants.map((variant) => Number(variant.compareAtPrice))
    .filter((value) => Number.isFinite(value) && value > price);
  return prices.length ? Math.min(...prices) : null;
}
function getProductImage(product: StorefrontProduct): string | null {
  const image = product.images.find((item) => item.isPrimary) ?? product.images[0];
  if (!image?.url) return null;
  return /^https?:\/\//i.test(image.url) ? image.url : `${API_BASE_URL}${image.url.startsWith("/") ? "" : "/"}${image.url}`;
}
function getAvailableStock(product: StorefrontProduct): number {
  return product.variants.reduce((total, variant) => {
    const quantity = Number(variant.inventory?.quantity ?? 0);
    const reserved = Number(variant.inventory?.reservedQty ?? 0);
    return total + Math.max(0, quantity - reserved);
  }, 0);
}

function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [products, setProducts] = useState<StorefrontProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchValue, setSearchValue] = useState(searchParams.get("search") ?? "");
  const [page, setPage] = useState(1);
  const [sortOption, setSortOption] = useState<SortOption>("default");

  const selectedCategory = searchParams.get("category") ?? "";
  const saleOnly = searchParams.get("sale") === "true";
  const searchKeyword = (searchParams.get("search") ?? "").trim().toLocaleLowerCase("vi");

  useEffect(() => setSearchValue(searchParams.get("search") ?? ""), [searchParams]);

  useEffect(() => {
    let cancelled = false;
    async function loadData() {
      setLoading(true);
      setError("");
      try {
        const [categoryData, productData] = await Promise.all([getCategories(), getProducts()]);
        if (!cancelled) {
          setCategories(categoryData);
          setProducts(productData);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Không thể tải dữ liệu sản phẩm.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadData();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => setPage(1), [selectedCategory, saleOnly, searchKeyword, sortOption]);

  const filteredProducts = useMemo(() => {
    const result = products.filter((product) => {
      if (selectedCategory && product.category.slug !== selectedCategory) return false;
      const price = getProductPrice(product);
      if (saleOnly && getCompareAtPrice(product, price) === null) return false;
      if (searchKeyword) {
        const terms = normalizeSearchText(searchKeyword).split(/\s+/).filter(Boolean);
        const productText = normalizeSearchText([product.name, product.slug, product.description ?? "", product.category.name].join(" "));
        const matchesProduct = terms.every((term) => productText.includes(term));
        const matchesVariant = product.variants.some((variant) => {
          const variantText = normalizeSearchText([variant.name ?? "", variant.sku].join(" "));
          return terms.every((term) => productText.includes(term) || variantText.includes(term));
        });
        if (!matchesProduct && !matchesVariant) return false;
      }
      return true;
    });
    if (sortOption === "price-asc") result.sort((a, b) => (getProductPrice(a) ?? Infinity) - (getProductPrice(b) ?? Infinity));
    if (sortOption === "price-desc") result.sort((a, b) => (getProductPrice(b) ?? -Infinity) - (getProductPrice(a) ?? -Infinity));
    return result;
  }, [products, selectedCategory, saleOnly, searchKeyword, sortOption]);

  const totalPages = Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE);
  const paginatedProducts = useMemo(() => {
    const start = (page - 1) * PRODUCTS_PER_PAGE;
    return filteredProducts.slice(start, start + PRODUCTS_PER_PAGE);
  }, [filteredProducts, page]);
  const selectedCategoryData = categories.find((category) => category.slug === selectedCategory);
  const hasUnrecognizedCategory = Boolean(selectedCategory) && !selectedCategoryData;

  function updateFilter(key: "category" | "sale", value: string) {
    const next = new URLSearchParams(searchParams);
    if (!value) next.delete(key);
    else next.set(key, value);

    // Changing category starts a fresh category browse instead of retaining an old keyword.
    if (key === "category") {
      next.delete("search");
      setSearchValue("");
    }

    setSearchParams(next);
  }
  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams(searchParams);
    const keyword = searchValue.trim();
    if (keyword) next.set("search", keyword);
    else next.delete("search");
    setSearchParams(next);
  }
  function clearFilters() {
    setSearchValue("");
    setSortOption("default");
    setSearchParams({});
  }

  return (
    <div className="products-page">
      <main>
        <section className="products-intro">
          <div className="products-intro-inner">
            <div className="products-breadcrumb"><Link to="/">TRANG CHỦ</Link><span>/</span><span>SẢN PHẨM</span></div>
            <div className="products-intro-copy">
              <p className="products-eyebrow"><span /> ICONDENIM / EVERYDAY COLLECTION</p>
              <h1>{selectedCategoryData ? selectedCategoryData.name.toLocaleUpperCase("vi") : saleOnly ? "THE SALE EDIT" : "ĐỊNH HÌNH PHONG CÁCH."}</h1>
              <p className="products-intro-description">Những thiết kế dành cho nhịp sống hiện đại. Chọn chất liệu, phom dáng và dấu ấn riêng của bạn.</p>
              <div className="products-intro-meta"><span>DESIGNED FOR EVERYDAY</span><span className="products-intro-line" /><span>{products.length.toString().padStart(2, "0")}+ DESIGNS</span></div>
            </div>
            <div className="products-intro-mark" aria-hidden="true"><span>ICON</span><strong>DENIM</strong><small>YOUR EVERYDAY STYLE</small></div>
          </div>
        </section>

        <section className="products-content">
          <div className="products-section-heading">
            <div><p className="products-section-kicker">THE COLLECTION</p><h2>Khám phá sản phẩm</h2></div>
            <p className="products-section-note">Tìm thấy lựa chọn phù hợp với bạn.</p>
          </div>

          <div className="products-discovery-bar">
            <div className="products-category-filters" aria-label="Lọc danh mục">
              <button type="button" className={`products-filter-chip ${!selectedCategory ? "is-active" : ""}`} onClick={() => updateFilter("category", "")}>Tất cả</button>
              {categories.map((category) => (
                <button key={category.id} type="button" className={`products-filter-chip ${selectedCategory === category.slug ? "is-active" : ""}`} onClick={() => updateFilter("category", category.slug)}>{category.name}</button>
              ))}
              <button type="button" className={`products-filter-chip products-sale-filter ${saleOnly ? "is-active" : ""}`} onClick={() => updateFilter("sale", saleOnly ? "" : "true")}>Ưu đãi <span>↗</span></button>
            </div>
            <label className="products-sort"><span>SẮP XẾP</span><select value={sortOption} onChange={(event) => setSortOption(event.target.value as SortOption)}><option value="default">Mặc định</option><option value="price-asc">Giá tăng dần</option><option value="price-desc">Giá giảm dần</option></select></label>
          </div>

          <div className="products-search-row">
            <form className="products-search-form" onSubmit={handleSearchSubmit}>
              <StorefrontIcon name="search" />
              <input type="text" value={searchValue} onChange={(event) => setSearchValue(event.target.value)} placeholder="Tìm tên, mã hoặc kiểu dáng sản phẩm..." aria-label="Tìm kiếm sản phẩm" />
              {searchValue && <button className="products-search-clear" type="button" onClick={() => setSearchValue("")} aria-label="Xóa từ khóa">×</button>}
              <button className="products-search-submit" type="submit">Tìm kiếm <span>↗</span></button>
            </form>
            <p className="products-result-count">{loading ? "ĐANG TẢI..." : `${filteredProducts.length} SẢN PHẨM`}</p>
          </div>

          {hasUnrecognizedCategory && <p className="products-notice">Danh mục này chưa có trong dữ liệu hiện tại. Vui lòng chọn danh mục khác.</p>}
          {loading && <div className="products-state"><div className="products-loading-spinner" /><p>Đang chuẩn bị bộ sưu tập...</p></div>}
          {!loading && error && <div className="products-state products-state-error"><h2>KHÔNG THỂ TẢI SẢN PHẨM</h2><p>{error}</p><button type="button" onClick={() => window.location.reload()}>Thử lại</button></div>}
          {!loading && !error && filteredProducts.length === 0 && <div className="products-state"><h2>Chưa tìm thấy sản phẩm</h2><p>Thử từ khóa khác hoặc thay đổi bộ lọc để khám phá thêm.</p><button type="button" onClick={clearFilters}>Xem tất cả sản phẩm</button></div>}

          {!loading && !error && filteredProducts.length > 0 && <>
            <div className="products-result-heading">
              <p>ĐANG HIỂN THỊ <strong>{(page - 1) * PRODUCTS_PER_PAGE + 1}–{Math.min(page * PRODUCTS_PER_PAGE, filteredProducts.length)}</strong> / {filteredProducts.length}</p>
              {(selectedCategory || saleOnly || searchKeyword) && <button type="button" className="products-clear-filters" onClick={clearFilters}>Xóa bộ lọc <span>×</span></button>}
            </div>
            <div className="products-grid">
              {paginatedProducts.map((product, index) => {
                const price = getProductPrice(product);
                const compareAtPrice = getCompareAtPrice(product, price);
                const imageUrl = getProductImage(product);
                const stock = getAvailableStock(product);
                const variantNames = [...new Set(product.variants.map((variant) => variant.name).filter((name): name is string => Boolean(name)))].slice(0, 3);
                const discount = compareAtPrice !== null && price !== null ? Math.round(((compareAtPrice - price) / compareAtPrice) * 100) : 0;
                return (
                  <article key={product.id} className="products-card" style={{ animationDelay: `${index * 45}ms` }}>
                    <Link to={`/products/${product.slug}`} className="products-card-link" aria-label={`Xem chi tiết ${product.name}`}>
                      <div className="products-card-image">
                        {imageUrl ? <img src={imageUrl} alt={product.name} loading="lazy" /> : <div className="products-image-placeholder"><span>ICON</span><strong>DENIM</strong><small>YOUR EVERYDAY STYLE</small></div>}
                        <div className="products-image-topline"><span>{product.category.name}</span>{discount > 0 && <span className="products-sale-badge">-{discount}%</span>}</div>
                        <div className="products-hover-panel">
                          <div className="products-hover-top"><span>QUICK VIEW</span><span>{stock > 0 ? "● CÒN HÀNG" : "○ TẠM HẾT HÀNG"}</span></div>
                          <h3>{product.name}</h3>
                          {product.description && <p className="products-hover-description">{product.description}</p>}
                          <div className="products-hover-variants">
                            {variantNames.length > 0 ? variantNames.map((name) => <span key={name}>{name}</span>) : <span>{product.variants.length} phân loại</span>}
                            {product.variants.length > variantNames.length && <span>+{product.variants.length - variantNames.length}</span>}
                          </div>
                          <div className="products-hover-bottom"><strong>{price !== null ? formatPrice(price) : "Liên hệ"}</strong><span>XEM CHI TIẾT <b>↗</b></span></div>
                        </div>
                        <span className="products-card-open" aria-hidden="true">↗</span>
                      </div>
                      <div className="products-card-info">
                        <div className="products-card-title-row"><p className="products-card-category">{product.category.name}</p><span className={stock > 0 ? "products-stock is-available" : "products-stock"}>{stock > 0 ? "Còn hàng" : "Hết hàng"}</span></div>
                        <h2>{product.name}</h2>
                        <div className="products-card-prices"><span className="products-card-price">{price !== null ? formatPrice(price) : "Liên hệ"}</span>{compareAtPrice !== null && <span className="products-card-compare-price">{formatPrice(compareAtPrice)}</span>}</div>
                      </div>
                    </Link>
                  </article>
                );
              })}
            </div>
            {totalPages > 1 && <nav className="products-pagination" aria-label="Phân trang sản phẩm">
              <button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)} aria-label="Trang trước">←</button>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => <button key={pageNumber} type="button" className={pageNumber === page ? "is-active" : ""} aria-current={pageNumber === page ? "page" : undefined} onClick={() => setPage(pageNumber)}>{pageNumber.toString().padStart(2, "0")}</button>)}
              <button type="button" disabled={page === totalPages} onClick={() => setPage((current) => current + 1)} aria-label="Trang tiếp theo">→</button>
            </nav>}
          </>}
        </section>
      </main>
    </div>
  );
}
export default ProductsPage;
