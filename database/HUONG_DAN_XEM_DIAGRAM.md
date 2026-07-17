# Xem sơ đồ CSDL (Designer) trên phpMyAdmin — FashionHub

## Cách 1: Giữ dữ liệu hiện tại (khuyên dùng)

1. Mở `http://localhost/phpmyadmin`
2. Chọn database **`fashionhub`**
3. Tab **SQL** → mở file `patch_diagram.sql` → copy toàn bộ → **Go**
4. Tab **Thiết kế** / **Designer** (hoặc **Create relation diagram**)

Bạn sẽ thấy các bảng nối nhau:

- `users` → `orders`, `cart`, `wishlist`
- `products` → `inventory`, `cart`, `order_items`, `wishlist`
- `orders` → `order_items`

## Cách 2: Tạo DB mới từ schema (mất dữ liệu cũ)

1. Tạo database `fashionhub` (hoặc xóa DB cũ nếu không cần)
2. Import file **`fashionhub_schema.sql`**
3. Vào tab **Designer**

## Lưu ý

- File export của bạn **thiếu FK** `order_items` → `products` nên Designer không vẽ đủ.
- Sau khi chạy `patch_diagram.sql`, admin vẫn **xóa được sản phẩm** đã từng bán (product_id trong đơn cũ = NULL, vẫn giữ tên/giá trong `product_name`).
