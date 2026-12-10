# Kế hoạch quản lý bài viết và nội dung hỗ trợ ICONDENIM

## Mục tiêu
Chuyển các trang thông tin storefront thành nội dung có thể quản trị từ Admin. Frontend hiện tại cung cấp giao diện bài viết và nội dung nền; chưa có CMS, API bài viết hoặc màn hình quản trị.

## Nhóm nội dung dự kiến
- Hướng dẫn mua hàng
- Chính sách giao hàng
- Chính sách đổi trả
- Phương thức thanh toán
- Chính sách bảo mật
- Điều khoản sử dụng
- Câu hỏi thường gặp
- Tin tức và bài viết thương hiệu

## Chức năng Admin cần xây dựng
1. Danh sách bài viết, tìm kiếm và lọc theo chuyên mục/trạng thái.
2. Tạo và chỉnh sửa: tiêu đề, slug, mô tả ngắn, ảnh đại diện, nội dung rich-text, chuyên mục và thông tin SEO.
3. Trạng thái: Bản nháp, Đã xuất bản, Đã ẩn.
4. Xem trước bài viết trước khi xuất bản.
5. Quản lý ngày xuất bản, ngày cập nhật và người biên soạn.
6. Có thể bổ sung lịch xuất bản ở giai đoạn sau.

## Dữ liệu và API dự kiến
- Entity Article/ContentPost: id, title, slug (unique), excerpt, coverImage, content, category, status, seoTitle, seoDescription, publishedAt, createdAt, updatedAt, authorId.
- Public API: GET /content/posts và GET /content/posts/:slug; chỉ trả bài đã xuất bản.
- Admin CRUD: GET/POST /admin/content/posts, GET/PATCH/DELETE /admin/content/posts/:id.
- Chỉ ADMIN được tạo/sửa/xuất bản; cân nhắc SUPER_ADMIN quản lý cấu hình và quyền.

## Frontend hiện tại
- Footer dẫn đến /help/:slug.
- SupportArticlePage.tsx dựng trang bài viết theo slug bằng dữ liệu tĩnh.
- Khi có API, thay nguồn dữ liệu tĩnh bằng service lấy bài viết đã xuất bản theo slug; giữ nguyên bố cục để nội dung có thể thay đổi mà không phải sửa giao diện.

## Phạm vi chưa triển khai
Chưa tạo database schema, backend API, upload ảnh, trình soạn thảo, trang Admin hoặc phân quyền CMS. Các nội dung chính sách hiện tại chỉ là bản khung; cần được doanh nghiệp rà soát và phê duyệt trước khi xem là chính sách chính thức. Không tự đặt phí vận chuyển, thời hạn giao hàng hoặc điều kiện đổi trả.
