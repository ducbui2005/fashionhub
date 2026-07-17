-- Chạy trên phpMyAdmin: chọn DB fashionhub → tab SQL → dán và Go
-- Thêm FK order_items → products để tab Designer vẽ đủ đường nối

USE `fashionhub`;

ALTER TABLE `order_items`
  MODIFY `product_id` int(11) DEFAULT NULL;

SET @fk := (
  SELECT CONSTRAINT_NAME
  FROM information_schema.REFERENTIAL_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'order_items'
    AND REFERENCED_TABLE_NAME = 'products'
  LIMIT 1
);
SET @sql := IF(
  @fk IS NOT NULL,
  CONCAT('ALTER TABLE `order_items` DROP FOREIGN KEY `', @fk, '`'),
  'SELECT ''no old fk'' AS info'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

ALTER TABLE `order_items`
  ADD CONSTRAINT `order_items_ibfk_2`
  FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE SET NULL;
