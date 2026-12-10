import { Link, useParams } from "react-router-dom";
import StorefrontIcon from "../../components/storefront/StorefrontIcon";
import "./SupportArticlePage.css";

type Section = { id: string; title: string; paragraphs: string[]; bullets?: string[] };
type Article = { category: string; title: string; lead: string; sections: Section[] };

const articles: Record<string, Article> = {
  "huong-dan-mua-hang": {
    category: "MUA SẮM", title: "Hướng dẫn mua hàng",
    lead: "Các bước cơ bản để tìm kiếm sản phẩm, lựa chọn phiên bản phù hợp và hoàn tất đơn hàng tại ICONDENIM.",
    sections: [
      { id: "chon-san-pham", title: "01. Tìm và chọn sản phẩm", paragraphs: ["Truy cập mục Sản phẩm hoặc sử dụng công cụ tìm kiếm để tìm thiết kế bạn quan tâm.", "Mở trang chi tiết để xem hình ảnh, mô tả và các tùy chọn sản phẩm hiện có."] },
      { id: "kiem-tra", title: "02. Kiểm tra lựa chọn", paragraphs: ["Chọn phân loại, kích thước và số lượng phù hợp trước khi thêm sản phẩm vào giỏ hàng.", "Kiểm tra lại thông tin sản phẩm và số lượng trong giỏ hàng trước khi tiếp tục."] },
      { id: "dat-hang", title: "03. Cung cấp thông tin nhận hàng", paragraphs: ["Tại bước thanh toán, điền chính xác thông tin người nhận và địa chỉ giao hàng.", "Kiểm tra tổng giá trị đơn hàng, phí vận chuyển và các thông tin hiển thị trước khi xác nhận."] },
      { id: "theo-doi", title: "04. Theo dõi đơn hàng", paragraphs: ["Lưu lại thông tin xác nhận để thuận tiện tra cứu khi cần hỗ trợ.", "Nếu cần trợ giúp về thao tác đặt hàng, hãy liên hệ bộ phận chăm sóc khách hàng của ICONDENIM."] }
    ]
  },
  "chinh-sach-giao-hang": {
    category: "VẬN CHUYỂN", title: "Chính sách giao hàng",
    lead: "Thông tin cần biết về địa chỉ nhận hàng, phí vận chuyển và quá trình giao đơn hàng ICONDENIM.",
    sections: [
      { id: "giao-nhan", title: "01. Thông tin giao nhận", paragraphs: ["Phạm vi phục vụ, phương thức vận chuyển và khả năng giao hàng được xác định theo địa chỉ bạn cung cấp tại bước đặt hàng."] },
      { id: "phi-va-thoi-gian", title: "02. Phí và thời gian giao hàng", paragraphs: ["Phí vận chuyển và thời gian dự kiến (nếu có) sẽ được hiển thị theo thông tin đơn hàng tại bước thanh toán.", "Thời gian thực tế có thể phụ thuộc vào khu vực nhận hàng và đơn vị vận chuyển."] },
      { id: "nhan-hang", title: "03. Khi nhận hàng", paragraphs: ["Bạn nên kiểm tra tình trạng gói hàng và đối chiếu sản phẩm nhận được với thông tin đơn hàng.", "Nếu phát hiện vấn đề, hãy lưu lại thông tin liên quan và liên hệ bộ phận chăm sóc khách hàng."] },
      { id: "ho-tro", title: "04. Cần hỗ trợ?", paragraphs: ["Với yêu cầu cập nhật địa chỉ, tình trạng giao hàng hoặc vấn đề phát sinh, vui lòng liên hệ ICONDENIM và cung cấp mã đơn hàng (nếu có)."] }
    ]
  },
  "chinh-sach-doi-tra": {
    category: "SAU MUA HÀNG", title: "Chính sách đổi trả",
    lead: "Hướng dẫn tiếp nhận yêu cầu khi sản phẩm gặp vấn đề hoặc bạn cần hỗ trợ sau khi mua hàng.",
    sections: [
      { id: "chuan-bi", title: "01. Trước khi gửi yêu cầu", paragraphs: ["Chuẩn bị mã đơn hàng, thông tin sản phẩm và mô tả rõ vấn đề cần hỗ trợ.", "Hình ảnh hoặc video tình trạng sản phẩm sẽ giúp quá trình tiếp nhận thông tin thuận tiện hơn."] },
      { id: "gui-yeu-cau", title: "02. Gửi yêu cầu hỗ trợ", paragraphs: ["Liên hệ bộ phận chăm sóc khách hàng và cung cấp các thông tin liên quan đến đơn hàng.", "Đội ngũ hỗ trợ sẽ tiếp nhận và hướng dẫn các bước tiếp theo theo chính sách áp dụng."] },
      { id: "luu-y", title: "03. Lưu ý", paragraphs: ["Điều kiện, thời hạn và trường hợp được chấp nhận đổi trả cần căn cứ vào chính sách chính thức của ICONDENIM tại thời điểm mua hàng.", "Các quy định chi tiết sẽ được cập nhật tại đây sau khi được quản trị viên công bố."] }
    ]
  },
  "phuong-thuc-thanh-toan": {
    category: "THANH TOÁN", title: "Phương thức thanh toán",
    lead: "Một số lưu ý để kiểm tra thông tin thanh toán và xác nhận đơn hàng an toàn.",
    sections: [
      { id: "phuong-thuc", title: "01. Phương thức khả dụng", paragraphs: ["Các phương thức thanh toán khả dụng sẽ được hiển thị trực tiếp tại bước thanh toán tùy theo cấu hình hệ thống và đơn hàng."] },
      { id: "kiem-tra", title: "02. Kiểm tra trước khi thanh toán", paragraphs: ["Đối chiếu sản phẩm, số lượng, tổng giá trị đơn hàng, thông tin người nhận và địa chỉ giao hàng.", "Chỉ thực hiện thanh toán qua phương thức được hiển thị trong quy trình đặt hàng."], bullets: ["Không chia sẻ mật khẩu hoặc mã xác thực tài khoản.", "Kiểm tra kỹ thông tin trước khi xác nhận giao dịch."] },
      { id: "loi-thanh-toan", title: "03. Khi phát sinh lỗi", paragraphs: ["Nếu giao dịch có dấu hiệu bất thường hoặc trạng thái đơn hàng chưa được cập nhật, hãy lưu lại thông tin giao dịch và liên hệ bộ phận chăm sóc khách hàng."] }
    ]
  }
};

export default function SupportArticlePage() {
  const { slug = "" } = useParams();
  const article = articles[slug];

  if (!article) return <main className="support-article-page"><div className="support-article-not-found"><span className="support-article-kicker">ICONDENIM SUPPORT</span><h1>Không tìm thấy nội dung</h1><p>Bài viết có thể đã được thay đổi hoặc chưa được xuất bản.</p><Link to="/" className="support-article-shop-link">VỀ TRANG CHỦ <StorefrontIcon name="arrow" /></Link></div></main>;

  return (
    <main className="support-article-page">
      <div className="support-article-breadcrumb"><Link to="/">TRANG CHỦ</Link><span>/</span><span>HỖ TRỢ</span><span>/</span><span>{article.title.toLocaleUpperCase("vi")}</span></div>
      <header className="support-article-hero">
        <div className="support-article-hero-copy">
          <span className="support-article-kicker">ICONDENIM / CUSTOMER CARE</span>
          <span className="support-article-category">{article.category}</span>
          <h1>{article.title}</h1><p>{article.lead}</p>
          <div className="support-article-meta"><span>TRUNG TÂM HỖ TRỢ ICONDENIM</span><i /><span>HƯỚNG DẪN KHÁCH HÀNG</span></div>
        </div>
        <div className="support-article-hero-mark" aria-hidden="true"><span>ICON</span><strong>DENIM</strong><small>INFORMATION / 2026</small></div>
      </header>
      <div className="support-article-layout">
        <aside className="support-article-aside"><span className="support-article-aside-label">TRONG BÀI VIẾT</span><nav aria-label="Mục lục bài viết">{article.sections.map(section => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}</nav><div className="support-article-aside-note"><span>NEED ASSISTANCE?</span><p>Liên hệ ICONDENIM nếu bạn cần hỗ trợ thêm.</p></div></aside>
        <article className="support-article-content">
          <div className="support-article-intro"><span>THÔNG TIN HƯỚNG DẪN</span><p>{article.lead}</p></div>
          {article.sections.map(section => <section className="support-article-section" id={section.id} key={section.id}><h2>{section.title}</h2>{section.paragraphs.map(p => <p key={p}>{p}</p>)}{section.bullets && <ul>{section.bullets.map(b => <li key={b}>{b}</li>)}</ul>}</section>)}
          <div className="support-article-footer-note"><span>ICON DENIM / CUSTOMER CARE</span><p>Nội dung chính sách chi tiết cần được rà soát và cập nhật theo thông tin chính thức của ICONDENIM.</p></div>
          <Link to="/products" className="support-article-shop-link">TIẾP TỤC MUA SẮM <StorefrontIcon name="arrow" /></Link>
        </article>
      </div>
    </main>
  );
}
