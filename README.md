# Frontend Cross-Platform (Expo + React Native)

Dự án frontend duy nhất cùng cấp với `einvoice/` (backend NestJS microservices), chạy cả **Web** và **Mobile (Expo Go / Android / iOS)** trên cùng một codebase React Native (`StyleSheet + Theme tokens`).

## Chạy ứng dụng

```bash
cd frontend
```

- **Chạy trên Web (Admin Dashboard):**
  ```bash
  npm run web
  ```
- **Chạy trên Mobile (Expo Go):**
  ```bash
  npx expo start
  ```

## Kiến trúc định tuyến theo nền tảng

- `src/app/(auth)/*`: Giao diện Đăng nhập / Đăng ký dùng chung cho cả Web và Mobile.
- `src/app/(admin)/*`: Giao diện **Admin Dashboard** (Sidebar responsive + Quản lý Danh mục, Sản phẩm, Hóa đơn, Người dùng) khi mở trên Web (`Platform.OS === 'web'`).
- `src/app/(app)/*`: Giao diện **Mobile App** khi mở trên Expo Go (Android / iOS).

## Biến môi trường

- `EXPO_PUBLIC_API_URL` (tùy chọn): mặc định trên Web/iOS dùng `http://localhost:3300/api/v1`, trên Android Emulator dùng `http://10.0.2.2:3300/api/v1`, và trên Expo Go điện thoại thật tự động suy ra LAN IP từ Expo `hostUri`.
