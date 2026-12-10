
import {
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  getProductBySlug,
  getProducts,
  type StorefrontProduct,
  type ProductVariant,
} from "../../services/api/product.api";
import { getAccessToken, getAuthRole } from "../../utils/auth";
import { getMemberProfile } from "../../services/api/auth.api";
import { addMemberCartItem } from "../../services/api/member-cart.api";

import "./ProductDetailPage.css";

import { API_BASE_URL } from "../../services/api/api-config";

function formatPrice(price: string | number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(Number(price));
}

function getImageColor(url: string): string {
  const match = url.match(/#color=([^&]+)/);
  if (!match) return "";
  try { return decodeURIComponent(match[1]); } catch { return match[1]; }
}

function getImageUrl(url: string): string {
  const cleanUrl = url.split("#")[0];
  if (cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://")) return cleanUrl;
  return `${API_BASE_URL}${cleanUrl.startsWith("/") ? "" : "/"}${cleanUrl}`;
}

function getColorSwatchBackground(color: string): string {
  const value = color.toLocaleLowerCase("vi-VN");
  if (value.includes("sọc") || value.includes("kẻ")) {
    const tones = [value.includes("xanh") ? "#607c83" : "#77716a", value.includes("be") ? "#d7c7a7" : "#f1eee7", value.includes("đen") ? "#292929" : "#a6a39b"];
    return `linear-gradient(135deg, ${tones[0]} 0 34%, ${tones[1]} 34% 67%, ${tones[2]} 67% 100%)`;
  }
  if (value.includes("trắng") || value.includes("white")) return "#f7f6f2";
  if (value.includes("đen") || value.includes("black")) return "#242424";
  if (value.includes("be") || value.includes("kem") || value.includes("cream")) return "#d9c9aa";
  if (value.includes("xám") || value.includes("ghi") || value.includes("grey")) return "#969795";
  if (value.includes("navy")) return "#26374b";
  if (value.includes("xanh")) return "#5d8190";
  if (value.includes("đỏ") || value.includes("red")) return "#a33c36";
  if (value.includes("nâu") || value.includes("brown")) return "#79563e";
  if (value.includes("vàng") || value.includes("yellow")) return "#d8b94f";
  if (value.includes("hồng") || value.includes("pink")) return "#d9a6ad";
  return "linear-gradient(135deg, #d8d4ca, #8c8981)";
}

function getAvailableQuantity(
  variant: ProductVariant,
): number {
  if (!variant.inventory) {
    return 0;
  }

  return Math.max(
    0,
    variant.inventory.quantity -
    variant.inventory.reservedQty,
  );
}


const PRODUCT_SIZES = ["XXXS", "XXS", "XXXL", "3XL", "XXL", "2XL", "XL", "XS", "S", "M", "L", "4XL", "5XL"];

function parseProductVariantName(variant: ProductVariant) {
  const value = (variant.name ?? "").trim();
  if (!value) return { color: "", size: "" };
  const match = value.match(/^(.*?)\s*[-–—]\s*(XXXS|XXS|XXXL|3XL|XXL|2XL|XL|XS|S|M|L|4XL|5XL)$/i);
  if (match) return { color: match[1].trim(), size: match[2].toUpperCase() };
  if (PRODUCT_SIZES.includes(value.toUpperCase())) return { color: "", size: value.toUpperCase() };
  return { color: value, size: "" };
}

function getVariantLabel(
  variant: ProductVariant,
): string {
  return variant.name?.trim() || variant.sku;
}

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const [product, setProduct] =
    useState<StorefrontProduct | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<StorefrontProduct[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [zoomImage, setZoomImage] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] =
    useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [cartMessage, setCartMessage] = useState("");
  const [cartMessageType, setCartMessageType] =
    useState<"success" | "error">("success");

  useEffect(() => {
    let cancelled = false;

    async function loadProduct() {
      if (!slug) {
        setProduct(null);
        setError("Không tìm thấy đường dẫn sản phẩm.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setProduct(null);
      setSelectedVariantId("");
      setSelectedColor("");
      setSelectedSize("");
      setSelectedImageIndex(0);
      setShowSizeGuide(false);
      setRelatedProducts([]);
      setCartMessage("");

      try {
        const result = await getProductBySlug(slug);

        if (cancelled) {
          return;
        }

        setProduct(result);
        void getProducts().then((items) => {
          if (cancelled) return;

          const candidates = items
            .filter((item) => item.id !== result.id)
            .map((item) => ({
              item,
              availableVariants: item.variants.filter(
                (variant) => getAvailableQuantity(variant) > 0,
              ),
              sameCategory: item.categoryId === result.categoryId,
            }))
            .filter((candidate) => candidate.availableVariants.length > 0)
            .sort((a, b) => {
              if (a.sameCategory !== b.sameCategory) return a.sameCategory ? -1 : 1;
              return b.availableVariants.length - a.availableVariants.length;
            })
            .slice(0, 4)
            .map((candidate) => candidate.item);

          setRelatedProducts(candidates);
        }).catch(() => {
          if (!cancelled) setRelatedProducts([]);
        });

        const firstAvailableVariant =
          result.variants.find(
            (variant) => getAvailableQuantity(variant) > 0,
          );

        const initialVariant = firstAvailableVariant ?? result.variants[0];
        setSelectedVariantId(initialVariant?.id ?? "");
        const initialOptions = initialVariant ? parseProductVariantName(initialVariant) : { color: "", size: "" };
        setSelectedColor(initialOptions.color);
        setSelectedSize(initialOptions.size);
      } catch {
        if (!cancelled) {
          setError(
            "Không thể tải thông tin sản phẩm. Vui lòng thử lại.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProduct();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const parsedVariants = useMemo(
    () => (product?.variants ?? []).map((variant) => ({
      variant,
      ...parseProductVariantName(variant),
    })),
    [product],
  );

  const colorOptions = useMemo(
    () => [...new Set(parsedVariants.map((item) => item.color).filter(Boolean))],
    [parsedVariants],
  );

  const sizeOptions = useMemo(
    () => [...new Set(parsedVariants.map((item) => item.size).filter(Boolean))]
      .sort((a, b) => PRODUCT_SIZES.indexOf(a) - PRODUCT_SIZES.indexOf(b)),
    [parsedVariants],
  );

  const selectedVariant = useMemo(() => {
    const match = parsedVariants.find((item) =>
      (!colorOptions.length || item.color === selectedColor) &&
      (!sizeOptions.length || item.size === selectedSize)
    );
    return product?.variants.find((variant) => variant.id === selectedVariantId) ?? match?.variant ?? null;
  }, [parsedVariants, colorOptions.length, sizeOptions.length, selectedColor, selectedSize, product, selectedVariantId]);

  // Luôn hiển thị toàn bộ ảnh; chọn màu chỉ điều hướng tới ảnh đầu tiên
  // được gán cho màu đó, không lọc hoặc ẩn các ảnh màu khác.
  const images = useMemo(() => {
    if (!product) return [];
    return [...product.images].sort((a, b) => {
      if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
      return a.sortOrder - b.sortOrder;
    });
  }, [product]);

  const availableQuantity = selectedVariant
    ? getAvailableQuantity(selectedVariant)
    : 0;

  const price = selectedVariant
    ? Number(selectedVariant.price)
    : null;

  const compareAtPrice = selectedVariant?.compareAtPrice
    ? Number(selectedVariant.compareAtPrice)
    : null;

  const hasDiscount =
    price !== null &&
    compareAtPrice !== null &&
    compareAtPrice > price;

  const discountPercent = hasDiscount
    ? Math.round(
      ((compareAtPrice! - price!) / compareAtPrice!) * 100,
    )
    : 0;

  async function handleAddToCart() {
    if (isAddingToCart) {
      return;
    }

    if (!selectedVariant || availableQuantity <= 0) {
      return;
    }

    const role = (["MEMBER", "FRANCHISE", "ADMIN", "SUPER_ADMIN"] as const)
      .find((candidate) => getAccessToken(candidate) && getAuthRole(candidate) === candidate);

    if (!role) {
      navigate("/login", {
        state: { from: window.location.pathname },
      });
      return;
    }

    if (role !== "MEMBER") {
      setCartMessageType("error");
      setCartMessage(
        "Chỉ tài khoản thành viên mới có thể mua hàng.",
      );
      return;
    }

    setIsAddingToCart(true);
    setCartMessage("");

    try {
      const profile = await getMemberProfile();

      const memberAccount = profile.accounts.find(
        (account) => account.platform === "MEMBER",
      );

      if (!memberAccount) {
        throw new Error(
          "Không tìm thấy tài khoản thành viên.",
        );
      }

      await addMemberCartItem(memberAccount.id, {
        variantId: selectedVariant.id,
        quantity: 1,
      });

      setCartMessageType("success");
      setCartMessage("Đã thêm sản phẩm vào giỏ hàng.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "";

      if (message === "AUTHORIZATION_REQUIRED") {
        navigate("/login", {
          state: { from: window.location.pathname },
        });
        return;
      }

      setCartMessageType("error");

      if (message === "INVALID_CART_ITEM_QUANTITY") {
        setCartMessage(
          "Số lượng sản phẩm không hợp lệ. Vui lòng thử lại.",
        );
      } else if (message === "PRODUCT_VARIANT_NOT_ACTIVE") {
        setCartMessage(
          "Phiên bản sản phẩm hiện không còn khả dụng.",
        );
      } else if (message === "PRODUCT_NOT_ACTIVE") {
        setCartMessage(
          "Sản phẩm hiện không còn được kinh doanh.",
        );
      } else if (message === "ACCOUNT_NOT_ACTIVE") {
        setCartMessage(
          "Tài khoản thành viên hiện không hoạt động.",
        );
      } else if (message === "MEMBER_ACCOUNT_REQUIRED") {
        setCartMessage(
          "Tài khoản hiện tại không thể sử dụng giỏ hàng thành viên.",
        );
      } else {
        setCartMessage(
          message ||
          "Không thể thêm sản phẩm vào giỏ hàng. Vui lòng thử lại.",
        );
      }
    } finally {
      setIsAddingToCart(false);
    }
  }

  return (
    <div className="product-detail-page">


      <main className="product-detail-main">
        <div className="product-detail-breadcrumb">
          <Link to="/">Trang chủ</Link>
          <span>/</span>
          <Link to="/products">Sản phẩm</Link>

          {product && (
            <>
              <span>/</span>
              <span className="product-detail-breadcrumb-current">
                {product.name}
              </span>
            </>
          )}
        </div>

        {loading && (
          <div
            className="product-detail-state"
            role="status"
          >
            <span className="product-detail-spinner" />
            <p>Đang tải thông tin sản phẩm...</p>
          </div>
        )}

        {!loading && error && (
          <div className="product-detail-state">
            <h2>Không thể hiển thị sản phẩm</h2>
            <p>{error}</p>

            <Link
              className="product-detail-back-button"
              to="/products"
            >
              Quay lại danh sách sản phẩm
            </Link>
          </div>
        )}

        {!loading && !error && product && (
          <div className="product-detail-layout">
            <section
              className="product-detail-gallery"
              aria-label="Hình ảnh sản phẩm"
            >
              <div className="product-detail-main-image">
                {images.length > 0 ? (
                  <>
                    <button type="button" className="product-detail-zoom-trigger"
                      onClick={() => setZoomImage(true)} aria-label="Phóng to hình ảnh">
                      <span>Phóng to</span>
                    </button>
                    <img
                      src={getImageUrl(images[Math.min(selectedImageIndex, images.length - 1)].url)}
                      alt={product.name}
                      onClick={() => setZoomImage(true)}
                    />
                  </>
                ) : (
                  <div className="product-detail-image-placeholder">
                    <span>ICON DENIM</span>
                    <p>Hình ảnh sản phẩm đang được cập nhật</p>
                  </div>
                )}

                {hasDiscount && (
                  <span className="product-detail-discount-badge">
                    -{discountPercent}%
                  </span>
                )}
              </div>

              {images.length > 1 && (
                <div className="product-detail-thumbnails">
                  {images.map((image, index) => (
                    <button
                      key={image.id}
                      type="button"
                      className={`product-detail-thumbnail ${selectedImageIndex === index
                        ? "is-active"
                        : ""
                        }`}
                      onClick={() => setSelectedImageIndex(index)}
                      aria-label={`Xem ảnh ${index + 1}`}
                      aria-pressed={selectedImageIndex === index}
                    >
                      <img
                        src={getImageUrl(image.url)}
                        alt={`${product.name} - ảnh ${index + 1}`}
                      />
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="product-detail-info">
              <p className="product-detail-category">
                {product.category.name}
              </p>

              <h1 className="product-detail-name">
                {product.name}
              </h1>

              <p className="product-detail-sku">
                Mã sản phẩm:{" "}
                {selectedVariant?.sku ?? "Đang cập nhật"}
              </p>

              <div className="product-detail-price">
                {price !== null ? (
                  <>
                    <strong>{formatPrice(price)}</strong>

                    {hasDiscount && (
                      <>
                        <del>{formatPrice(compareAtPrice!)}</del>
                        <span className="product-detail-saving">
                          Tiết kiệm{" "}
                          {formatPrice(compareAtPrice! - price)}
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <strong>Liên hệ</strong>
                )}
              </div>

              <div className="product-detail-divider" />

              {product.variants.length > 0 && (
                <div className="product-detail-variant-section">
                  {colorOptions.length > 0 && (
                    <>
                      <div className="product-detail-section-heading">
                        <h2>Màu sắc</h2>
                        <span>{selectedColor || "Chọn màu"}</span>
                      </div>
                      <div className="product-detail-color-swatches" role="group" aria-label="Chọn màu sản phẩm">
                        {colorOptions.map((color) => {
                          const colorHasStock = parsedVariants.some(
                            (item) => item.color === color && getAvailableQuantity(item.variant) > 0,
                          );
                          return (
                            <button
                              key={color}
                              type="button"
                              className={`product-detail-color-swatch ${selectedColor === color ? "is-selected" : ""} ${!colorHasStock ? "is-unavailable" : ""}`}
                              onClick={() => {
                                const next =
                                  parsedVariants.find((item) =>
                                    item.color === color &&
                                    item.size === selectedSize &&
                                    getAvailableQuantity(item.variant) > 0,
                                  ) ??
                                  parsedVariants.find((item) =>
                                    item.color === color && getAvailableQuantity(item.variant) > 0,
                                  ) ??
                                  parsedVariants.find((item) =>
                                    item.color === color && item.size === selectedSize,
                                  ) ??
                                  parsedVariants.find((item) => item.color === color);

                                if (!next) return;

                                setSelectedColor(color);
                                setSelectedSize(next.size);
                                setSelectedVariantId(next.variant.id);

                                const matchingImageIndex = images.findIndex(
                                  (image) => getImageColor(image.url) === color,
                                );
                                if (matchingImageIndex >= 0) setSelectedImageIndex(matchingImageIndex);
                                setCartMessage("");
                              }}
                              aria-label={`${color}${colorHasStock ? "" : " - hết hàng"}`}
                              aria-pressed={selectedColor === color}
                              title={colorHasStock ? color : `${color} - Hết hàng`}
                            >
                              <span
                                className="product-detail-color-dot"
                                style={{ background: getColorSwatchBackground(color) }}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {sizeOptions.length > 0 && (
                    <>
                      <div className="product-detail-section-heading product-detail-size-heading">
                        <h2>Kích cỡ</h2>
                        <button type="button" className="product-detail-size-guide-link"
                          onClick={() => setShowSizeGuide((value) => !value)}>
                          {showSizeGuide ? "Đóng hướng dẫn" : "Hướng dẫn chọn size"}
                        </button>
                      </div>
                      <div className="product-detail-variants">
                        {sizeOptions.map((size) => {
                          const matching = parsedVariants.find((item) =>
                            item.size === size &&
                            (!colorOptions.length || item.color === selectedColor) &&
                            getAvailableQuantity(item.variant) > 0,
                          );
                          const matchingAny = parsedVariants.find((item) =>
                            item.size === size &&
                            (!colorOptions.length || item.color === selectedColor),
                          );
                          const disabled = !matching;

                          return (
                            <button
                              key={size}
                              type="button"
                              disabled={disabled}
                              className={`product-detail-variant ${selectedSize === size ? "is-selected" : ""} ${disabled ? "is-out-of-stock" : ""}`}
                              onClick={() => {
                                if (!matching) return;
                                setSelectedSize(size);
                                setSelectedVariantId(matching.variant.id);
                                setCartMessage("");
                              }}
                              aria-pressed={selectedSize === size}
                              title={disabled ? "Kích cỡ này hiện đã hết hàng" : `Còn ${getAvailableQuantity(matching.variant)} sản phẩm`}
                            >
                              <span>{size}</span>
                              {matchingAny && !matching && <small>Hết hàng</small>}

                            </button>
                          );
                        })}
                      </div>
                      {showSizeGuide && (
                        <div className="product-detail-size-guide">
                          <strong>Bảng kích cỡ của sản phẩm</strong>
                          <p>Trạng thái từng kích cỡ theo màu đang chọn. Số đo cơ thể cần được cửa hàng cung cấp theo từng mẫu để bảo đảm chính xác.</p>
                          <div className="product-detail-size-table-wrap">
                            <table className="product-detail-size-table">
                              <thead><tr><th>Kích cỡ</th><th>Tình trạng</th><th>Có thể bán</th></tr></thead>
                              <tbody>{sizeOptions.map((size) => {
                                const item = parsedVariants.find((entry) => entry.size === size && (!colorOptions.length || entry.color === selectedColor));
                                const quantity = item ? getAvailableQuantity(item.variant) : 0;
                                return <tr key={size}><td>{size}</td><td>{item && quantity > 0 ? "Còn hàng" : "Hết hàng"}</td><td>{quantity}</td></tr>;
                              })}</tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {selectedVariant && (
                    <p className="product-detail-selected-variant">
                      Đang chọn: <strong>{getVariantLabel(selectedVariant)}</strong>
                    </p>
                  )}
                </div>
              )}

              <div className="product-detail-stock">
                <span
                  className={
                    availableQuantity > 0
                      ? "product-detail-stock-available"
                      : "product-detail-stock-unavailable"
                  }
                >
                  {availableQuantity > 0
                    ? "Còn hàng"
                    : "Hết hàng"}
                </span>

                {availableQuantity > 0 && (
                  <span>
                    {availableQuantity} sản phẩm có thể bán
                  </span>
                )}
              </div>

              <button
                type="button"
                className="product-detail-buy-button"
                disabled={
                  !selectedVariant ||
                  availableQuantity <= 0 ||
                  isAddingToCart
                }
                onClick={() => {
                  void handleAddToCart();
                }}
              >
                {!selectedVariant
                  ? "Chưa có phiên bản"
                  : availableQuantity <= 0
                    ? "Tạm hết hàng"
                    : isAddingToCart
                      ? "Đang thêm..."
                      : "Thêm vào giỏ hàng"}
              </button>

              {cartMessage && (
                <p
                  className={
                    cartMessageType === "success"
                      ? "product-detail-cart-message product-detail-cart-message-success"
                      : "product-detail-cart-message product-detail-cart-message-error"
                  }
                  role="status"
                  aria-live="polite"
                >
                  {cartMessage}
                </p>
              )}

              <div className="product-detail-benefits">
                <div>
                  <span className="product-detail-benefit-icon">
                    âœ“
                  </span>
                  <div>
                    <strong>Sản phẩm chính hãng IconDenim</strong>
                    <p>
                      Thông tin sản phẩm được lấy trực tiếp từ hệ thống.
                    </p>
                  </div>
                </div>

                <div>
                  <span className="product-detail-benefit-icon">
                    ↻
                  </span>
                  <div>
                    <strong>Hỗ trợ đổi trả</strong>
                    <p>
                      Áp dụng theo chính sách đổi trả của cửa hàng.
                    </p>
                  </div>
                </div>
              </div>

              <div className="product-detail-accordions">
                {product.description && (
                  <details className="product-detail-accordion" open>
                    <summary>Mô tả sản phẩm</summary>
                    <div className="product-detail-accordion-content"><p>{product.description}</p></div>
                  </details>
                )}
                <details className="product-detail-accordion">
                  <summary>Giao hàng & đổi trả</summary>
                  <div className="product-detail-accordion-content">
                    <p>Thông tin phí và thời gian giao hàng được xác nhận trong quá trình đặt hàng. Điều kiện đổi trả áp dụng theo chính sách hiện hành của cửa hàng.</p>
                    <p>Nếu cần hỗ trợ sau mua hàng, khách hàng có thể gửi yêu cầu đến bộ phận Chăm sóc khách hàng trên website.</p>
                  </div>
                </details>
              </div>
            </section>
          </div>
        )}
        {!loading && !error && product && relatedProducts.length > 0 && (
          <section className="product-detail-related" aria-label="Sản phẩm gợi ý">
            <div className="product-detail-related-heading"><p>CURATED FOR YOU</p><h2>Có thể bạn cũng thích</h2></div>
            <div className="product-detail-related-grid">
              {relatedProducts.map((item) => {
                const firstImage = item.images.find((image) => image.isPrimary) ?? item.images[0];
                const firstVariant =
                  item.variants.find((variant) => getAvailableQuantity(variant) > 0) ??
                  item.variants[0];

                return (
                  <Link className="product-detail-related-card" to={`/products/${item.slug}`} key={item.id}>
                    <div className="product-detail-related-image">
                      {firstImage
                        ? <img src={getImageUrl(firstImage.url)} alt={item.name} loading="lazy" />
                        : <span>ICON DENIM</span>}
                      <span className="product-detail-related-stock">Còn hàng</span>
                    </div>
                    <span className="product-detail-related-category">{item.category.name}</span>
                    <strong>{item.name}</strong>
                    {firstVariant && (
                      <span className="product-detail-related-price">
                        {formatPrice(firstVariant.price)}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </section>
        )}

      </main>

      {zoomImage && images.length > 0 && (
        <div className="product-detail-image-zoom" role="dialog" aria-modal="true"
          aria-label="Ảnh sản phẩm phóng to" onClick={() => setZoomImage(false)}>
          <button type="button" aria-label="Đóng ảnh phóng to" onClick={() => setZoomImage(false)}>×</button>
          <img src={getImageUrl(images[Math.min(selectedImageIndex, images.length - 1)].url)}
            alt={product?.name ?? "Ảnh sản phẩm"} onClick={(event) => event.stopPropagation()} />
        </div>
      )}

    </div>
  );
}

