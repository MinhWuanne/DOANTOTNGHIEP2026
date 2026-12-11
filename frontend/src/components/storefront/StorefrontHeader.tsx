
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getAccessToken, getAuthRole } from "../../utils/auth";

import { getMemberProfile } from "../../services/api/auth.api";
import { getMemberCart, type MemberCart } from "../../services/api/member-cart.api";
import { getApiAssetUrl } from "../../services/api/api-config";
import "./StorefrontMiniCart.css";
import StorefrontIcon from "./StorefrontIcon";
import NotificationBell from "../shared/NotificationBell";
import {
  getCategories,
  type ProductCategory,
} from "../../services/api/category.api";

type CategoryMenuItem = {
  name: string;
  slugs: string[];
};

type CategoryMenuGroup = {
  title: string;
  slugs: string[];
  items: CategoryMenuItem[];
};

const categoryMenuGroups: CategoryMenuGroup[] = [
  {
    title: "ÁO NAM",
    slugs: ["ao", "ao-nam", "nhom-ao"],
    items: [
      { name: "Áo thun", slugs: ["ao-thun"] },
      { name: "Áo Polo", slugs: ["ao-polo"] },
      { name: "Áo sơ mi", slugs: ["ao-somi", "ao-so-mi"] },
      { name: "Áo khoác", slugs: ["ao-khoac"] },
      { name: "Áo nỉ và len", slugs: ["ao-ni", "ao-len"] },
      { name: "Hoodie", slugs: ["hoodies", "hoodie"] },
      {
        name: "Tank Top - Áo ba lỗ",
        slugs: ["tank-top-ao-ba-lo", "tank-top"],
      },
      { name: "Set đồ", slugs: ["set-quan-ao"] },
    ],
  },
  {
    title: "QUẦN NAM",
    slugs: ["quan", "quan-nam", "nhom-quan"],
    items: [
      { name: "Quần Jean", slugs: ["quan-jean", "jeans"] },
      { name: "Quần short", slugs: ["quan-short"] },
      {
        name: "Quần Kaki & Chino",
        slugs: ["quan-kaki", "quan-chino"],
      },
      {
        name: "Quần Jogger - Quần dài",
        slugs: ["jogger", "quan-jogger"],
      },
      { name: "Quần Tây", slugs: ["quan-tay"] },
      { name: "Quần Boxer", slugs: ["quan-boxer"] },
      { name: "Set đồ", slugs: ["set-quan-ao"] },
    ],
  },
  {
    title: "GIÀY & PHỤ KIỆN",
    slugs: ["phu-kien", "nhom-phu-kien"],
    items: [
      { name: "Giày & Dép", slugs: ["nhom-giay", "giay-dep"] },
      {
        name: "Balo, Túi & Ví",
        slugs: ["tui-vi-balo", "balo-tui-vi"],
      },
      { name: "Nón", slugs: ["non"] },
      { name: "Thắt lưng", slugs: ["that-lung"] },
      { name: "Vớ", slugs: ["vo"] },
      { name: "Mắt kính", slugs: ["mat-kinh"] },
    ],
  },
];

export default function StorefrontHeader() {

  const navigate = useNavigate();
  const headerRef = useRef<HTMLDivElement>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [categories, setCategories] = useState<ProductCategory[]>([]);

  const [memberName, setMemberName] = useState("");
  const [cartCount, setCartCount] = useState(0);
  const [miniCartOpen, setMiniCartOpen] = useState(false);
  const [miniCart, setMiniCart] = useState<MemberCart | null>(null);
  const [miniCartLoading, setMiniCartLoading] = useState(false);
  const [miniCartError, setMiniCartError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadCategories() {
      try {
        const result = await getCategories();

        if (isMounted) {
          setCategories(result);
        }
      } catch (error) {
        console.error("Không thể tải danh mục sản phẩm:", error);
      }
    }

    void loadCategories();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadMemberState() {
      const accessToken = getAccessToken("MEMBER");
      const authRole = getAuthRole("MEMBER");

      if (!accessToken || authRole !== "MEMBER") {
        setMemberName("");
        setCartCount(0);
        return;
      }

      try {
        const profile = await getMemberProfile();

        const memberAccount = profile.accounts.find(
          (account) => account.platform === "MEMBER",
        );

        if (!memberAccount) {
          if (isMounted) {
            setMemberName("");
            setCartCount(0);
          }

          return;
        }

        const cart = await getMemberCart(memberAccount.id);

        if (isMounted) {
          setMemberName(profile.fullName);
          setCartCount(
            cart.items.reduce(
              (total, item) => total + item.quantity,
              0,
            ),
          );
        }
      } catch {
        if (isMounted) {
          setMemberName("");
          setCartCount(0);
        }
      }
    }

    function handleCartUpdated() {
      void loadMemberState();
    }

    void loadMemberState();

    window.addEventListener(
      "member-cart-updated",
      handleCartUpdated,
    );
    window.addEventListener("focus", handleCartUpdated);
    window.addEventListener("storage", handleCartUpdated);

    return () => {
      isMounted = false;

      window.removeEventListener(
        "member-cart-updated",
        handleCartUpdated,
      );
      window.removeEventListener("focus", handleCartUpdated);
      window.removeEventListener("storage", handleCartUpdated);
    };
  }, []);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const keyword = searchValue.trim();

    if (!keyword) {
      return;
    }

    setSearchOpen(false);
    closeMenus();
    navigate(`/products?search=${encodeURIComponent(keyword)}`);
  }

  async function handleCartClick() {
    closeMenus();
    const accessToken = getAccessToken("MEMBER");
    const authRole = getAuthRole("MEMBER");
    if (!accessToken || authRole !== "MEMBER") {
      navigate("/login");
      return;
    }
    setMiniCartOpen(true);
    setMiniCartLoading(true);
    setMiniCartError("");
    try {
      const profile = await getMemberProfile();
      const memberAccount = profile.accounts.find((account) => account.platform === "MEMBER");
      if (!memberAccount) throw new Error("Không tìm thấy tài khoản thành viên.");
      const cart = await getMemberCart(memberAccount.id);
      setMiniCart(cart);
      setCartCount(cart.items.reduce((total, item) => total + item.quantity, 0));
    } catch (error) {
      setMiniCartError(error instanceof Error ? error.message : "Không thể tải giỏ hàng.");
    } finally {
      setMiniCartLoading(false);
    }
  }

  useEffect(() => {
    if (!miniCartOpen) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMiniCartOpen(false);
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [miniCartOpen]);

  useEffect(() => {
    function handleHeaderEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSearchOpen(false);
        closeMenus();
      }
    }

    function handleOutsidePointer(event: PointerEvent) {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) {
        setSearchOpen(false);
        closeMenus();
      }
    }

    document.addEventListener("keydown", handleHeaderEscape);
    document.addEventListener("pointerdown", handleOutsidePointer);
    return () => {
      document.removeEventListener("keydown", handleHeaderEscape);
      document.removeEventListener("pointerdown", handleOutsidePointer);
    };
  }, []);

  function closeMenus() {
    setMobileMenuOpen(false);
    setMegaMenuOpen(false);
  }

  function handleCategoryClick() {
    closeMenus();
  }

  function findCategory(slugs: string[]) {
    return categories.find((category) =>
      slugs.includes(category.slug.toLowerCase()),
    );
  }

  function renderCategoryItem(item: CategoryMenuItem) {
    const category = findCategory(item.slugs);

    if (!category) {
      return (
        <span
          key={item.name}
          className="home-mega-menu-subitem is-unavailable"
          title="Danh mục này chưa có trong cơ sở dữ liệu"
        >
          {item.name}
        </span>
      );
    }

    return (
      <Link
        key={category.id}
        to={`/products?category=${encodeURIComponent(category.slug)}`}
        className="home-mega-menu-subitem"
        onClick={handleCategoryClick}
      >
        {category.name}
      </Link>
    );
  }

  return (
    <div className="home-storefront-sticky" ref={headerRef}>
      <div className="home-announcement">
        <p>PHONG CÁCH CỦA BẠN · CHẤT DENIM CỦA BẠN</p>
      </div>

      <header className="home-header">
        <div className="home-header-inner">
          <button
            type="button"
            className="home-icon-button home-mobile-menu-button"
            aria-label={mobileMenuOpen ? "Đóng menu" : "Mở menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => {
              setMobileMenuOpen((current) => !current);
              setMegaMenuOpen(false);
            }}
          >
            <StorefrontIcon
              name={mobileMenuOpen ? "close" : "menu"}
            />
          </button>

          <Link
            to="/"
            className="home-logo"
            aria-label="IconDenim - Trang chủ"
            onClick={closeMenus}
          >
            <span className="home-logo-name">ICONDENIM</span>
            <span className="home-logo-tagline">
              YOUR EVERYDAY STYLE
            </span>
          </Link>

          <nav
            className={`home-navigation ${mobileMenuOpen ? "is-open" : ""
              }`}
            aria-label="Điều hướng chính"
          >
            <div
              className={`home-mega-menu ${megaMenuOpen ? "is-open" : ""
                }`}
              onMouseEnter={() => setMegaMenuOpen(true)}
              onMouseLeave={() => setMegaMenuOpen(false)}
            >

              <button
                type="button"
                className="home-navigation-link home-mega-menu-trigger"
                aria-expanded={megaMenuOpen}
                aria-haspopup="true"
                aria-controls="member-product-mega-menu"
                onClick={() => setMegaMenuOpen((current) => !current)}
              >
                SẢN PHẨM
                <span
                  className={`home-mega-menu-chevron ${megaMenuOpen ? "is-open" : ""
                    }`}
                  aria-hidden="true"
                />
              </button>


              <div className="home-mega-menu-panel" id="member-product-mega-menu">
                <div className="home-mega-menu-content">
                  <section className="home-mega-menu-heading">
                    <span className="home-mega-menu-eyebrow">
                      KHÁM PHÁ ICONDENIM
                    </span>

                    <h2>Sản phẩm</h2>

                    <p>
                      Khám phá những lựa chọn phù hợp với phong cách
                      hằng ngày của bạn.
                    </p>

                    <Link
                      to="/products"
                      className="home-mega-menu-all-link"
                      onClick={handleCategoryClick}
                    >
                      Tất cả sản phẩm
                      <StorefrontIcon name="arrow" />
                    </Link>

                    <div className="home-mega-menu-quick-links">
                      <Link to="/products" onClick={handleCategoryClick}>Sản phẩm mới</Link>
                      <Link to="/products" onClick={handleCategoryClick}>Bán chạy nhất</Link>
                      <span className="home-coming-soon-item">
                        OUTLET
                        <span className="home-coming-soon-badge">Premium Membership</span>
                      </span>
                    </div>
                  </section>

                  <div className="home-mega-menu-groups">
                    {categoryMenuGroups.map((group) => (
                      <section
                        key={group.title}
                        className="home-mega-menu-group"
                      >
                        <h3 className="home-mega-menu-group-title">
                          {group.title}
                        </h3>

                        <div className="home-mega-menu-subitems">
                          {group.items.map(renderCategoryItem)}
                        </div>
                      </section>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <Link to="/products" className="home-navigation-link" onClick={closeMenus}>HÀNG MỚI</Link>
            <Link to="/products" className="home-navigation-link" onClick={closeMenus}>HÀNG BÁN CHẠY</Link>
            {["DENIM", "OUTLET", "COLLECTION"].map((item) => (
              <span key={item} className="home-navigation-link home-coming-soon-item" title={item + " sẽ được triển khai sau"}>
                {item}
                <span className="home-coming-soon-badge">Premium Membership</span>
              </span>
            ))}

          </nav>

          <div className="home-header-actions">
            <button
              type="button"
              className={`home-icon-button home-search-button ${searchOpen ? "is-active" : ""
                }`}
              aria-label={
                searchOpen ? "Đóng tìm kiếm" : "Tìm kiếm sản phẩm"
              }
              aria-expanded={searchOpen}
              onClick={() => {
                setSearchOpen((current) => !current);
                closeMenus();
              }}
            >
              <StorefrontIcon
                name={searchOpen ? "close" : "search"}
              />
            </button>

            {memberName ? (
              <>
                <NotificationBell actor="MEMBER" />
                <Link to="/member" className="home-icon-button home-account-button has-member-session"
                title={"Tài khoản: " + memberName} aria-label={"Tài khoản thành viên: " + memberName} onClick={closeMenus}>
                <StorefrontIcon name="user" />
                <span className="home-member-greeting">Chào, {memberName}</span>
                </Link>
              </>
            ) : (
              <div className="home-auth-actions" aria-label="Tài khoản thành viên">
                <Link to="/login" className="home-auth-login" onClick={closeMenus}>ĐĂNG NHẬP</Link>
                <Link to="/register" className="home-auth-register" onClick={closeMenus}>ĐĂNG KÝ</Link>
              </div>
            )}

            <button
              type="button"
              className="home-icon-button home-bag-button"
              aria-label={
                cartCount > 0
                  ? `Giỏ hàng, ${cartCount} sản phẩm`
                  : "Giỏ hàng"
              }
              onClick={() => void handleCartClick()}
            >
              <StorefrontIcon name="bag" />

              {cartCount > 0 && (
                <span className="home-cart-badge">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="home-search-panel">
            <form
              className="home-search-inner"
              onSubmit={handleSearchSubmit}
            >
              <StorefrontIcon name="search" />

              <input
                type="search"
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
                placeholder="Bạn đang tìm sản phẩm nào?"
                aria-label="Tìm kiếm sản phẩm"
                autoFocus
              />

              <button type="submit" className="home-search-submit">
                TÌM KIẾM
              </button>
            </form>
          </div>
        )}
        {miniCartOpen && (
          <div className="storefront-mini-cart-backdrop" onClick={() => setMiniCartOpen(false)}>
            <aside className="storefront-mini-cart" role="dialog" aria-modal="true" aria-label="Giỏ hàng nhanh" onClick={(event) => event.stopPropagation()}>
              <div className="storefront-mini-cart-header">
                <div><span>YOUR SELECTION</span><h2>Giỏ hàng <small>({miniCart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0})</small></h2></div>
                <button type="button" aria-label="Đóng giỏ hàng" onClick={() => setMiniCartOpen(false)}>×</button>
              </div>
              {miniCartLoading ? <div className="storefront-mini-cart-state">Đang tải giỏ hàng...</div> : miniCartError ? <div className="storefront-mini-cart-state is-error">{miniCartError}</div> : !miniCart?.items.length ? (
                <div className="storefront-mini-cart-state"><p>Giỏ hàng của bạn đang trống.</p><button type="button" onClick={() => { setMiniCartOpen(false); navigate("/products"); }}>Khám phá sản phẩm</button></div>
              ) : (
                <>
                  <div className="storefront-mini-cart-items">
                    {miniCart.items.slice(0, 5).map((item) => {
                      const image = item.variant.product.images?.find((entry) => entry.isPrimary) ?? item.variant.product.images?.[0];
                      return <article className="storefront-mini-cart-item" key={item.id}>
                        <div className="storefront-mini-cart-image">{image ? <img src={getApiAssetUrl(image.url.split("#")[0])} alt={item.variant.product.name} /> : <span>ICON</span>}</div>
                        <div className="storefront-mini-cart-item-info"><strong>{item.variant.product.name}</strong><span>{item.variant.name || item.variant.sku}</span><small>Số lượng: {item.quantity}</small><b>{new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(Number(item.variant.price) * item.quantity)}</b>
                          {!item.variant.inventory && <em className="storefront-mini-cart-stock-warning">Chưa có dữ liệu tồn kho</em>}
                          {item.variant.inventory && (item.variant.inventory.quantity - item.variant.inventory.reservedQty) <= 0 && <em className="storefront-mini-cart-stock-warning">Tạm hết hàng khả dụng</em>}
                          {item.variant.inventory && (item.variant.inventory.quantity - item.variant.inventory.reservedQty) > 0 && item.quantity > (item.variant.inventory.quantity - item.variant.inventory.reservedQty) && <em className="storefront-mini-cart-stock-warning">Số lượng vượt tồn kho hiện tại</em>}
                        </div>
                      </article>;
                    })}
                  </div>
                  <div className="storefront-mini-cart-footer">
                    {(() => {
                      const subtotal = miniCart.items.reduce((sum, item) => sum + Number(item.variant.price) * item.quantity, 0);
                      const discount = Math.round(subtotal * 0.10);
                      const shipping = 30000;
                      return (
                        <>
                          <div><span>Tạm tính</span><strong>{new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(subtotal)}</strong></div>
                          <div><span>Phí vận chuyển</span><strong>{new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(shipping)}</strong></div>
                          <div><span>Ưu đãi hiện tại (10%)</span><strong className="storefront-mini-cart-discount">−{new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(discount)}</strong></div>
                          <div className="storefront-mini-cart-estimated-total"><span>Tạm tính sau ưu đãi</span><strong>{new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(subtotal + shipping - discount)}</strong></div>
                        </>
                      );
                    })()}
                    {miniCart.items.length > 5 && <p>Hiển thị 5 trên {miniCart.items.length} sản phẩm.</p>}
                    <p>Ước tính chưa bao gồm điểm Loyalty. Hệ thống xác nhận tổng tiền khi thanh toán.</p>
                    <button type="button" onClick={() => { setMiniCartOpen(false); navigate("/member/cart"); }}>Xem giỏ hàng & thanh toán</button>
                  </div>
                </>
              )}
            </aside>
          </div>
        )}
      </header>
    </div>
  );
}
