<?php
// ============================================
//   FILE: api/config.example.php
//   Sao chép thành config.php rồi điền thông tin DB
//   cp api/config.example.php api/config.php
// ============================================

define('DB_HOST', 'localhost');
define('DB_USER', 'root');        // XAMPP mặc định: root
define('DB_PASS', '');            // XAMPP mặc định: để trống
define('DB_NAME', 'fashionhub');

$conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
$conn->set_charset("utf8mb4");

if ($conn->connect_error) {
    http_response_code(500);
    die(json_encode([
        'success' => false,
        'message' => 'Kết nối database thất bại: ' . $conn->connect_error
    ]));
}

function respond($success, $data = null, $message = '') {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'success' => $success,
        'message' => $message,
        'data'    => $data
    ], JSON_UNESCAPED_UNICODE);
    exit;
}
