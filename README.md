# E-Invoice & E-Commerce Frontend (Expo + React Native)

Ứng dụng đa nền tảng (**Web**, **Android**, **iOS**) xây dựng bằng **Expo**, **React Native** và **Expo Router**, kết nối trực tiếp với Backend API Gateway (`einvoice` BFF).

Dự án tích hợp hai phân hệ trong cùng một ứng dụng và tự động điều hướng theo vai trò người dùng:
- **Storefront (`(shop)`):** Trải nghiệm mua sắm cho Khách hàng (duyệt danh mục, tìm kiếm, chi tiết sản phẩm & đánh giá, giỏ hàng Guest/User, thanh toán Stripe/COD, theo dõi đơn hàng, sổ địa chỉ Việt Nam và **AI Shopping Assistant**).
- **Admin Portal (`admin`):** Cổng quản trị cho Nhân sự / Kế toán / Quản trị viên (Dashboard tổng quan, Danh mục, Sản phẩm & biến thể, Tồn kho, Đơn hàng, Hóa đơn điện tử, Người dùng, **AI Ops** và **Admin Agent**).

---

## Mục lục

- [Tech Stack](#tech-stack)
- [Cấu trúc dự án](#cấu-trúc-dự-án)
- [Phân hệ & Màn hình chính](#phân-hệ--màn-hình-chính)
- [Cấu hình môi trường & Kết nối Backend](#cấu-hình-môi-trường--kết-nối-backend)
- [Hướng dẫn cài đặt & Chạy ứng dụng](#hướng-dẫn-cài-đặt--chạy-ứng-dụng)
- [Scripts hỗ trợ](#scripts-hỗ-trợ)

---

## Tech Stack

### Core & Navigation
- **Framework:** Expo (`~58.1.4`), React (`19.3.0`), React Native (`0.88.2`), React Native Web (`~0.21.4`)
- **Language:** TypeScript (`~6.0.3`, `strict: true`)
- **Routing:** `expo-router` (`~58.1.1`) với Typed Routes & React Compiler (`app.json`)
- **Navigation & Layout Primitives:** `react-native-screens`, `react-native-safe-area-context`, `react-native-gesture-handler`

### UI, Styling & Animation
- **Styling:** `StyleSheet` kết hợp Design Tokens (`Colors`, `Spacing`, `Radii`, `Typography`, `Layout` trong `src/constants/theme.ts`), hỗ trợ tự động **Light / Dark mode**
- **Icons & Media:** `@expo/vector-icons` (`Ionicons`), `@expo/ui`, `expo-image`, `expo-symbols`, `expo-glass-effect`
- **Animation:** `react-native-reanimated` (`4.7.1`), `react-native-worklets`

### State, API & Storage
- **State Management:** React Context API (`AuthProvider`, `ShopProvider`, `ToastProvider`, `AdminAgentProvider`)
- **HTTP Client:** `axios` (`^1.22.0`) với Bearer JWT interceptor và xử lý hết hạn phiên (`401`)
- **Persistent Storage:** `expo-secure-store` (Native iOS/Android) và `localStorage` (Web) cho Access/Refresh Token & `guestId`
- **External & Device APIs:** `expo-constants`, `expo-device`, `expo-web-browser` (Stripe Checkout flow), Vietnam Provinces Open API

### Code Quality & Tooling
- **Linting:** ESLint qua `expo lint`
- **Bundler:** Metro Bundler (`expo start`)

---

## Cấu trúc dự án

```text
frontend/
├── assets/                     # Icon, splash screen, hình ảnh & tab icons
├── scripts/                    # Script tiện ích (reset-project.js)
├── src/
│   ├── app/                    # File-based routing (Expo Router)
│   │   ├── _layout.tsx         # Root layout, bọc Providers & điều hướng theo Auth/Role
│   │   ├── (auth)/             # Nhóm màn hình đăng nhập & đăng ký
│   │   │   ├── login.tsx       # Đăng nhập khách hàng
│   │   │   ├── register.tsx    # Đăng ký tài khoản mới
│   │   │   └── admin-login.tsx # Đăng nhập cổng quản trị (Staff / Admin)
│   │   ├── (shop)/             # Nhóm màn hình Storefront (Bottom Tabs + AI Chat)
│   │   │   ├── _layout.tsx     # Tab bar + FloatingAiChat
│   │   │   ├── index.tsx       # Trang chủ Storefront
│   │   │   ├── categories.tsx  # Duyệt theo danh mục
│   │   │   ├── search.tsx      # Tìm kiếm & lọc sản phẩm
│   │   │   ├── cart.tsx        # Giỏ hàng (Guest & User)
│   │   │   ├── orders.tsx      # Lịch sử & theo dõi đơn hàng
│   │   │   ├── addresses.tsx   # Sổ địa chỉ giao hàng
│   │   │   ├── profile.tsx     # Hồ sơ cá nhân & tài khoản
│   │   │   └── product/[id].tsx# Chi tiết sản phẩm, biến thể & đánh giá (AI summary)
│   │   └── admin/              # Nhóm màn hình Admin Portal
│   │       ├── _layout.tsx     # AdminAgentProvider + AdminShell (Sidebar / Drawer)
│   │       ├── index.tsx       # Tổng quan hệ thống
│   │       ├── categories.tsx  # Quản lý danh mục
│   │       ├── products.tsx    # Quản lý sản phẩm & SKU
│   │       ├── inventory.tsx   # Quản lý tồn kho & biến động kho
│   │       ├── orders.tsx      # Quản lý & xử lý đơn hàng
│   │       ├── invoices.tsx    # Quản lý & phát hành hóa đơn điện tử
│   │       ├── ai-ops.tsx      # Giám sát AI Ops, daily insights, logs & settings
│   │       └── users.tsx       # Quản lý người dùng & phân quyền
│   ├── components/
│   │   ├── admin/              # AdminShell, Agent panel, AI Ops, Categories, Products, Inventory, Orders modals
│   │   ├── auth/               # LoginScreenView
│   │   ├── shop/               # AI Chat (FloatingAiChat, markdown, product/checkout cards), Orders, Product, Checkout modal, VN Address fields
│   │   └── ui/                 # UI primitives (AppButton, AppInput, AuthHeader, ScreenContainer, StatusBanner, TactilePressable)
│   ├── config/
│   │   └── env.ts              # Tự động resolve URL BFF & Vietnam Provinces API
│   ├── constants/
│   │   └── theme.ts            # Bảng màu Light/Dark, spacing, typography & layout tokens
│   ├── contexts/               # AuthContext, ShopContext, ToastContext, AdminAgentContext
│   ├── hooks/                  # useTheme, useColorScheme
│   ├── services/
│   │   ├── api/                # Axios client & API modules (auth, product, category, inventory, cart, order, payment, invoice, address, review, ai, ai-ops, vn-provinces)
│   │   └── storage/            # token-storage.ts, guest-storage.ts
│   ├── styles/                 # StyleSheet tách riêng cho các màn hình phức tạp
│   ├── types/                  # TypeScript interfaces cho từng domain
│   └── utils/                  # JWT decode, format sản phẩm & đơn hàng
├── .env.example
├── app.json
├── package.json
└── tsconfig.json
```

---

## Phân hệ & Màn hình chính

### 1. Luồng điều hướng theo vai trò (`src/app/_layout.tsx`)
- **Chưa đăng nhập:** Cho phép truy cập tự do các màn hình trong `(shop)` với `guestId`; truy cập `admin` sẽ tự động chuyển hướng sang `/(auth)/admin-login`.
- **Customer:** Điều hướng vào `(shop)` và chặn truy cập các route `admin`.
- **Staff / Accountant / Administrator:** Điều hướng vào `/admin` với giao diện `AdminShell` (hỗ trợ cả Sidebar trên Web/Desktop và Drawer trên Mobile).

### 2. Tính năng nổi bật
- **AI Shopping Assistant (`components/shop/ai-chat/`):** Nút chat nổi trong Storefront hỗ trợ tư vấn sản phẩm, render Markdown, hiển thị thẻ sản phẩm và thẻ checkout trực tiếp trong hội thoại.
- **Admin AI Ops & Admin Agent (`admin/ai-ops.tsx`, `components/admin/agent/`):** Bảng điều khiển vận hành AI cho quản trị viên (tổng quan, daily insights, duyệt logs, cấu hình settings và trợ lý thao tác).
- **Đánh giá sản phẩm có AI Summary (`components/shop/product/`):** Xem đánh giá theo đơn hàng đã mua và tóm tắt đánh giá bằng AI.
- **Sổ địa chỉ hành chính Việt Nam (`components/shop/vn-address-fields.tsx`):** Tích hợp API hành chính Việt Nam (Tỉnh/Thành, Quận/Huyện, Phường/Xã).

---

## Cấu hình môi trường & Kết nối Backend

Tham khảo file `.env.example` để tạo `.env` nếu cần ghi đè cấu hình mặc định:

```env
# Ghi đè URL Backend BFF (không bắt buộc khi chạy dev)
# EXPO_PUBLIC_API_URL=http://localhost:3300/api/v1

# API địa giới hành chính Việt Nam
EXPO_PUBLIC_VN_PROVINCES_API_URL=https://provinces.open-api.vn/api/v1
```

Khi không cấu hình `EXPO_PUBLIC_API_URL`, hàm `getDefaultApiBaseUrl()` trong `src/config/env.ts` sẽ tự động chọn địa chỉ BFF phù hợp theo nền tảng:
- **Web / iOS Simulator:** `http://localhost:3300/api/v1`
- **Android Emulator:** `http://10.0.2.2:3300/api/v1`
- **Expo Go (thiết bị thật qua LAN):** Tự động lấy IP máy host từ `Constants.expoConfig.hostUri` với cổng `3300` (`/api/v1`)

---

## Hướng dẫn cài đặt & Chạy ứng dụng

### 1. Yêu cầu trước khi chạy
- Đã cài đặt **Node.js** và **npm**
- Đã khởi động Backend `einvoice` (ít nhất service `bff` lắng nghe ở cổng `3300` cùng các service liên quan)

### 2. Cài đặt dependencies

```sh
cd frontend
npm install
```

### 3. Khởi chạy ứng dụng

```sh
# Chạy trên trình duyệt (Web)
npm run web

# Khởi động Expo Dev Server (quét QR bằng Expo Go trên điện thoại)
npm run start

# Mở trực tiếp trên Android Emulator / thiết bị Android
npm run android

# Mở trực tiếp trên iOS Simulator (macOS)
npm run ios
```

---

## Scripts hỗ trợ

| Lệnh | Mô tả |
| :--- | :--- |
| `npm run start` | Khởi động Expo Dev Server (`expo start`) |
| `npm run web` | Chạy ứng dụng trên Web (`expo start --web`) |
| `npm run android` | Chạy ứng dụng trên Android (`expo start --android`) |
| `npm run ios` | Chạy ứng dụng trên iOS (`expo start --ios`) |
| `npm run lint` | Kiểm tra ESLint theo chuẩn Expo (`expo lint`) |
