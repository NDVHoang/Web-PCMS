# Xuất báo cáo Excel từ Dashboard quản trị

## Cách dùng

1. Đăng nhập bằng tài khoản quản trị và mở `/admin/dashboard`.
2. Chọn **7 ngày qua**, **30 ngày qua**, **Tháng này** hoặc **Năm nay**. Khoảng thời gian tính cả hai ngày đầu và cuối. Ví dụ, khi hôm nay là 14/12/2026, bộ lọc 7 ngày lấy từ 08/12 đến 14/12.
3. Chọn **Xuất Excel** và kiểm tra hai mốc ngày trong hộp thoại.
4. Giữ các trang tính cần dùng và chọn **Tải xuống**. Ví dụ tên tệp là `PCMS_2026-12-08_2026-12-14.xlsx`.

| Trang tính | Nội dung và cách đối chiếu |
| --- | --- |
| Tổng quan | Tổng doanh thu, số hồ sơ thú cưng mới và tối đa hai bệnh phổ biến trên Dashboard. |
| Doanh thu | Doanh thu theo ngày hoặc tháng theo cách nhóm của API. Tiền là giá trị số để có thể tính tổng trong Excel. |
| Thú cưng mới | Số hồ sơ tạo trong từng kỳ. |
| Dịch vụ | Số giao dịch và doanh thu của các nhóm đang hiển thị. API trả về tối đa 5 nhóm trước khi Dashboard gộp tiền đặt cọc vào lưu trú. |

Bộ lọc lấy ngày theo lịch của trình duyệt. Backend hiện diễn giải ngày đầu và cuối theo UTC. Tệp dùng dữ liệu tổng hợp Dashboard đã tải, không gọi API lần nữa. Trang Dịch vụ có giới hạn số nhóm nên tổng các dòng có thể thấp hơn tổng doanh thu.

## Khi dữ liệu trống hoặc gặp lỗi

- Nếu không có giao dịch trong kỳ, trang tính tương ứng ghi **Không có dữ liệu trong kỳ**. Giá trị bằng 0 từ API vẫn được giữ nguyên.
- Khi chưa chọn trang tính nào, nút tải bị vô hiệu hóa.
- Nếu một yêu cầu báo cáo thất bại, Dashboard hiển thị cảnh báo và tạm ẩn chức năng xuất. Tải lại trang sau khi kết nối được khôi phục.
- Nếu gặp lỗi khi tạo tệp, có thể thử lại trong hộp thoại.

## Kiểm tra trên nhánh tính năng

Dùng Node.js 24 và chạy từ thư mục gốc.

```powershell
npm ci --prefix frontend
npm run test:reports --prefix frontend
npm run build --prefix frontend
```

Sáu ca kiểm thử bao gồm ranh giới ngày, đọc lại bốn trang tính, thứ tự và lựa chọn trang, nhãn dạng công thức, kết quả trống và trường hợp không chọn trang nào. Mã kiểm thử nằm trong [report-export.test.mjs](../frontend/test/report-export.test.mjs).

Đã kiểm tra bản build trên Chrome với phản hồi API giả lập. Có thể đối chiếu thủ công trên môi trường demo theo [README](../README.md).

1. Tải đủ bốn trang tính, đối chiếu số tiền và số hồ sơ với Dashboard.
2. Trên màn hình hẹp, bỏ chọn tất cả, sau đó chỉ chọn Doanh thu. Mở tệp tải xuống và xác nhận chỉ có một trang.
3. Thử một kỳ không có giao dịch và kiểm tra thông báo trên trang Doanh thu.
