<?php

function mapProductRow(array $row): array
{
    return [
        'id'       => (int)$row['id'],
        'name'     => $row['name'],
        'category' => $row['category'],
        'price'    => (int)$row['price'],
        'img'      => $row['img'] ?? '',
        'isNew'    => (bool)($row['is_new'] ?? 0),
        'rating'   => (int)($row['rating'] ?? 5),
        'stock'    => (int)($row['stock'] ?? 0),
    ];
}

function mapProductInput(array $data): array
{
    return [
        'name'     => trim($data['name'] ?? ''),
        'category' => $data['category'] ?? 'shirt',
        'price'    => (int)($data['price'] ?? 0),
        'img'      => trim($data['img'] ?? ''),
        'is_new'   => !empty($data['isNew']) ? 1 : 0,
        'rating'   => max(1, min(5, (int)($data['rating'] ?? 5))),
        'stock'    => (int)($data['stock'] ?? 0),
    ];
}

function fetchInventoryByProduct(mysqli $conn, int $productId): array
{
    $bySize = [];
    $stmt = $conn->prepare('SELECT size, quantity FROM inventory WHERE product_id = ? ORDER BY size');
    if (!$stmt) {
        return $bySize;
    }
    $stmt->bind_param('i', $productId);
    $stmt->execute();
    $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    foreach ($rows as $row) {
        $bySize[$row['size']] = (int)$row['quantity'];
    }
    return $bySize;
}

function sumInventory(array $bySize): int
{
    return array_sum(array_map('intval', $bySize));
}

function syncProductStock(mysqli $conn, int $productId, int $stock): void
{
    $stmt = $conn->prepare('UPDATE products SET stock = ? WHERE id = ?');
    $stmt->bind_param('ii', $stock, $productId);
    $stmt->execute();
}

function saveInventorySizes(mysqli $conn, int $productId, array $sizes): int
{
    $del = $conn->prepare('DELETE FROM inventory WHERE product_id = ?');
    $del->bind_param('i', $productId);
    $del->execute();

    $sum = 0;
    $ins = $conn->prepare('INSERT INTO inventory (product_id, size, quantity) VALUES (?, ?, ?)');
    foreach ($sizes as $size => $qty) {
        $qty = max(0, (int)$qty);
        $sum += $qty;
        $sizeStr = (string)$size;
        $ins->bind_param('isi', $productId, $sizeStr, $qty);
        $ins->execute();
    }
    syncProductStock($conn, $productId, $sum);
    return $sum;
}

function fetchAllInventoryGrouped(mysqli $conn): array
{
    $map = [];
    $res = $conn->query('SELECT product_id, size, quantity FROM inventory ORDER BY product_id, size');
    if (!$res) {
        return $map;
    }
    while ($row = $res->fetch_assoc()) {
        $pid = (int)$row['product_id'];
        if (!isset($map[$pid])) {
            $map[$pid] = [];
        }
        $map[$pid][$row['size']] = (int)$row['quantity'];
    }
    return $map;
}

function ensureCartSizeColumn(mysqli $conn): void
{
    $res = $conn->query("SHOW COLUMNS FROM cart LIKE 'size'");
    if ($res && $res->num_rows > 0) {
        return;
    }
    $conn->query("ALTER TABLE cart ADD COLUMN size VARCHAR(20) NOT NULL DEFAULT '' AFTER product_id");
    $idx = $conn->query("SHOW INDEX FROM cart WHERE Key_name = 'unique_cart_item'");
    if ($idx && $idx->num_rows > 0) {
        $conn->query('ALTER TABLE cart DROP INDEX unique_cart_item');
    }
    $conn->query('ALTER TABLE cart ADD UNIQUE KEY unique_cart_item (user_id, product_id, size)');
}

function getAvailableStock(mysqli $conn, int $productId, string $size = ''): int
{
    $bySize = fetchInventoryByProduct($conn, $productId);
    if ($size !== '' && array_key_exists($size, $bySize)) {
        return (int)$bySize[$size];
    }
    $sum = sumInventory($bySize);
    if ($sum > 0) {
        return $sum;
    }
    $stmt = $conn->prepare('SELECT stock FROM products WHERE id = ?');
    $stmt->bind_param('i', $productId);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    return $row ? (int)$row['stock'] : 0;
}

/**
 * Giỏ hàng + giá/tên từ products + tồn từ inventory (đồng bộ admin / SQL)
 */
function buildCheckoutFromCart(mysqli $conn, int $userId): array
{
    ensureCartSizeColumn($conn);

    $stmt = $conn->prepare("
        SELECT c.id AS cart_id, c.quantity, c.size,
               p.id AS product_id, p.name, p.price, p.img, p.category
        FROM cart c
        INNER JOIN products p ON c.product_id = p.id
        WHERE c.user_id = ?
        ORDER BY c.added_at DESC
    ");
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

    $items  = [];
    $errors = [];
    $total  = 0;

    foreach ($rows as $row) {
        $productId = (int)$row['product_id'];
        $cartId    = (int)$row['cart_id'];
        $qty       = (int)$row['quantity'];
        $size      = (string)($row['size'] ?? '');
        $price     = (int)$row['price'];
        $name      = $row['name'];

        $bySizeRows = fetchInventoryByProduct($conn, $productId);
        if ($size === '' && !empty($bySizeRows)) {
            if (count($bySizeRows) === 1) {
                $size = (string)array_key_first($bySizeRows);
            } else {
                $errors[] = "{$name}: vui lòng chọn size (mua từ trang chi tiết sản phẩm)";
                continue;
            }
        }

        $stock = getAvailableStock($conn, $productId, $size);

        if ($stock <= 0) {
            $errors[] = "{$name}" . ($size ? " (size {$size})" : '') . ': hết hàng trong kho';
            continue;
        }

        if ($qty > $stock) {
            $errors[] = "{$name}" . ($size ? " (size {$size})" : '') . ": chỉ còn {$stock} — đã điều chỉnh số lượng";
            $qty = $stock;
            $upd = $conn->prepare('UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?');
            $upd->bind_param('iii', $qty, $cartId, $userId);
            $upd->execute();
        }

        $lineTotal = $price * $qty;
        $total    += $lineTotal;

        $items[] = [
            'cart_id'          => $cartId,
            'id'               => $productId,
            'product_id'       => $productId,
            'name'             => $name,
            'price'            => $price,
            'img'              => $row['img'] ?? '',
            'category'         => $row['category'],
            'quantity'         => $qty,
            'size'             => $size !== '' ? $size : null,
            'line_total'       => $lineTotal,
            'stock_available'  => $stock,
        ];
    }

    return [
        'items'  => $items,
        'total'  => $total,
        'errors' => $errors,
    ];
}

function resolveSizeKey(array $bySize, string $size): ?string
{
    if ($size !== '' && array_key_exists($size, $bySize)) {
        return $size;
    }
    foreach ($bySize as $label => $_qty) {
        if (strcasecmp((string)$label, $size) === 0) {
            return (string)$label;
        }
    }
    return null;
}

function syncProductStockFromInventory(mysqli $conn, int $productId): void
{
    $bySize = fetchInventoryByProduct($conn, $productId);
    $sum    = sumInventory($bySize);
    if ($sum > 0) {
        syncProductStock($conn, $productId, $sum);
        return;
    }
    $stmt = $conn->prepare('SELECT stock FROM products WHERE id = ?');
    $stmt->bind_param('i', $productId);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    if ($row) {
        syncProductStock($conn, $productId, (int)$row['stock']);
    }
}

/**
 * Trừ tồn kho khi đặt hàng — bảng inventory theo size, đồng bộ products.stock
 */
function deductInventoryForOrder(mysqli $conn, int $productId, string $size, int $qty): void
{
    if ($qty <= 0) {
        return;
    }

    $bySize = fetchInventoryByProduct($conn, $productId);

    if (!empty($bySize)) {
        $sizeKey = resolveSizeKey($bySize, $size);
        if ($sizeKey === null) {
            throw new Exception("Size \"{$size}\" không có trong kho sản phẩm #{$productId}");
        }

        $stmt = $conn->prepare(
            'SELECT quantity FROM inventory WHERE product_id = ? AND size = ? FOR UPDATE'
        );
        $stmt->bind_param('is', $productId, $sizeKey);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $current = $row ? (int)$row['quantity'] : 0;

        if ($current < $qty) {
            throw new Exception("Size {$sizeKey} chỉ còn {$current}, không đủ {$qty}");
        }

        $upd = $conn->prepare(
            'UPDATE inventory SET quantity = quantity - ? WHERE product_id = ? AND size = ?'
        );
        $upd->bind_param('iis', $qty, $productId, $sizeKey);
        $upd->execute();

        syncProductStockFromInventory($conn, $productId);
        return;
    }

    // Không có bảng inventory theo size — trừ cột products.stock
    $stmt = $conn->prepare('SELECT stock FROM products WHERE id = ? FOR UPDATE');
    $stmt->bind_param('i', $productId);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    if (!$row) {
        throw new Exception("Không tìm thấy sản phẩm #{$productId}");
    }
    $current = (int)$row['stock'];
    if ($current < $qty) {
        throw new Exception("Sản phẩm #{$productId} chỉ còn {$current} trong kho");
    }
    $upd = $conn->prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
    $upd->bind_param('ii', $qty, $productId);
    $upd->execute();
}

/**
 * Hoàn kho khi hủy đơn (chỉ đơn chưa giao / chưa hủy trước đó)
 */
function restoreInventoryForOrder(mysqli $conn, int $productId, string $size, int $qty): void
{
    if ($qty <= 0) {
        return;
    }

    $bySize = fetchInventoryByProduct($conn, $productId);

    if (!empty($bySize)) {
        $sizeKey = resolveSizeKey($bySize, $size);
        if ($sizeKey === null) {
            $sizeKey = (string)array_key_first($bySize);
        }
        $upd = $conn->prepare(
            'UPDATE inventory SET quantity = quantity + ? WHERE product_id = ? AND size = ?'
        );
        $upd->bind_param('iis', $qty, $productId, $sizeKey);
        $upd->execute();
        if ($conn->affected_rows === 0) {
            $ins = $conn->prepare('INSERT INTO inventory (product_id, size, quantity) VALUES (?, ?, ?)');
            $ins->bind_param('isi', $productId, $sizeKey, $qty);
            $ins->execute();
        }
        syncProductStockFromInventory($conn, $productId);
        return;
    }

    $upd = $conn->prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
    $upd->bind_param('ii', $qty, $productId);
    $upd->execute();
}

function ensureOrderItemSizeColumn(mysqli $conn): void
{
    $res = $conn->query("SHOW COLUMNS FROM order_items LIKE 'size'");
    if ($res && $res->num_rows > 0) {
        return;
    }
    $conn->query("ALTER TABLE order_items ADD COLUMN size VARCHAR(20) NOT NULL DEFAULT '' AFTER product_id");
}

function restoreOrderInventory(mysqli $conn, int $orderId): void
{
    ensureOrderItemSizeColumn($conn);
    $stmt = $conn->prepare('SELECT product_id, quantity, size FROM order_items WHERE order_id = ?');
    $stmt->bind_param('i', $orderId);
    $stmt->execute();
    $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    foreach ($rows as $row) {
        restoreInventoryForOrder(
            $conn,
            (int)$row['product_id'],
            (string)($row['size'] ?? ''),
            (int)$row['quantity']
        );
    }
}

function ensureWishlistTable(mysqli $conn): void
{
    $conn->query("
        CREATE TABLE IF NOT EXISTS wishlist (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            product_id INT NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uq_user_product (user_id, product_id),
            INDEX idx_user (user_id),
            CONSTRAINT fk_wishlist_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            CONSTRAINT fk_wishlist_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");
}

/** Đảm bảo FK order_items → products (ON DELETE SET NULL) cho diagram + xóa SP an toàn */
function ensureOrderItemsProductFk(mysqli $conn): void
{
    static $done = false;
    if ($done) {
        return;
    }

    $conn->query('ALTER TABLE order_items MODIFY product_id INT NULL');

    $res = $conn->query("
        SELECT rc.CONSTRAINT_NAME
        FROM information_schema.REFERENTIAL_CONSTRAINTS rc
        WHERE rc.CONSTRAINT_SCHEMA = DATABASE()
          AND rc.TABLE_NAME = 'order_items'
          AND rc.REFERENCED_TABLE_NAME = 'products'
        LIMIT 1
    ");

    if (!$res || $res->num_rows === 0) {
        $conn->query('
            ALTER TABLE order_items
            ADD CONSTRAINT order_items_ibfk_2
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
        ');
    }

    $done = true;
}

function deleteProductById(mysqli $conn, int $id): array
{
    if ($id <= 0) {
        return ['ok' => false, 'message' => 'Thiếu id sản phẩm'];
    }

    $stmt = $conn->prepare('SELECT id, name FROM products WHERE id = ? LIMIT 1');
    $stmt->bind_param('i', $id);
    $stmt->execute();
    $product = $stmt->get_result()->fetch_assoc();
    if (!$product) {
        return ['ok' => false, 'message' => 'Không tìm thấy sản phẩm'];
    }

    ensureOrderItemsProductFk($conn);

    $conn->begin_transaction();
    try {
        $delInv = $conn->prepare('DELETE FROM inventory WHERE product_id = ?');
        $delInv->bind_param('i', $id);
        if (!$delInv->execute()) {
            throw new RuntimeException($delInv->error);
        }

        $del = $conn->prepare('DELETE FROM products WHERE id = ?');
        $del->bind_param('i', $id);
        if (!$del->execute()) {
            throw new RuntimeException($del->error);
        }
        if ($del->affected_rows < 1) {
            throw new RuntimeException('Không xóa được sản phẩm');
        }

        $conn->commit();
        return ['ok' => true, 'message' => 'Đã xóa sản phẩm'];
    } catch (Throwable $e) {
        $conn->rollback();
        return ['ok' => false, 'message' => 'Không xóa được: ' . $e->getMessage()];
    }
}
