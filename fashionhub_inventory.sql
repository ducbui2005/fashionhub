-- ============================================================
-- FASHIONHUB — Database đầy đủ
-- Import vào phpMyAdmin: chọn DB fashionhub > tab Nhập > chọn file này
-- ============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- Bảng users
CREATE TABLE IF NOT EXISTS `users` (
    `id`         INT PRIMARY KEY AUTO_INCREMENT,
    `name`       VARCHAR(255) NOT NULL,
    `email`      VARCHAR(255) NOT NULL UNIQUE,
    `phone`      VARCHAR(20) DEFAULT '',
    `password`   VARCHAR(255) NOT NULL,
    `address`    TEXT DEFAULT NULL,
    `role`       ENUM('user','admin') DEFAULT 'user',
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Bảng products
CREATE TABLE IF NOT EXISTS `products` (
    `id`          INT PRIMARY KEY AUTO_INCREMENT,
    `name`        VARCHAR(255) NOT NULL,
    `category`    ENUM('shirt','pants','access') NOT NULL,
    `price`       INT NOT NULL DEFAULT 0,
    `img`         TEXT,
    `is_new`      TINYINT(1) DEFAULT 0,
    `rating`      TINYINT DEFAULT 5,
    `stock`       INT DEFAULT 0,
    `description` TEXT,
    `created_at`  DATETIME DEFAULT CURRENT_TIMESTAMP,
    `updated_at`  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Bảng inventory (kho theo size)
CREATE TABLE IF NOT EXISTS `inventory` (
    `id`         INT PRIMARY KEY AUTO_INCREMENT,
    `product_id` INT NOT NULL,
    `size`       VARCHAR(20) NOT NULL DEFAULT '',
    `quantity`   INT NOT NULL DEFAULT 0,
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY `uq_product_size` (`product_id`, `size`),
    CONSTRAINT `fk_inv_product` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Bảng cart
CREATE TABLE IF NOT EXISTS `cart` (
    `id`         INT PRIMARY KEY AUTO_INCREMENT,
    `user_id`    INT NOT NULL,
    `product_id` INT NOT NULL,
    `size`       VARCHAR(20) NOT NULL DEFAULT '',
    `quantity`   INT NOT NULL DEFAULT 1,
    `added_at`   DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY `unique_cart_item` (`user_id`, `product_id`, `size`),
    CONSTRAINT `fk_cart_user`    FOREIGN KEY (`user_id`)    REFERENCES `users`(`id`)    ON DELETE CASCADE,
    CONSTRAINT `fk_cart_product` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Bảng orders
CREATE TABLE IF NOT EXISTS `orders` (
    `id`              INT PRIMARY KEY AUTO_INCREMENT,
    `user_id`         INT DEFAULT NULL,
    `customer_name`   VARCHAR(255),
    `customer_phone`  VARCHAR(20),
    `customer_email`  VARCHAR(255),
    `address`         TEXT,
    `payment_method`  ENUM('cod','transfer') DEFAULT 'cod',
    `total_amount`    INT DEFAULT 0,
    `status`          ENUM('pending','confirmed','shipping','delivered','cancelled') DEFAULT 'pending',
    `created_at`      DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_order_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Bảng order_items
CREATE TABLE IF NOT EXISTS `order_items` (
    `id`           INT PRIMARY KEY AUTO_INCREMENT,
    `order_id`     INT NOT NULL,
    `product_id`   INT DEFAULT NULL,
    `size`         VARCHAR(20) NOT NULL DEFAULT '',
    `product_name` VARCHAR(255) NOT NULL DEFAULT '',
    `price`        INT NOT NULL DEFAULT 0,
    `quantity`     INT NOT NULL DEFAULT 1,
    CONSTRAINT `fk_oi_order` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Bảng wishlist
CREATE TABLE IF NOT EXISTS `wishlist` (
    `id`         INT AUTO_INCREMENT PRIMARY KEY,
    `user_id`    INT NOT NULL,
    `product_id` INT NOT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY `uq_user_product` (`user_id`, `product_id`),
    CONSTRAINT `fk_wl_user`    FOREIGN KEY (`user_id`)    REFERENCES `users`(`id`)    ON DELETE CASCADE,
    CONSTRAINT `fk_wl_product` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- DỮ LIỆU MẪU
-- ============================================================

INSERT INTO `products` (`id`,`name`,`category`,`price`,`img`,`is_new`,`rating`,`stock`) VALUES
(1,'Áo Sơ Mi Oxford','shirt',450000,'https://media.routine.vn/1600x1200/prod/media/7024e84a-6737-4add-849b-ba14bd386821.webp',1,5,88),
(2,'Áo Thun Cotton Basic','shirt',199000,'https://cf.shopee.vn/file/1f743b76ff4b5a842409d9a04fd3de92',0,4,153),
(3,'Áo Polo Pro-Max','shirt',320000,'https://mcdn.coolmate.me/image/December2024/ao-polo-the-thao-pro-active-1595-thoang-khi-ex-dry-phoi-mau_(5).jpg',1,5,65),
(4,'Áo Hoodie Streetwear','shirt',550000,'https://www.acfc.com.vn/acfc_wp/wp-content/uploads/2023/09/ao-hoodie-2.webp',0,4,95),
(5,'Áo Khoác Gió','shirt',750000,'https://www.chapi.vn/img/product/2020/10/3/ao-khoac-gio-nam-kpb-sport-23-new.jpg',1,5,49),
(6,'Áo Len Cardigan','shirt',420000,'https://5sfashion.vn/storage/upload/images/ckeditor/RsDwUll4vFt344eJIpIWGhefADmD8ULy8qkQDpju.jpg',0,4,60),
(7,'Áo Tanktop Thể Thao','shirt',150000,'https://product.hstatic.net/200000472743/product/untitled_session4731__1__0d2945c183e8482fa3545b0bf66ac3ce_master.jpg',0,3,132),
(8,'Áo Sơ Mi Họa Tiết','shirt',380000,'https://down-vn.img.susercontent.com/file/vn-11134207-7r98o-lz1cod585k5p06',1,4,78),
(9,'Quần Jean Slimfit','pants',650000,'https://buggy.yodycdn.com/images/product/9e7a2a71d8302025b98646a2bf46621a.webp',0,5,61),
(10,'Quần Kaki Chino','pants',420000,'https://down-vn.img.susercontent.com/file/vn-11134207-7r98o-lvq26ld9h56h68',1,4,87),
(11,'Quần Short Kaki','pants',280000,'https://down-vn.img.susercontent.com/file/vn-11134207-7qukw-lgdm2xpsp1brfb',0,4,97),
(12,'Quần Jogger Nỉ','pants',350000,'https://pos.nvncdn.com/be3159-662/ps/20220922_rxEZc6eS78hK8ambfrzbTUwZ.jpg',1,5,118),
(13,'Quần Âu Hàn Quốc','pants',520000,'https://down-vn.img.susercontent.com/file/vn-11134207-7qukw-lgmjbmodmxo31c',0,5,43),
(14,'Quần Cargo Pants','pants',480000,'https://down-vn.img.susercontent.com/file/vn-11134207-7r98o-lvyhdbgzjeftfa',1,4,58),
(15,'Quần Đùi Tập Gym','pants',180000,'https://cf.shopee.vn/file/e5e588a21d0d414296ff31d61a915bf2',0,3,156),
(16,'Thắt Lưng Da','access',850000,'https://lh4.googleusercontent.com/n6g1hX2jMqfCirizMT5tBNsLhkdP9FjjNMX851fyxNmm8S-6gCRwhqxfx6XNpIeFJy6uStQnZjjBTqupqV-4TjmTJlAhVBKWKLB1aDWYVGDgCHyVt9_0kd_ovBCLXdW9X5PaRpJYhlSxHUpHkiB3Z7w',1,5,25),
(17,'Mũ Beanie Len','access',120000,'https://down-vn.img.susercontent.com/file/vn-11134201-7r98o-lq1uyv0r3n0750',0,4,60),
(18,'Ví Da Cầm Tay','access',950000,'https://tuida.com.vn/wp-content/uploads/2020/11/Vi-Da-Nam-Cam-Tay-SVB12-Brown.jpg',1,5,18),
(19,'Vớ (Tất) Khử Mùi','access',50000,'https://tse2.mm.bing.net/th/id/OIP.wRCoNjHWHJAAL1KxjzFGoAHaHa?pid=Api&P=0&h=180',0,5,200),
(20,'Kính Mát Phi Công','access',1250000,'https://down-vn.img.susercontent.com/file/vn-11134207-7r98o-lo1clsxtylm551',1,5,15);

-- Kho hàng theo size (inventory)
INSERT INTO `inventory` (`product_id`,`size`,`quantity`) VALUES
-- Áo (shirt) — S/M/L/XL/XXL
(1,'S',15),(1,'M',32),(1,'L',28),(1,'XL',10),(1,'XXL',3),
(2,'S',40),(2,'M',55),(2,'L',30),(2,'XL',20),(2,'XXL',8),
(3,'S',12),(3,'M',25),(3,'L',18),(3,'XL',7),(3,'XXL',3),
(4,'S',20),(4,'M',35),(4,'L',22),(4,'XL',12),(4,'XXL',6),
(5,'S',8),(5,'M',18),(5,'L',15),(5,'XL',6),(5,'XXL',2),
(6,'S',10),(6,'M',22),(6,'L',16),(6,'XL',8),(6,'XXL',4),
(7,'S',30),(7,'M',45),(7,'L',35),(7,'XL',15),(7,'XXL',7),
(8,'S',18),(8,'M',28),(8,'L',20),(8,'XL',9),(8,'XXL',3),
-- Quần (pants) — S/M/L/XL/XXL
(9,'S',10),(9,'M',22),(9,'L',18),(9,'XL',8),(9,'XXL',3),
(10,'S',15),(10,'M',30),(10,'L',25),(10,'XL',12),(10,'XXL',5),
(11,'S',20),(11,'M',35),(11,'L',28),(11,'XL',10),(11,'XXL',4),
(12,'S',25),(12,'M',40),(12,'L',32),(12,'XL',15),(12,'XXL',6),
(13,'S',8),(13,'M',16),(13,'L',12),(13,'XL',5),(13,'XXL',2),
(14,'S',12),(14,'M',20),(14,'L',16),(14,'XL',7),(14,'XXL',3),
(15,'S',35),(15,'M',50),(15,'L',40),(15,'XL',18),(15,'XXL',8) ,
-- Phụ kiện — Free Size
(16,'Free Size',25),
(17,'Free Size',60),
(18,'Free Size',18),
(19,'Free Size',200),
(20,'Free Size',15);

SET FOREIGN_KEY_CHECKS = 1;
