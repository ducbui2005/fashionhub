<?php
// GET ?product_id=1  → tồn theo size + tổng
// GET ?all=1         → toàn bộ kho (admin)
// POST { product_id, sizes: { S: 10 } }

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');
require_once 'config.php';
require_once 'helpers.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && !empty($_GET['all'])) {
    respond(true, fetchAllInventoryGrouped($conn));
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $productId = isset($_GET['product_id']) ? (int)$_GET['product_id'] : 0;
    if ($productId <= 0) {
        respond(false, null, 'Thiếu product_id');
    }

    $stmt = $conn->prepare('SELECT id, category, stock FROM products WHERE id = ?');
    $stmt->bind_param('i', $productId);
    $stmt->execute();
    $product = $stmt->get_result()->fetch_assoc();

    if (!$product) {
        respond(false, null, 'Không tìm thấy sản phẩm');
    }

    $bySize     = fetchInventoryByProduct($conn, $productId);
    $sizeTotal  = sumInventory($bySize);
    $stockTotal = $sizeTotal > 0 ? $sizeTotal : (int)($product['stock'] ?? 0);

    respond(true, [
        'product_id' => $productId,
        'category'   => $product['category'],
        'bySize'     => $bySize,
        'totalStock' => $stockTotal,
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data      = json_decode(file_get_contents('php://input'), true);
    $productId = (int)($data['product_id'] ?? 0);
    $sizes     = $data['sizes'] ?? [];

    if ($productId <= 0 || !is_array($sizes)) {
        respond(false, null, 'Dữ liệu không hợp lệ');
    }

    $stock = saveInventorySizes($conn, $productId, $sizes);

    respond(true, [
        'product_id' => $productId,
        'totalStock' => $stock,
        'bySize'     => fetchInventoryByProduct($conn, $productId),
    ], 'Đã cập nhật tồn kho');
}

respond(false, null, 'Method không hỗ trợ');
