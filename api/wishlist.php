<?php
// GET    ?user_id=1  → [product_id, ...]
// POST   { user_id, product_id }
// DELETE ?user_id=1&product_id=2

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');
require_once 'config.php';
require_once 'helpers.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit;
}

ensureWishlistTable($conn);

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $userId = (int)($_GET['user_id'] ?? 0);
    if (!$userId) {
        respond(false, null, 'Thiếu user_id');
    }
    $stmt = $conn->prepare('SELECT product_id FROM wishlist WHERE user_id = ? ORDER BY created_at DESC');
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $ids = array_map(fn($r) => (int)$r['product_id'], $stmt->get_result()->fetch_all(MYSQLI_ASSOC));
    respond(true, $ids);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data      = json_decode(file_get_contents('php://input'), true);
    $userId    = (int)($data['user_id'] ?? 0);
    $productId = (int)($data['product_id'] ?? 0);
    $toggle    = !empty($data['toggle']);

    if (!$userId || !$productId) {
        respond(false, null, 'Thiếu dữ liệu');
    }

    if ($toggle) {
        $chk = $conn->prepare('SELECT id FROM wishlist WHERE user_id=? AND product_id=?');
        $chk->bind_param('ii', $userId, $productId);
        $chk->execute();
        if ($chk->get_result()->num_rows > 0) {
            $del = $conn->prepare('DELETE FROM wishlist WHERE user_id=? AND product_id=?');
            $del->bind_param('ii', $userId, $productId);
            $del->execute();
            respond(true, ['added' => false], 'Đã bỏ yêu thích');
        }
    }

    $stmt = $conn->prepare('INSERT IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)');
    $stmt->bind_param('ii', $userId, $productId);
    $stmt->execute();
    respond(true, ['added' => true], 'Đã thêm yêu thích');
}

if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    $userId    = (int)($_GET['user_id'] ?? 0);
    $productId = (int)($_GET['product_id'] ?? 0);
    $stmt = $conn->prepare('DELETE FROM wishlist WHERE user_id=? AND product_id=?');
    $stmt->bind_param('ii', $userId, $productId);
    $stmt->execute();
    respond(true, null, 'Đã xóa');
}

respond(false, null, 'Method không hỗ trợ');
