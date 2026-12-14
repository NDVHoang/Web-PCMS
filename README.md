# Web-PCMS

Đồ án môn **Công nghệ Web và Dịch vụ trực tuyến**. Web-PCMS quản lý lịch khám, spa, lưu trú, hồ sơ thú cưng, đơn thuốc, kho và hóa đơn của trung tâm chăm sóc thú cưng.

| Vai trò | Luồng chính |
| --- | --- |
| Chủ nuôi | Tạo hồ sơ thú cưng, đặt lịch, xem lịch sử, hóa đơn và nhật ký lưu trú |
| Nhân viên | Tiếp nhận lịch hẹn, ghi nhật ký lưu trú, lập hóa đơn và thu tại quầy |
| Bác sĩ | Khám, cập nhật bệnh án, kê đơn và xác nhận hồ sơ |
| Quản trị viên | Quản lý tài khoản, danh mục, tồn kho và xem báo cáo |

Frontend dùng Next.js 16, React 19 và Tailwind CSS. NestJS cung cấp REST API và Swagger. MongoDB replica set lưu dữ liệu nghiệp vụ và hỗ trợ transaction. Redis hỗ trợ phiên đăng nhập và hàng đợi BullMQ.

## Chạy từ clone sạch

Cần Node.js 24 LTS, npm và Docker Compose v2 trở lên. Lượt rà soát trên Windows dùng Node.js 25.8.0, npm 11.11.0 và Docker Compose 5.1.3.

1. Clone repository được cấp quyền và mở thư mục gốc.

   ```powershell
   git clone https://github.com/NDVHoang/Web-PCMS.git
   cd Web-PCMS
   npm ci --prefix backend
   npm ci --prefix frontend
   Copy-Item .env.example .env
   Copy-Item backend/.env.example backend/.env.local
   Copy-Item frontend/.env.local.example frontend/.env.local
   ```

2. Điền mật khẩu Redis cục bộ giống nhau trong `.env` gốc và `backend/.env.local`. Trong backend, đặt riêng `JWT_SECRET`, `JWT_REFRESH_SECRET` và mật khẩu đủ mạnh cho `SEED_PASSWORD`. Có thể phát sinh giá trị ngẫu nhiên bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. MongoDB của Compose chỉ xuất cổng loopback, dành cho demo local. Dùng URI mặc định vào DB `pcms_demo` hoặc một tên bắt đầu bằng `pcms_demo_`. Nếu cổng đã bận, đổi `PCMS_MONGO_PORT` và `PCMS_REDIS_PORT` ở tệp gốc và đổi cổng tương ứng trong URI MongoDB và `REDIS_PORT` ở backend.

3. Chờ hai dịch vụ có trạng thái healthy rồi chạy seed giả lập.

   ```powershell
   docker compose up -d --wait
   docker compose ps
   npm run seed --prefix backend
   ```

   Seed mặc định kiểm tra DB local rỗng, rồi ghi dữ liệu trong một transaction. Chạy lại trên DB đã có dữ liệu sẽ bị từ chối và giữ dữ liệu hiện có. Muốn có bộ demo mới, đổi sang một DB local rỗng với tên `pcms_demo_<tên>`. Script seed cũ có xóa dữ liệu được giới hạn vào DB local `pcms_demo_reset`, kèm cờ `ALLOW_DESTRUCTIVE_SEED=true`.

4. Từ hai terminal ở thư mục gốc, khởi động ứng dụng.

   ```powershell
   npm run start:dev --prefix backend
   npm run dev --prefix frontend
   ```

   Mở [ứng dụng](http://localhost:3000), [đăng nhập](http://localhost:3000/auth/login) và [Swagger](http://localhost:3001/api/docs). API dùng `http://localhost:3001/api/v1`. `NEXT_PUBLIC_API_URL` gồm `/api/v1`; `NEXT_PUBLIC_IMAGE_HOST` nếu đặt thì chỉ gồm origin. Các ảnh upload qua đường dẫn `/uploads/...` trên frontend được chuyển tiếp về máy chủ tệp. Nếu đổi cổng frontend, cập nhật `CORS_ORIGIN` ở backend và giữ nhất quán hostname trong trình duyệt và cấu hình.

5. Dùng bốn tài khoản giả lập bên dưới. Mật khẩu là `SEED_PASSWORD` vừa tạo.

   | Vai trò | Email |
   | --- | --- |
   | Chủ nuôi | `owner@example.invalid` |
   | Nhân viên | `staff@example.invalid` |
   | Bác sĩ | `doctor@example.invalid` |
   | Quản trị viên | `admin@example.invalid` |

## Build và kiểm thử

```powershell
npm run test --prefix backend -- --runInBand
npm run build --prefix backend
npm run build --prefix frontend
npm run start:prod --prefix backend
npm run start --prefix frontend
```

Chạy hai lệnh cuối ở hai terminal riêng sau khi dừng server dev. Next.js tự tạo `next-env.d.ts` khi dev, build hoặc chạy `npx next typegen` trong `frontend/`. Thiết lập biến `NEXT_PUBLIC_*` trước khi build. Khi chạy e2e hiện có, dành một DB demo độc lập đã seed vì test có thao tác xóa dữ liệu. Lệnh là `npm run test:e2e --prefix backend -- --runInBand`.

## Đọc mã nguồn luồng đặt lịch khám

1. Khi chủ nuôi gửi biểu mẫu, [`onSubmitMedical`](frontend/src/app/(with-navbar)/owner/appointments/page.tsx) gọi [`createMedicalAppointment`](frontend/src/services/appointment.service.ts) để gửi `POST /api/v1/medical-appointments` kèm header `x-idempotency-key`.
2. [Controller](backend/src/modules/appointments/appointments.controller.ts) từ chối yêu cầu thiếu header này. Nếu có, controller chuyển dữ liệu đặt lịch và khóa cho [`AppointmentsService.createMedical`](backend/src/modules/appointments/appointments.service.ts).
3. Nếu tìm thấy lịch hẹn có cùng khóa, service trả về mã lịch hẹn cũ với `isDuplicate: true`. Với yêu cầu mới, service kiểm tra thú cưng, bác sĩ và lịch trực. Nếu khung giờ của bác sĩ đã có người đặt, service báo lỗi `SLOT_CONFLICT`.

Xem [bài kiểm thử đặt lịch đồng thời](backend/test/appointments.e2e-spec.ts) để biết cách mô phỏng hai yêu cầu đặt cùng một khung giờ.

## Kịch bản báo cáo

- **5 phút tổng quan.** Nêu bài toán và bốn vai trò. Chủ nuôi tạo hồ sơ, chọn bác sĩ và đặt lịch khám. Nhân viên duyệt và tiếp nhận. Bác sĩ nhập bệnh án và kê đơn. Nhân viên lập hóa đơn, đối chiếu tổng tiền và thu tại quầy. Quản trị viên xem doanh thu.
- **5 phút đào sâu.** Trình diễn kiểm tra dị ứng theo luật khi kê đơn rồi đối chiếu tồn kho sau khi xác nhận đơn. Hiển thị hồ sơ và hóa đơn dùng cùng dữ liệu nghiệp vụ. CDSS hiện dùng luật. Tích hợp AI và triển khai load balancing mới ngoài phạm vi đợt nộp. Tải một backend **chưa đo**.
- **5 phút hỏi đáp.** Chuẩn bị trình bày vai trò của replica set, Redis, giới hạn môi trường demo và cách tra cứu trạng thái thanh toán.

Spa và đặt phòng có luồng riêng. Nhật ký lưu trú mô tả chăm sóc trong thời gian ở phòng. Phần xác nhận bệnh án là thao tác nghiệp vụ của bác sĩ đã đăng nhập. Chọn thu tại quầy cho buổi demo mặc định. VNPay cần cấu hình sandbox hợp lệ và điểm nhận IPN công khai đã đăng ký. Ghi nhận hoàn tiền trong hệ thống là cập nhật nghiệp vụ nội bộ, việc chuyển trả tiền thực hiện riêng.

Giữ repository ở chế độ riêng tư và xác nhận giảng viên có quyền xem repo trước khi nộp.
