<?php
// GET ?user_id=1 → Giỏ thanh toán đồng bộ SQL (giá admin, tồn kho inventory)

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');
require_once 'config.php';
require_once 'helpers.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    respond(false, null, 'Chỉ hỗ trợ GET');
}

$userId = isset($_GET['user_id']) ? (int)$_GET['user_id'] : 0;
if ($userId <= 0) {
    respond(false, null, 'Thiếu user_id');
}

$checkout = buildCheckoutFromCart($conn, $userId);

$stmt = $conn->prepare('SELECT id, name, email, phone, address FROM users WHERE id = ?');
$stmt->bind_param('i', $userId);
$stmt->execute();
$user = $stmt->get_result()->fetch_assoc();

respond(true, [
    'items'  => $checkout['items'],
    'total'  => $checkout['total'],
    'errors' => $checkout['errors'],
    'user'   => $user ?: null,
]);
