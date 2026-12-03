// Địa chỉ Keycloak mà TRÌNH DUYỆT truy cập được (không phải địa chỉ nội bộ trong Docker).
// Dùng || (không phải ??) để chuỗi rỗng từ build-arg cũng rơi về giá trị dev.
export const KEYCLOAK_URL = (import.meta.env.VITE_KEYCLOAK_URL || 'http://localhost:8081').replace(/\/+$/, '')
export const REALM = 'edunest'
export const CLIENT_ID = 'edunest-web'