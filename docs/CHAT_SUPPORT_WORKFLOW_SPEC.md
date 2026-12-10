# ĐẶC TẢ QUY TRÌNH KHUNG CHAT HỖ TRỢ MEMBER & ADMIN

- **Trạng thái:** Đã được người dùng phê duyệt làm cơ sở triển khai.
- **Phạm vi:** Khung chat hỗ trợ ở giao diện Member và Admin.
- **Nhánh áp dụng:** `nichan_premium_icondenim`
- **Nguyên tắc:** Chat dùng để tiếp nhận, tra cứu, giải thích và điều phối hỗ trợ. Không biến khung chat thành nơi thay thế các phân hệ nghiệp vụ chuyên trách.

---

## 1. Các quyết định vận hành đã phê duyệt

| Hạng mục | Quy tắc |
|---|---|
| Lệnh nạp tiền | Chỉ cho phép chọn lệnh nạp tiền đang chờ xử lý và được tạo trong **24 giờ gần nhất**. Lệnh cũ hơn 24 giờ không thuộc luồng hỗ trợ nạp tiền này. |
| Lệnh rút tiền | Cho phép chọn **tất cả lệnh rút tiền**, không lọc theo trạng thái. Nội dung và hành động Admin hiển thị tùy trạng thái thực tế. |
| Quyền thao tác Admin | **Conditional**: chỉ hiển thị hành động phù hợp với loại yêu cầu, trạng thái nghiệp vụ và quyền của Admin. |
| Đổi trả | **Existing**: chỉ chat về sự cố của yêu cầu đổi trả đã tồn tại. Tạo yêu cầu đổi trả mới phải đi qua phân hệ Đổi trả. |
| Phối hợp Admin | **Assign**: mọi yêu cầu do Admin xử lý chung; có thể thêm Admin phối hợp hoặc bàn giao cho Admin khác. Không có phân tuyến hoặc phòng ban riêng. Ticket, nội dung chat và lịch sử luôn được giữ nguyên. |

Các quy tắc trên là quyết định đã duyệt, không phải đề xuất mặc định.

## 2. Nguyên tắc chung cho hai phía

### 2.1. Phía Member
1. Member chọn nhóm vấn đề và chủ đề cụ thể.
2. Hệ thống chỉ hiển thị loại thông tin liên quan đúng với chủ đề đó.
3. Nếu cần đối chiếu nghiệp vụ, Member chọn bản ghi do hệ thống cung cấp. Không yêu cầu Member tự nhập mã nội bộ.
4. Nội dung mở đầu được tự điền theo chủ đề và thông tin bản ghi đã chọn; Member vẫn có thể bổ sung mô tả và bằng chứng.
5. Nếu yêu cầu thuộc một quy trình tự phục vụ chuyên trách, giao diện phải dẫn Member đến đúng phân hệ thay vì tạo ticket chat không cần thiết.

### 2.2. Phía Admin
1. Hiển thị ngữ cảnh nghiệp vụ đã được hệ thống liên kết với ticket: mã tham chiếu dễ đọc, trạng thái, số tiền (nếu có), thời điểm và thông tin cần thiết.
2. Admin có thể tra cứu nhanh trong chat hoặc mở phân hệ nghiệp vụ tương ứng để lọc đúng bản ghi.
3. Hành động nghiệp vụ chỉ xuất hiện khi thỏa đồng thời điều kiện trạng thái và quyền truy cập.
4. Chat không được tự ý thay thế quy trình hoàn tiền, đổi trả, điều chỉnh số dư, duyệt rút tiền hoặc xử lý hoa hồng.
5. Admin chịu trách nhiệm xử lý mọi nhóm vấn đề. Khi cần phối hợp, Admin có thể thêm hoặc bàn giao cho Admin khác; không có nhóm nghiệp vụ riêng. Lịch sử phải được bảo toàn.
6. Khi vấn đề đã được giải đáp và Member không còn câu hỏi, Admin đánh dấu hoàn tất/đóng ticket. Không xóa lịch sử.

### 2.3. Bảo toàn dữ liệu và lịch sử
- Một ticket phải gắn với đúng một vấn đề hỗ trợ cụ thể; không gộp nhiều vấn đề phát sinh ở các thời điểm xa nhau thành một cuộc hội thoại không phân biệt.
- Ticket hoàn tất được thu gọn thành trạng thái/phiếu hoàn thành trong danh sách; Member hoặc Admin vẫn có thể xem lại lịch sử khi cần.
- Không xóa ticket khi Admin rời phân công hoặc bàn giao cho Admin khác.
- Phân biệt rõ: chưa phân công, đang xử lý, chờ Member bổ sung, có Admin phối hợp/bàn giao, hoàn tất và đã đóng (nếu hệ thống hiện có hỗ trợ các trạng thái này).

## 3. Danh mục quy trình hỗ trợ

Mỗi nhóm dưới đây có ba chủ đề. Tên chủ đề là nhãn nghiệp vụ đề xuất để thống nhất giao diện; khi triển khai cần đối chiếu enum/danh mục hiện có và tránh tạo trùng loại.

### 3.1. Đơn hàng

#### A. Theo dõi tiến trình đơn hàng
- **Bản ghi liên quan:** Member chọn đơn hàng chưa được giao.
- **Không hiển thị:** Đơn đã giao; đơn đã giao phải chuyển sang luồng vấn đề sau nhận hàng/Đổi trả.
- **Nội dung tự điền:** “Tôi muốn kiểm tra đơn hàng + mã đơn hàng [mã hiển thị]”.
- **Admin xử lý:** Xem trạng thái và lịch sử đơn ngay trong chat hoặc mở phân hệ Tất cả đơn hàng, lọc đúng đơn. Phản hồi trạng thái, bước tiếp theo và thông tin cần Member xác nhận.
- **Gợi ý phản hồi:** “Cảm ơn bạn! Đơn hàng [mã đơn] hiện đang [trạng thái thực tế]. [Thông tin/bước tiếp theo nếu có].”
- **Kết thúc:** Nếu Member không còn thắc mắc, đánh dấu hoàn tất và đóng ticket. Nếu cần xác nhận, giữ ticket ở trạng thái chờ Member.

#### B. Vấn đề khi nhận hàng
- **Bản ghi liên quan:** Chỉ chọn đơn đã giao.
- **Nội dung tự điền:** “Tôi muốn thắc mắc về chất lượng hàng hóa + thông tin đơn hàng [mã hiển thị]”.
- **Admin xử lý:** Đối chiếu đơn, mặt hàng và trạng thái giao hàng. Yêu cầu Member cung cấp ảnh/video tình trạng sản phẩm, bao bì hoặc bằng chứng phù hợp.
- **Hướng giải quyết:** Hướng dẫn Member tạo yêu cầu tại phân hệ Đổi trả. Không tạo/duyệt yêu cầu đổi trả, không hoàn tiền trực tiếp trong chat.
- **Kết thúc:** Nếu Member chỉ cần hướng dẫn, gửi liên kết phân hệ và hoàn tất ticket. Nếu đã có yêu cầu đổi trả nhưng gặp sự cố, dùng chủ đề kiểm tra yêu cầu đổi trả hiện hữu.

#### C. Sai sót/thắc mắc thông tin đơn hàng
- **Bản ghi liên quan:** Chọn đơn hàng có liên quan; danh sách có thể gồm các đơn ở mọi trạng thái nếu chủ đề yêu cầu đối chiếu thông tin.
- **Nội dung tự điền:** “Tôi muốn kiểm tra thông tin đơn hàng [mã hiển thị]”.
- **Admin xử lý:** Đối chiếu sản phẩm, số lượng, giá, phí, địa chỉ/ghi chú giao hàng và lịch sử cập nhật. Không tự sửa dữ liệu đơn qua chat nếu việc sửa thuộc phân hệ đơn hàng hoặc cần quyền chuyên biệt.
- **Phối hợp Admin:** Nếu cần can thiệp dữ liệu hoặc xử lý vận hành, chuyển ticket cho Admin phụ trách đơn hàng/vận hành.

### 3.2. Thanh toán

#### A. Kiểm tra nạp tiền
- **Bản ghi liên quan:** Chỉ hiển thị lệnh nạp tiền đang chờ xử lý, có thời điểm tạo nằm trong 24 giờ gần nhất.
- **Loại trừ:** Lệnh quá 24 giờ hoặc không còn ở trạng thái chờ xử lý không xuất hiện trong bộ chọn của luồng này.
- **Nội dung tự điền:** “Tôi muốn thắc mắc về lệnh nạp tiền vào ví của tôi + thông tin lệnh nạp tiền [mã hiển thị]”.
- **Admin xử lý:** Yêu cầu Member gửi bằng chứng thanh toán; đối chiếu số tiền, thời điểm, mã giao dịch và tài khoản nhận với lệnh đã chọn.
- **Hành động Admin:** Trong ticket, Admin có thể chọn giao dịch ngân hàng chưa đối soát có nội dung chuyển khoản trùng khớp để xác nhận. Hệ thống kiểm tra lại số tiền chính xác, tài khoản nhận, thời hạn lệnh, trạng thái WAITING và khóa giao dịch để chống ghi có trùng. Nếu không hợp lệ, Admin có thể từ chối nhưng bắt buộc ghi rõ lý do; trạng thái CANCELLED, Admin xử lý và lý do được lưu vào lệnh nạp tiền.
- **Điều kiện ghi có:** Chỉ ghi có khi có giao dịch ngân hàng thực tế khớp mã chuyển khoản, số tiền, tài khoản nhận và thời gian. Không tạo giao dịch ngân hàng giả và không ghi có thủ công nếu thiếu giao dịch đối chiếu.
- **Kết quả:** Nếu xác minh hợp lệ, ghi có theo quy trình và thông báo kết quả. Nếu từ chối, nêu rõ lý do cụ thể và kết thúc khi Member đã được thông tin.
- **Lệnh quá 24 giờ:** Không đưa vào luồng tự chọn này. Lệnh đã hết hạn hoặc không còn WAITING cũng không thể được xác nhận/từ chối qua thao tác này.

#### B. Đã thanh toán nhưng đơn hàng chưa cập nhật
- **Bản ghi liên quan:** Chọn đơn hàng đang chờ xác nhận thanh toán/chưa ghi nhận thanh toán.
- **Nội dung tự điền:** “Tôi đã thanh toán nhưng đơn hàng [mã hiển thị] chưa được cập nhật”.
- **Admin xử lý:** Yêu cầu bằng chứng thanh toán; đối chiếu số tiền, thời điểm, mã giao dịch và đơn hàng.
- **Hành động:** Chỉ xác nhận/cập nhật thanh toán nếu có quyền và hệ thống có thao tác chuyên trách cho phép. Nếu không đủ căn cứ hoặc giao dịch chưa đối soát được, bàn giao cho Admin phụ trách thanh toán.
- **Kết thúc:** Thông báo kết quả đối soát và bước tiếp theo; không tự đánh dấu đã thanh toán chỉ dựa trên lời khai.

#### C. Bị trừ tiền nhưng đơn hàng/giao dịch không được ghi nhận
- **Bản ghi liên quan:** Chọn đơn hàng hoặc giao dịch thanh toán có liên quan; nếu chưa có bản ghi, cho phép gửi yêu cầu kèm thông tin giao dịch/bằng chứng.
- **Nội dung tự điền:** “Tài khoản thanh toán của tôi đã bị trừ tiền nhưng hệ thống chưa ghi nhận [đơn hàng/giao dịch]”.
- **Admin xử lý:** Thu thập bằng chứng và đối chiếu trạng thái cổng thanh toán, giao dịch và đơn hàng.
- **Phối hợp Admin:** Bắt buộc bàn giao cho Admin phụ trách thanh toán/kỹ thuật nếu cần truy vết callback, giao dịch treo hoặc sai lệch đối soát. Không ghi có/hoàn tiền tùy tiện trong chat.

### 3.3. Ví thành viên

#### A. Kiểm tra biến động số dư ví
- **Bản ghi liên quan:** Chọn giao dịch ví.
- **Nội dung tự điền:** “Tôi muốn kiểm tra giao dịch [mã hiển thị] trên ví”.
- **Admin xử lý:** Giải thích loại giao dịch, nguồn phát sinh, số tiền, thời điểm và số dư trước/sau theo sổ giao dịch.
- **Hành động:** Chỉ xem/đối chiếu; không sửa số dư từ khung chat.

#### B. Số dư ví không chính xác
- **Bản ghi liên quan:** Có thể chọn giao dịch liên quan; cho phép gửi yêu cầu không có mã giao dịch nếu Member không xác định được.
- **Nội dung tự điền:** “Số dư ví của tôi có vẻ không chính xác”.
- **Admin xử lý:** Đối chiếu sổ cái, lịch sử cộng/trừ, giao dịch chờ và các khoản liên quan.
- **Phối hợp Admin:** Nếu cần điều chỉnh, bàn giao cho Admin phụ trách tài chính và thực hiện trong phân hệ điều chỉnh tài chính có lý do, người thực hiện và audit log. Không điều chỉnh trực tiếp qua chat.

#### C. Giao dịch ví không rõ nguồn gốc
- **Bản ghi liên quan:** Chọn giao dịch đáng ngờ.
- **Nội dung tự điền:** “Tôi không nhận ra giao dịch [mã hiển thị] trên ví”.
- **Admin xử lý:** Kiểm tra nguồn, loại giao dịch và liên kết nghiệp vụ. Không tiết lộ dữ liệu nhạy cảm của người khác.
- **Phối hợp Admin:** Chuyển tài chính/bảo mật khi có dấu hiệu bất thường; hướng dẫn Member bảo vệ tài khoản nếu cần.

### 3.4. Hoa hồng

#### A. Hoa hồng chưa được ghi nhận
- **Bản ghi liên quan:** Chọn đơn hàng hoặc bản ghi hoa hồng liên quan.
- **Nội dung tự điền:** “Tôi muốn kiểm tra hoa hồng của đơn hàng [mã hiển thị]”.
- **Admin xử lý:** Kiểm tra điều kiện hưởng, trạng thái đơn, quan hệ giới thiệu và trạng thái ghi nhận hoa hồng.
- **Kết quả:** Nêu rõ điều kiện nào đã/ chưa thỏa; bàn giao cho Admin phụ trách phụ trách nếu sai lệch dữ liệu.

#### B. Hoa hồng chưa được thanh toán
- **Bản ghi liên quan:** Chọn bản ghi hoa hồng đã ghi nhận/đang chờ thanh toán hoặc kỳ thanh toán liên quan.
- **Nội dung tự điền:** “Tôi muốn kiểm tra tình trạng thanh toán hoa hồng [mã/kỳ hiển thị]”.
- **Admin xử lý:** Kiểm tra trạng thái duyệt, kỳ thanh toán, lịch sử chi trả và lý do chờ.
- **Phối hợp Admin:** Chuyển tài chính nếu cần đối soát hoặc xử lý khoản chi.

#### C. Số tiền hoa hồng không chính xác
- **Bản ghi liên quan:** Chọn bản ghi hoa hồng/đơn hàng.
- **Nội dung tự điền:** “Tôi muốn kiểm tra cách tính hoa hồng của [mã hiển thị]”.
- **Admin xử lý:** Đối chiếu giá trị tính hoa hồng, tỷ lệ, cấp bậc/điều kiện áp dụng và công thức tại thời điểm phát sinh.
- **Hành động:** Không tự sửa số tiền trong chat; mọi điều chỉnh chuyển tài chính/phân hệ hoa hồng có audit log.

### 3.5. Rút tiền

#### A. Kiểm tra tình trạng rút tiền
- **Bản ghi liên quan:** Cho phép chọn **tất cả lệnh rút tiền**, không giới hạn trạng thái.
- **Nội dung tự điền:** “Tôi muốn kiểm tra lệnh rút tiền [mã hiển thị]”.
- **Admin xử lý:** Hiển thị trạng thái thực tế, thời điểm tạo/cập nhật, tiến trình duyệt và thông tin cần thiết.
- **Hành động:** Tùy trạng thái và quyền Admin, chỉ hiển thị thao tác hợp lệ. Không hiển thị hành động không phù hợp với lệnh đã hoàn tất/từ chối.

#### B. Đã rút tiền nhưng chưa nhận được tiền
- **Bản ghi liên quan:** Chọn lệnh rút tiền ở bất kỳ trạng thái nào; ưu tiên các lệnh đã duyệt/đã đánh dấu hoàn tất để đối chiếu.
- **Nội dung tự điền:** “Lệnh rút tiền [mã hiển thị] đã được xử lý nhưng tôi chưa nhận được tiền”.
- **Admin xử lý:** Kiểm tra trạng thái chuyển khoản, mã tham chiếu, thời điểm, thông tin người nhận đã che một phần và bằng chứng chi trả.
- **Phối hợp Admin:** Chuyển tài chính/kế toán nếu cần tra soát ngân hàng. Không yêu cầu Member gửi mật khẩu, OTP hoặc mã xác thực.

#### C. Lệnh rút tiền bị từ chối
- **Bản ghi liên quan:** Chọn lệnh rút tiền bị từ chối; bộ chọn vẫn tuân thủ quy tắc cho phép xem tất cả lệnh rút tiền.
- **Nội dung tự điền:** “Tôi muốn biết lý do lệnh rút tiền [mã hiển thị] bị từ chối”.
- **Admin xử lý:** Nêu lý do từ chối theo dữ liệu hệ thống và hướng dẫn điều kiện cần khắc phục.
- **Hành động:** Không tự duyệt lại hoặc sửa thông tin tài khoản nhận tiền qua chat nếu không thuộc quyền và quy trình chuyên trách.

### 3.6. Tài khoản

#### A. Không thể đăng nhập
- **Bản ghi liên quan:** Không bắt buộc.
- **Nội dung tự điền:** “Tôi không thể đăng nhập vào tài khoản”.
- **Admin xử lý:** Hướng dẫn kiểm tra thông tin đăng nhập, trạng thái tài khoản và lỗi hệ thống; chuyển kỹ thuật nếu cần kiểm tra log.
- **Bảo mật:** Tuyệt đối không yêu cầu Member cung cấp mật khẩu, OTP hoặc mã xác minh.

#### B. Tài khoản bị khóa hoặc hạn chế
- **Bản ghi liên quan:** Không bắt buộc.
- **Nội dung tự điền:** “Tôi muốn kiểm tra tình trạng khóa/hạn chế tài khoản”.
- **Admin xử lý:** Kiểm tra trạng thái và lý do khóa/hạn chế; giải thích phạm vi ảnh hưởng và quy trình khiếu nại.
- **Hành động:** Chỉ Admin có quyền mới được mở khóa, và chỉ khi đáp ứng quy trình xác minh/phê duyệt. Không mở khóa mặc định từ chat.

#### C. Cập nhật thông tin tài khoản
- **Bản ghi liên quan:** Không bắt buộc.
- **Nội dung tự điền:** “Tôi cần hỗ trợ cập nhật thông tin tài khoản”.
- **Admin xử lý:** Hướng dẫn Member dùng chức năng tự cập nhật hoặc quy trình xác minh danh tính phù hợp.
- **Bảo mật:** Không yêu cầu gửi thông tin nhạy cảm không cần thiết trong chat; thay đổi thông tin quan trọng phải qua quy trình xác minh chuyên trách.

### 3.7. Giới thiệu thành viên

#### A. Kiểm tra thành viên được giới thiệu
- **Bản ghi liên quan:** Chọn bản ghi giới thiệu/thành viên liên quan theo dữ liệu Member được phép xem.
- **Nội dung tự điền:** “Tôi muốn kiểm tra thông tin giới thiệu thành viên”.
- **Admin xử lý:** Kiểm tra liên kết giới thiệu, thời điểm đăng ký và trạng thái ghi nhận; chỉ hiển thị thông tin cá nhân ở mức được phép.

#### B. Thành viên giới thiệu chưa được ghi nhận
- **Bản ghi liên quan:** Chọn bản ghi giới thiệu nếu có; cho phép gửi yêu cầu không có bản ghi.
- **Nội dung tự điền:** “Thành viên tôi giới thiệu chưa được ghi nhận”.
- **Admin xử lý:** Đối chiếu mã giới thiệu, thời điểm đăng ký và quan hệ liên kết.
- **Phối hợp Admin:** Chuyển kỹ thuật/vận hành nếu lỗi liên kết hoặc dữ liệu đăng ký.

#### C. Quyền lợi giới thiệu chưa chính xác
- **Bản ghi liên quan:** Chọn quyền lợi/hoa hồng/ giao dịch liên quan nếu có.
- **Nội dung tự điền:** “Tôi muốn kiểm tra quyền lợi giới thiệu thành viên”.
- **Admin xử lý:** Kiểm tra điều kiện hưởng, chính sách áp dụng tại thời điểm phát sinh và sổ ghi nhận.
- **Hành động:** Điều chỉnh tài chính (nếu có) phải qua phân hệ chuyên trách và audit log, không thao tác trực tiếp trong chat.

### 3.8. Góp ý dịch vụ

#### A. Góp ý trải nghiệm mua sắm
- **Bản ghi liên quan:** Không bắt buộc; có thể chọn đơn hàng nếu góp ý gắn với đơn cụ thể.
- **Nội dung tự điền:** “Tôi muốn góp ý về trải nghiệm mua sắm”.
- **Admin xử lý:** Ghi nhận nội dung, phân loại và chuyển quản lý CSKH/vận hành nếu cần.

#### B. Góp ý chất lượng sản phẩm
- **Bản ghi liên quan:** Có thể chọn đơn hàng/sản phẩm liên quan.
- **Nội dung tự điền:** “Tôi muốn góp ý về chất lượng sản phẩm”.
- **Admin xử lý:** Ghi nhận mô tả và bằng chứng nếu có. Nếu đây thực chất là khiếu nại sản phẩm đã giao, hướng dẫn quy trình Đổi trả; chỉ xử lý trong chat nếu liên quan một yêu cầu đổi trả đã tồn tại.

#### C. Góp ý dịch vụ chăm sóc khách hàng
- **Bản ghi liên quan:** Có thể chọn ticket/cuộc hỗ trợ trước đó nếu hệ thống hỗ trợ.
- **Nội dung tự điền:** “Tôi muốn góp ý về dịch vụ chăm sóc khách hàng”.
- **Admin xử lý:** Ghi nhận nội dung, kiểm tra lịch sử liên quan và chuyển quản lý CSKH khi cần.

### 3.9. Đổi trả / hoàn tiền

#### A. Kiểm tra tình trạng yêu cầu đổi trả
- **Bản ghi liên quan:** Bắt buộc chọn yêu cầu đổi trả đã được tạo.
- **Nội dung tự điền:** “Tôi muốn kiểm tra yêu cầu đổi trả [mã hiển thị]”.
- **Admin xử lý:** Kiểm tra trạng thái, lịch sử, lý do, bằng chứng và bước tiếp theo; phản hồi Member.
- **Hành động:** Không duyệt/từ chối/hoàn tiền trực tiếp trong chat; thao tác ở phân hệ Đổi trả.

#### B. Yêu cầu đổi trả bị từ chối hoặc xử lý sai
- **Bản ghi liên quan:** Bắt buộc chọn yêu cầu đổi trả hiện hữu.
- **Nội dung tự điền:** “Tôi muốn khiếu nại kết quả xử lý yêu cầu đổi trả [mã hiển thị]”.
- **Admin xử lý:** Kiểm tra lý do từ chối, bằng chứng, lịch sử thao tác và chính sách áp dụng.
- **Phối hợp Admin:** Chuyển người/Admin phụ trách phụ trách Đổi trả để rà soát. Chat không tự thay đổi quyết định hoặc phát sinh hoàn tiền.

#### C. Vấn đề trong quá trình đổi trả
- **Bản ghi liên quan:** Bắt buộc chọn yêu cầu đổi trả hiện hữu.
- **Nội dung tự điền:** “Tôi đang gặp vấn đề với yêu cầu đổi trả [mã hiển thị]”.
- **Admin xử lý:** Kiểm tra tiến trình nhận hàng hoàn, vận chuyển, kiểm tra sản phẩm và hoàn tiền/đổi hàng theo trạng thái.
- **Phối hợp Admin:** Chuyển đúng Admin phụ trách đang xử lý công đoạn bị vướng.

**Quy tắc loại trừ:** Nếu Member chưa tạo yêu cầu đổi trả, giao diện không mở form chat cho yêu cầu đổi trả mới. Chỉ hiển thị hướng dẫn và liên kết đến phân hệ Đổi trả. Đơn đã giao khi chọn ở luồng đơn hàng cũng phải được hướng dẫn sang phân hệ này.

### 3.10. Vấn đề khác

#### A. Cần tư vấn thêm
- **Bản ghi liên quan:** Không bắt buộc.
- **Nội dung tự điền:** “Tôi cần được tư vấn thêm về dịch vụ”.
- **Admin xử lý:** Làm rõ nhu cầu, trả lời trong phạm vi hỗ trợ; phân loại lại nếu xác định được nhóm phù hợp.

#### B. Lỗi khi sử dụng hệ thống
- **Bản ghi liên quan:** Không bắt buộc; có thể chọn đơn/giao dịch liên quan.
- **Nội dung tự điền:** “Tôi gặp lỗi khi sử dụng hệ thống”.
- **Thông tin cần thu thập:** Màn hình/chức năng gặp lỗi, mô tả thao tác, thời điểm, ảnh/video lỗi và thiết bị/trình duyệt nếu cần.
- **Phối hợp Admin:** Chuyển kỹ thuật khi lỗi cần kiểm tra log hoặc sửa hệ thống.

#### C. Vấn đề chưa được phân loại
- **Bản ghi liên quan:** Không bắt buộc.
- **Nội dung tự điền:** “Vấn đề của tôi chưa nằm trong các danh mục trên”.
- **Admin xử lý:** Xác định nhóm nghiệp vụ sau khi tiếp nhận; cập nhật phân loại nội bộ và bàn giao cho Admin phụ trách phù hợp nếu cần.

## 4. Quy tắc phối hợp và bàn giao giữa Admin

1. Admin đang xử lý có thể thêm Admin phối hợp hoặc bàn giao toàn bộ ticket cho một Admin khác.
2. Khi chuyển, ticket giữ nguyên ID, Member, bản ghi nghiệp vụ liên quan, tệp đính kèm, toàn bộ tin nhắn và lịch sử thao tác.
3. Ghi nhận Admin bàn giao, Admin tiếp nhận, thời điểm và lý do bàn giao.
4. Ticket giữ nguyên lịch sử và chuyển người phụ trách sang Admin tiếp nhận; không tạo nhóm/phòng ban nghiệp vụ riêng.
5. Admin cũ không còn là người phụ trách chính sau khi chuyển, nhưng vẫn có thể xem lịch sử theo quyền.
6. Nếu không có Admin tiếp nhận phù hợp hoặc bàn giao thất bại, ticket không được mất phân công âm thầm; phải giữ trạng thái hiện tại và báo lỗi rõ ràng.
7. Ticket chưa phân công phải hiển thị trong hàng đợi phù hợp để Admin có quyền tiếp nhận.

## 5. Quy tắc hành động có điều kiện cho Admin

- Không dùng một bộ nút hành động cố định cho mọi ticket.
- Mỗi hành động phải kiểm tra tối thiểu: loại ticket, trạng thái bản ghi nghiệp vụ, trạng thái ticket, quyền/role của Admin và điều kiện nghiệp vụ phía backend.
- Ẩn hoặc vô hiệu hóa hành động không hợp lệ; backend vẫn phải xác thực lại, không chỉ dựa vào việc ẩn nút trên giao diện.
- Chat được phép tra cứu, giải thích, yêu cầu bổ sung bằng chứng, phối hợp/bàn giao giữa Admin, đánh dấu chờ Member và hoàn tất ticket.
- Những thao tác như hoàn tiền, duyệt đổi trả, điều chỉnh số dư, thay đổi số tiền hoa hồng, duyệt/từ chối rút tiền phải đi qua phân hệ nghiệp vụ chuyên trách và quyền tương ứng. Riêng luồng nạp tiền trong 24 giờ có thể thao tác ngay tại ticket: ghi có chỉ khi đối chiếu được giao dịch ngân hàng thực tế khớp mã, số tiền, tài khoản nhận và thời hạn; từ chối bắt buộc có lý do. Backend phải khóa giao dịch và lệnh nạp để ngăn xử lý trùng.

## 6. Quy tắc bằng chứng và an toàn

- Chỉ yêu cầu bằng chứng có liên quan trực tiếp đến vấn đề.
- Không yêu cầu mật khẩu, OTP, mã xác thực, mã PIN hoặc thông tin bí mật đăng nhập.
- Che bớt dữ liệu tài khoản/ngân hàng khi hiển thị cho Admin nếu không cần toàn bộ thông tin.
- Tệp đính kèm phải gắn đúng ticket và có kiểm soát quyền truy cập.
- Mọi quyết định tài chính hoặc thay đổi trạng thái quan trọng phải có audit log: người thao tác, thời điểm, đối tượng, hành động, kết quả và lý do.

## 7. Quy tắc hoàn tất ticket

1. Admin tóm tắt kết quả và hướng xử lý đã cung cấp.
2. Nếu cần Member bổ sung ảnh/chứng từ/thông tin, ticket ở trạng thái chờ Member, chưa đóng.
3. Nếu đã bàn giao cho Admin khác, ticket giữ nguyên lịch sử và chuyển người phụ trách sang Admin tiếp nhận.
4. Nếu đã giải quyết và Member không còn câu hỏi, Admin đánh dấu hoàn tất/đóng.
5. Ticket hoàn tất được thu gọn trong giao diện danh sách; không xóa nội dung hoặc lịch sử.
6. Vấn đề mới phát sinh ở thời điểm khác nên tạo ticket mới thay vì nối vào một ticket cũ đã hoàn tất.

## 8. Tiêu chí nghiệm thu trước khi coi là hoàn thành

- Member chỉ thấy các chủ đề và bản ghi liên quan hợp lệ theo từng luồng.
- Lệnh nạp tiền quá 24 giờ hoặc không còn chờ xử lý không xuất hiện trong bộ chọn của luồng kiểm tra nạp tiền.
- Bộ chọn rút tiền cho phép xem mọi trạng thái.
- Đơn đã giao không thể tạo ticket theo dõi tiến trình; Member được hướng dẫn sang luồng vấn đề sau nhận hàng/Đổi trả.
- Không thể tạo yêu cầu đổi trả mới qua chat; ticket đổi trả chỉ yêu cầu chọn hồ sơ đổi trả hiện hữu.
- Hành động Admin thay đổi theo loại vấn đề, trạng thái và quyền; backend từ chối thao tác trái quy tắc dù gọi API trực tiếp.
- Phối hợp Admin không làm mất ticket, tin nhắn, tệp hoặc lịch sử.
- Ticket hoàn tất được thu gọn nhưng vẫn mở xem được lịch sử.
- Không có thao tác tài chính/đổi trả chuyên trách nào bị thực hiện âm thầm từ chat.
- Nội dung hiển thị cho Member không để lộ ID nội bộ, thông tin nhạy cảm hoặc dữ liệu của Member khác.

## 9. Trạng thái triển khai

Đặc tả đã được ánh xạ vào code trên nhánh `nichan_premium_icondenim`. Các luồng chọn bản ghi, kiểm tra điều kiện và đối soát nạp tiền đang được triển khai theo tài liệu này. Vẫn cần chạy build và kiểm thử tích hợp trên môi trường local trước khi nghiệm thu.
