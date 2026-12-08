# English Garden — Lớp học tiếng Anh nội bộ

Bản MVP v0.1. Học sinh tự đăng ký bằng tên đăng nhập/mật khẩu, chọn biệt danh và lớp 1–12. Mỗi ngày có 10 câu luyện theo lớp, ưu tiên lỗi sai gần đây. Có thể luyện bất kỳ lớp khác. Kết quả được chấm và lưu ở Supabase. Admin xem trạng thái mở bài / hoàn thành / chưa học, điểm số và lịch sử từng em.

## Triển khai

1. Tạo project miễn phí trên Supabase. Vào SQL Editor, chạy lần lượt `supabase/schema.sql` và `supabase/seed.sql` (chỉ chạy schema một lần trên project mới).
2. Trong Settings > API, lấy Project URL và **anon key hoặc publishable key**. Điền vào `public/config.js`. KHÔNG dùng service_role hoặc secret key.
3. Vercel: Import repo GitHub này, chọn framework Other, output directory `public`, không cần build. Deploy.
4. Supabase Authentication > URL Configuration: đặt Site URL bằng URL Vercel thực tế. Bật Email/password và tắt Confirm email trong Auth Providers > Email. Tên đăng nhập được ánh xạ nội bộ sang địa chỉ @english-garden.example.com; không gửi email thật. Không thu thập tên thật nếu không cần thiết. Không có khôi phục qua email.
5. Tạo tài khoản Admin qua form đăng ký. Vào SQL Editor và chạy (thay ADMIN_USERNAME bằng tên đăng nhập của Admin):
   ```sql
   insert into public.admins(id)
   select id from auth.users where email = 'ADMIN_USERNAME@english-garden.example.com'
   on conflict do nothing;
   ```
   Đăng xuất và đăng nhập lại: hệ thống sẽ mở trang quản trị. Không cấp quyền Admin từ phía trình duyệt.
6. Kiểm thử bằng hai tài khoản học sinh riêng: tự đăng ký, chọn lớp, nộp bài, vào lớp khác luyện thêm, đăng xuất/đăng nhập, đối chiếu bảng Admin theo ngày.

## Phạm vi bản đầu

- 396 câu hỏi nguyên bản (33 câu mỗi lớp), gồm nhận diện từ vựng, nghe từ bằng giọng đọc thiết bị và ngữ pháp. Đây là bộ khởi đầu, **chưa phải giáo trình phổ thông hoàn chỉnh**, cần giáo viên rà soát.
- Thuật toán ưu tiên câu đã sai trong 30 ngày; chưa sử dụng mô hình AI hoặc dịch vụ chấm phát âm. Chưa có bài tự luận, kiểm tra đầu vào, bài giảng đầy đủ, kiểm tra tuần/tháng.
- Không lưu thời lượng học giả; báo cáo phản ánh việc mở bài và nộp bài thực tế.
- Đăng ký bằng tên đăng nhập công khai. Trước khi dùng với trẻ em, nên giới hạn đăng ký bằng cơ chế mời/kiểm soát phù hợp và rà soát chính sách riêng tư. Không lưu tên hoặc dữ liệu của trẻ thật trong Git.
- Database, Auth và RLS cần được kiểm thử tích hợp sau khi tạo project Supabase. Không tuyên bố đã chạy trên cloud khi chưa triển khai.

## Kiểm tra cục bộ
```sh
node --check public/app.js
node tests/content.test.js
python -m http.server 8080 --directory public
```
Nếu chưa cấu hình Supabase, trang hiển thị thông báo chờ cấu hình.
