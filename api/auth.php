<?php
// ============================================
//   FILE: api/auth.php
//   POST ?action=register → Đăng ký
//   POST ?action=login    → Đăng nhập
// ============================================

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');
require_once 'config.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;
if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(false, null, 'Chỉ hỗ trợ POST');

$action = $_GET['action'] ?? '';
$data   = json_decode(file_get_contents('php://input'), true);

// ---- ĐĂNG KÝ ----
if ($action === 'register') {
    if (empty($data['name']) || empty($data['email']) || empty($data['password'])) {
        respond(false, null, 'Vui lòng điền đầy đủ thông tin');
    }

    // Kiểm tra email đã tồn tại chưa
    $stmt = $conn->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->bind_param("s", $data['email']);
    $stmt->execute();
    if ($stmt->get_result()->num_rows > 0) {
        respond(false, null, 'Email đã được sử dụng');
    }

    // Tạo tài khoản
    $hashed = password_hash($data['password'], PASSWORD_BCRYPT);
    $stmt   = $conn->prepare("INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)");
    $phone  = $data['phone'] ?? '';
    $stmt->bind_param("ssss", $data['name'], $data['email'], $phone, $hashed);
    $stmt->execute();

    respond(true, ['user_id' => $conn->insert_id], 'Đăng ký thành công!');
}

// ---- ĐĂNG NHẬP ----
if ($action === 'login') {
    if (empty($data['email']) || empty($data['password'])) {
        respond(false, null, 'Vui lòng nhập email và mật khẩu');
    }

    $email = strtolower(trim($data['email']));
    $pass  = $data['password'];

    // Tài khoản admin demo (ưu tiên — không phụ thuộc mật khẩu trong DB)
    if ($email === 'admin@fashionhub.com' && $pass === 'admin123') {
        respond(true, [
            'id'    => 0,
            'name'  => 'Admin',
            'email' => 'admin@fashionhub.com',
            'phone' => '',
            'role'  => 'admin',
        ], 'Đăng nhập thành công!');
    }

    $stmt = $conn->prepare("SELECT id, name, email, phone, password, role FROM users WHERE LOWER(TRIM(email)) = ?");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();

    if (!$user || !password_verify($pass, $user['password'])) {
        respond(false, null, 'Email hoặc mật khẩu không đúng');
    }

    // Không trả về password
    unset($user['password']);
    respond(true, $user, 'Đăng nhập thành công!');
}

respond(false, null, 'Action không hợp lệ. Dùng ?action=login hoặc ?action=register');