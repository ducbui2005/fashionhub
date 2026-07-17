<?php
// GET  /api/products.php              → Tất cả
// GET  /api/products.php?id=1         → 1 sản phẩm
// GET  /api/products.php?category=shirt
// POST → Tạo sản phẩm (admin)
// PUT  → Cập nhật
// DELETE ?id=1

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');
require_once 'config.php';
require_once 'helpers.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $id       = isset($_GET['id']) ? (int)$_GET['id'] : null;
    $category = isset($_GET['category']) ? $_GET['category'] : null;
    $search   = isset($_GET['search']) ? '%' . $_GET['search'] . '%' : null;

    if ($id) {
        $stmt = $conn->prepare('SELECT * FROM products WHERE id = ?');
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        if (!$row) {
            respond(false, null, 'Không tìm thấy sản phẩm');
        }
        $mapped = mapProductRow($row);
        $inv    = fetchInventoryByProduct($conn, $id);
        if (sumInventory($inv) > 0) {
            $mapped['stock'] = sumInventory($inv);
        }
        respond(true, $mapped);
    }

    $sql    = 'SELECT * FROM products WHERE 1=1';
    $params = [];
    $types  = '';

    if ($category && $category !== 'all') {
        $sql     .= ' AND category = ?';
        $params[] = $category;
        $types   .= 's';
    }
    if ($search) {
        $sql     .= ' AND name LIKE ?';
        $params[] = $search;
        $types   .= 's';
    }
    $sql .= ' ORDER BY is_new DESC, id ASC';

    $stmt = $conn->prepare($sql);
    if (!empty($params)) {
        $stmt->bind_param($types, ...$params);
    }
    $stmt->execute();
    $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    $allInv = fetchAllInventoryGrouped($conn);

    $list = array_map(function ($row) use ($allInv) {
        $p = mapProductRow($row);
        $pid = $p['id'];
        if (!empty($allInv[$pid])) {
            $sum = sumInventory($allInv[$pid]);
            if ($sum > 0) {
                $p['stock'] = $sum;
            }
        }
        return $p;
    }, $rows);

    respond(true, $list);
}

$body = [];
if (in_array($method, ['POST', 'PUT'], true)) {
    $body = json_decode(file_get_contents('php://input'), true) ?: [];
}

if ($method === 'POST') {
    $in = mapProductInput($body);
    if ($in['name'] === '' || $in['price'] <= 0 || $in['img'] === '') {
        respond(false, null, 'Thiếu thông tin sản phẩm');
    }
    if (!in_array($in['category'], ['shirt', 'pants', 'access'], true)) {
        respond(false, null, 'Danh mục không hợp lệ');
    }

    $stmt = $conn->prepare(
        'INSERT INTO products (name, category, price, img, is_new, rating, stock) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->bind_param(
        'ssisiii',
        $in['name'],
        $in['category'],
        $in['price'],
        $in['img'],
        $in['is_new'],
        $in['rating'],
        $in['stock']
    );
    $stmt->execute();
    $newId = (int)$conn->insert_id;

    if (!empty($body['sizes']) && is_array($body['sizes'])) {
        saveInventorySizes($conn, $newId, $body['sizes']);
    }

    $stmt2 = $conn->prepare('SELECT * FROM products WHERE id = ?');
    $stmt2->bind_param('i', $newId);
    $stmt2->execute();
    respond(true, mapProductRow($stmt2->get_result()->fetch_assoc()), 'Đã thêm sản phẩm');
}

if ($method === 'PUT') {
    $id = (int)($body['id'] ?? 0);
    if ($id <= 0) {
        respond(false, null, 'Thiếu id sản phẩm');
    }
    $in = mapProductInput($body);
    if ($in['name'] === '' || $in['price'] <= 0 || $in['img'] === '') {
        respond(false, null, 'Thiếu thông tin sản phẩm');
    }

    $stmt = $conn->prepare(
        'UPDATE products SET name=?, category=?, price=?, img=?, is_new=?, rating=? WHERE id=?'
    );
    $stmt->bind_param(
        'ssisiii',
        $in['name'],
        $in['category'],
        $in['price'],
        $in['img'],
        $in['is_new'],
        $in['rating'],
        $id
    );
    $stmt->execute();

    if (!empty($body['sizes']) && is_array($body['sizes'])) {
        saveInventorySizes($conn, $id, $body['sizes']);
    }

    $stmt2 = $conn->prepare('SELECT * FROM products WHERE id = ?');
    $stmt2->bind_param('i', $id);
    $stmt2->execute();
    respond(true, mapProductRow($stmt2->get_result()->fetch_assoc()), 'Đã cập nhật sản phẩm');
}

if ($method === 'DELETE') {
    $id = isset($_GET['id']) ? (int)$_GET['id'] : (int)($body['id'] ?? 0);
    $result = deleteProductById($conn, $id);
    if (!$result['ok']) {
        respond(false, null, $result['message']);
    }
    respond(true, null, $result['message']);
}

respond(false, null, 'Method không hỗ trợ');
