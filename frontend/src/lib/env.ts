/**
 * Chế độ demo (mock) CHỈ tồn tại khi chạy `npm run dev`. Bản build production luôn tắt,
 * nên người dùng thật không bao giờ thấy dữ liệu mẫu hay bỏ qua được đăng nhập.
 * Muốn dev với backend thật: VITE_USE_MOCK=false npm run dev
 */
export const USE_MOCK: boolean = import.meta.env.DEV && import.meta.env.VITE_USE_MOCK !== 'false'