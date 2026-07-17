<?php
// GET  ?id=1           → profile (không password)
// PATCH { id, address, phone, name }

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, PATCH, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');
require_once 'config.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) {
        respond(false, null, 'Thiếu id');
    }
    $stmt = $conn->prepare('SELECT id, name, email, phone, address, role FROM users WHERE id = ?');
    $stmt->bind_param('i', $id);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();
    if (!$user) {
        respond(false, null, 'Không tìm thấy user');
    }
    respond(true, $user);
}

if ($_SERVER['REQUEST_METHOD'] === 'PATCH' || $_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    $id   = (int)($data['id'] ?? 0);
    if (!$id) {
        respond(false, null, 'Thiếu id');
    }

    $fields = [];
    $params = [];
    $types  = '';

    if (isset($data['address'])) {
        $fields[] = 'address = ?';
        $params[] = trim((string)$data['address']);
        $types   .= 's';
    }
    if (isset($data['phone'])) {
        $fields[] = 'phone = ?';
        $params[] = trim((string)$data['phone']);
        $types   .= 's';
    }
    if (isset($data['name'])) {
        $fields[] = 'name = ?';
        $params[] = trim((string)$data['name']);
        $types   .= 's';
    }

    if (!$fields) {
        respond(false, null, 'Không có dữ liệu cập nhật');
    }

    $sql  = 'UPDATE users SET ' . implode(', ', $fields) . ' WHERE id = ?';
    $types .= 'i';
    $params[] = $id;

    $stmt = $conn->prepare($sql);
    $stmt->bind_param($types, ...$params);
    $stmt->execute();

    $stmt2 = $conn->prepare('SELECT id, name, email, phone, address, role FROM users WHERE id = ?');
    $stmt2->bind_param('i', $id);
    $stmt2->execute();
    respond(true, $stmt2->get_result()->fetch_assoc(), 'Đã cập nhật');
}

respond(false, null, 'Method không hỗ trợ');
