# Kiểm thử nghiệp vụ đặt lịch

Bộ kiểm thử [AppointmentsService](../backend/src/modules/appointments/appointments.service.spec.ts) chạy trực tiếp các phương thức của service. Mỗi ca tạo lại dữ liệu giả cho Mongoose, nhật ký và thông báo. Không cần Docker, tài khoản, seed hay kết nối cơ sở dữ liệu.

## Cách chạy

Dùng Node.js 24 và chạy từ thư mục gốc của repository.

```powershell
npm ci --prefix backend
npm test --prefix backend -- appointments.service.spec --runInBand --coverage --collectCoverageFrom=modules/appointments/appointments.service.ts --coverageReporters=text-summary
npm test --prefix backend -- --runInBand
npm run build --prefix backend
```

## Các quy tắc đã kiểm tra

| Nhóm | Số ca | Kết quả mong đợi |
| --- | ---: | --- |
| Tra cứu | 4 | Chỉ lấy bác sĩ hoặc nhân viên đang hoạt động. Tìm theo QR ngắn hoặc chuỗi có dạng ObjectId. |
| Đặt lịch khám | 3 | Lưu đúng chủ, bác sĩ và thời lượng 30 phút. Dừng khi thiếu thú cưng hoặc bác sĩ. |
| Ca làm việc | 9 | Kiểm tra phép đã duyệt, lịch trực, đúng thứ, ngày nghỉ và biên của ca. Ca 08:00–12:00 nhận lịch 11:30 và từ chối 11:31. |
| Yêu cầu trùng | 4 | Trả lại mã QR khi gửi lại cùng khóa. Báo xung đột khi trùng giờ hoặc khi MongoDB trả lỗi 11000. Giữ nguyên lỗi khác. |
| Chủ nuôi hủy lịch | 5 | Kiểm tra quyền sở hữu, trạng thái và nhật ký sau khi hủy. |
| Tiếp nhận | 6 | Kiểm tra hai loại lịch, cân nặng, thông báo và ngăn tiếp nhận lần hai. |
| Spa | 7 | Kiểm tra giá và thời lượng ở ngưỡng 4 kg với mèo và 10 kg với chó. Từ chối sai loài, thiếu mức giá hoặc dịch vụ không còn hoạt động. |

## Kết quả trên nhánh kiểm thử

38/38 ca mới và 59/59 ca của toàn bộ 5 bộ unit test backend đạt. Build NestJS thành công.

| Phạm vi đo riêng cho `appointments.service.ts` | Đạt | Tỷ lệ |
| --- | ---: | ---: |
| Câu lệnh | 193/529 | 36,48% |
| Nhánh điều kiện | 88/319 | 27,58% |
| Hàm | 14/41 | 34,14% |
| Dòng | 184/500 | 36,80% |

Kết quả đo gồm cả các hàm ngoài phạm vi trên như hàng đợi, lịch tổng hợp và tái khám. Các test mô phỏng lỗi ghi trùng. Để kiểm chứng tranh chấp thật giữa hai yêu cầu HTTP, cần chạy bộ e2e trên cơ sở dữ liệu demo riêng theo [README](../README.md).
