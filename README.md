# Frontend Admin Portal (Expo + React Native)

Ứng dụng quản trị đa nền tảng (Web & Mobile) xây dựng bằng **Expo + React Native** (`StyleSheet + Theme tokens`).

## Chạy ứng dụng

```bash
cd frontend
npm run web      # Mở Admin Portal trên trình duyệt
npx expo start   # Mở trên Expo Go (Android / iOS)
```

## Cấu trúc chính

- `src/app/(auth)/*`: Đăng nhập quản trị (tài khoản được cấp phát).
- `src/app/(admin)/*`: Giao diện Admin Dashboard (Tổng quan, Danh mục, Sản phẩm, Hóa đơn, Tài khoản nhân sự).
- `src/services/api/*`: Giao tiếp REST API với backend (`http://localhost:3300/api/v1` hoặc `EXPO_PUBLIC_API_URL`).
