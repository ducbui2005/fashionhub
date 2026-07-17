<?php
// DELETE /api/delete-product.php?id=1

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

require_once 'config.php';
require_once 'helpers.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'DELETE') {
    respond(false, null, 'Chỉ hỗ trợ DELETE');
}

$raw = json_decode(file_get_contents('php://input'), true) ?: [];
$id = isset($_GET['id']) ? (int)$_GET['id'] : (int)($raw['id'] ?? 0);

$result = deleteProductById($conn, $id);
if (!$result['ok']) {
    respond(false, null, $result['message']);
}

respond(true, null, $result['message']);
