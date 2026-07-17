# 🛍️ FashionHub — Website Bán Thời Trang

Dự án web thương mại điện tử bán quần áo thời trang, xây dựng bằng HTML/CSS/JavaScript (frontend) và PHP/MySQL (backend), chạy trên XAMPP.

---

## ✨ Tính năng chính

### 👤 Người dùng
- Đăng ký / Đăng nhập tài khoản
- Xem sản phẩm, lọc theo danh mục & giá
- Tìm kiếm sản phẩm với gợi ý tức thì
- Thêm vào giỏ hàng (theo size: S/M/L/XL/XXL)
- Danh sách yêu thích
- Thanh toán (COD / Chuyển khoản), lưu địa chỉ giao hàng
- Theo dõi trạng thái đơn hàng theo từng bước (như Shopee)

### 🔧 Admin
- Dashboard thống kê: doanh thu, đơn hàng, sản phẩm
- Quản lý sản phẩm: thêm / sửa / xoá
- **Quản lý kho theo size**: xem tồn kho từng size (S/M/L/XL/XXL/Free Size), cập nhật trực tiếp
- Quản lý đơn hàng: xác nhận, cập nhật trạng thái giao hàng, hoàn kho khi huỷ
- Biểu đồ doanh thu theo tháng

---

## 🗂️ Cấu trúc thư mục

```
fashionhub/
├── index.html          # Trang chủ
├── product.html        # Danh sách sản phẩm
├── details.html        # Chi tiết sản phẩm
├── cart.html           # Giỏ hàng
├── checkout.html       # Thanh toán
├── wishlist.html       # Yêu thích
├── collection.html     # Bộ sưu tập
├── my-orders.html      # Theo dõi đơn hàng
├── admin.html          # Trang quản trị (admin)
├── style.css           # CSS chính
├── auth-modal.css      # CSS modal đăng nhập
├── notify.css          # CSS thông báo
├── data.js             # Load sản phẩm từ API
├── user-data.js        # Quản lý giỏ hàng, wishlist
├── auth-modal.js       # Logic đăng nhập / đăng ký
├── auth-admin.js       # Xác thực admin
├── home.js             # Trang chủ (slider, search)
├── main.js             # Trang sản phẩm
├── details.js          # Chi tiết sản phẩm
├── cart.js             # Giỏ hàng
├── checkout.js         # Thanh toán
├── wishlist.js         # Yêu thích
├── my-orders.js        # Theo dõi đơn hàng
├── collection.js       # Bộ sưu tập
├── inventory-store.js  # Quản lý kho (frontend)
├── navbar-dropdown.js  # Dropdown navbar
└── api/
    ├── config.php          # Kết nối MySQL
    ├── config.example.php  # Mẫu cấu hình (không chứa mật khẩu)
    ├── auth.php            # Đăng ký / Đăng nhập
    ├── products.php        # CRUD sản phẩm
    ├── inventory.php       # Quản lý kho theo size
    ├── cart.php            # Giỏ hàng
    ├── checkout.php        # Thanh toán (đồng bộ tồn kho)
    ├── orders.php          # Đơn hàng
    ├── users.php           # Hồ sơ người dùng
    ├── wishlist.php        # Yêu thích
    ├── stats.php           # Thống kê doanh thu (admin)
    ├── delete-product.php  # Xoá sản phẩm (admin)
    └── helpers.php         # Hàm dùng chung
```

---

## ⚙️ Hướng dẫn cài đặt

### Yêu cầu
- [XAMPP](https://www.apachefriends.org/) (Apache + MySQL + PHP 7.4+)
- Trình duyệt hiện đại (Chrome, Firefox, Edge)

### Các bước

**1. Clone repo**
```bash
git clone https://github.com/your-username/fashionhub.git
```

**2. Copy vào thư mục XAMPP**
```
C:\xampp\htdocs\fashionhub\
```

**3. Tạo database**
- Mở XAMPP → Start **Apache** + **MySQL**
- Vào `http://localhost/phpmyadmin`
- Tạo database tên `fashionhub`
- Import file `fashionhub_inventory.sql`

**4. Cấu hình database**
```bash
cp api/config.example.php api/config.php
```
Sửa `api/config.php` nếu cần (mặc định XAMPP: user=`root`, pass=`""`).

**5. Mở trình duyệt**
```
http://localhost/fashionhub/
```

---

## 🔑 Tài khoản demo

| Vai trò | Email | Mật khẩu |
|---------|-------|-----------|
| Admin | `admin@fashionhub.com` | `admin123` |
| User | Đăng ký tài khoản mới | — |

---

## 🛠️ Công nghệ sử dụng

| Phần | Công nghệ |
|------|-----------|
| Frontend | HTML5, CSS3, JavaScript (Vanilla) |
| Backend | PHP 8.x |
| Database | MySQL (qua phpMyAdmin) |
| Server | Apache (XAMPP) |
| Icons | Font Awesome 6 |
| Fonts | Google Fonts (Playfair Display, DM Sans, Be Vietnam Pro) |

---

## 📸 Tính năng nổi bật

- **Kho hàng theo size**: Admin xem được từng size còn bao nhiêu, nhập kho trực tiếp, cảnh báo sắp hết / hết hàng
- **Đồng bộ tồn kho**: Khi đặt hàng, hệ thống tự trừ tồn kho theo đúng size; khi huỷ đơn, tự hoàn kho
- **Theo dõi đơn hàng**: Giao diện timeline từng bước như Shopee
- **Auth phân quyền**: Admin tự động redirect sang trang quản trị sau khi đăng nhập

---

## 📝 Ghi chú

- Dự án sử dụng `localStorage` để lưu session phía frontend, kết hợp API PHP/MySQL phía backend
- File `api/config.php` **không được commit** lên Git (đã có trong `.gitignore`)
- Tài khoản admin demo hoạt động cả khi không có backend (fallback frontend)
