<?php
// GET    ?user_id=1
// POST   { action, user_id, product_id, quantity, size? }
// DELETE ?user_id=1&product_id=2&size=M

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');
require_once 'config.php';
require_once 'helpers.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit;
}

ensureCartSizeColumn($conn);

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $userId = isset($_GET['user_id']) ? (int)$_GET['user_id'] : 0;
    if (!$userId) {
        respond(false, null, 'Thiếu user_id');
    }

    $stmt = $conn->prepare("
        SELECT c.id, c.quantity, c.size,
               p.id AS product_id, p.name, p.price, p.img, p.category
        FROM cart c
        JOIN products p ON c.product_id = p.id
        WHERE c.user_id = ?
        ORDER BY c.added_at DESC
    ");
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $items = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    respond(true, $items);
}

if ($method === 'POST') {
    $data       = json_decode(file_get_contents('php://input'), true);
    $action     = $data['action'] ?? 'add';
    $userId     = (int)($data['user_id'] ?? 0);
    $productId  = (int)($data['product_id'] ?? 0);
    $quantity   = (int)($data['quantity'] ?? 1);
    $size       = (string)($data['size'] ?? '');

    if (!$userId || !$productId) {
        respond(false, null, 'Thiếu user_id hoặc product_id');
    }

    if ($action === 'add') {
        $stmt = $conn->prepare('SELECT id, quantity FROM cart WHERE user_id=? AND product_id=? AND size=?');
        $stmt->bind_param('iis', $userId, $productId, $size);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();

        if ($row) {
            $newQty = (int)$row['quantity'] + $quantity;
            $upd = $conn->prepare('UPDATE cart SET quantity=? WHERE id=?');
            $upd->bind_param('ii', $newQty, $row['id']);
            $upd->execute();
        } else {
            $ins = $conn->prepare('INSERT INTO cart (user_id, product_id, size, quantity) VALUES (?, ?, ?, ?)');
            $ins->bind_param('iisi', $userId, $productId, $size, $quantity);
            $ins->execute();
        }
        respond(true, null, 'Đã thêm vào giỏ hàng');
    }

    if ($action === 'update') {
        if ($quantity <= 0) {
            $stmt = $conn->prepare('DELETE FROM cart WHERE user_id=? AND product_id=? AND size=?');
            $stmt->bind_param('iis', $userId, $productId, $size);
        } else {
            $stmt = $conn->prepare('UPDATE cart SET quantity=? WHERE user_id=? AND product_id=? AND size=?');
            $stmt->bind_param('iiis', $quantity, $userId, $productId, $size);
        }
        $stmt->execute();
        respond(true, null, 'Đã cập nhật giỏ hàng');
    }

    if ($action === 'clear') {
        $stmt = $conn->prepare('DELETE FROM cart WHERE user_id=?');
        $stmt->bind_param('i', $userId);
        $stmt->execute();
        respond(true, null, 'Đã xóa giỏ hàng');
    }
}

if ($method === 'DELETE') {
    parse_str(file_get_contents('php://input') ?: '', $raw);
    $userId    = (int)($_GET['user_id'] ?? $raw['user_id'] ?? 0);
    $productId = (int)($_GET['product_id'] ?? $raw['product_id'] ?? 0);
    $size      = (string)($_GET['size'] ?? $raw['size'] ?? '');
    $cartId    = (int)($_GET['cart_id'] ?? $raw['cart_id'] ?? 0);

    if ($cartId) {
        $stmt = $conn->prepare('DELETE FROM cart WHERE id=? AND user_id=?');
        $stmt->bind_param('ii', $cartId, $userId);
    } else {
        $stmt = $conn->prepare('DELETE FROM cart WHERE user_id=? AND product_id=? AND size=?');
        $stmt->bind_param('iis', $userId, $productId, $size);
    }
    $stmt->execute();
    respond(true, null, 'Đã xóa khỏi giỏ hàng');
}

respond(false, null, 'Method không hỗ trợ');
