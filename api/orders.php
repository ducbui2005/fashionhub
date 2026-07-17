<?php
// POST   → Tạo đơn hàng mới
// GET    → Danh sách hoặc ?id=1 (chi tiết + items)
// PATCH  → { id, status } — admin cập nhật trạng thái

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PATCH, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');
require_once 'config.php';
require_once 'helpers.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit;
}

const ORDER_STATUSES = ['pending', 'confirmed', 'shipping', 'delivered', 'cancelled'];

function resolveUserId(mysqli $conn, array $data): ?int
{
    if (!empty($data['user_id']) && (int)$data['user_id'] > 0) {
        return (int)$data['user_id'];
    }
    if (empty($data['customer_email'])) {
        return null;
    }
    $email = strtolower(trim($data['customer_email']));
    $stmt  = $conn->prepare('SELECT id FROM users WHERE LOWER(TRIM(email)) = ? LIMIT 1');
    $stmt->bind_param('s', $email);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    return $row ? (int)$row['id'] : null;
}

function syncUserFromOrder(mysqli $conn, int $userId, string $name, string $phone): void
{
    $stmt = $conn->prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?');
    $stmt->bind_param('ssi', $name, $phone, $userId);
    $stmt->execute();
}

function fetchOrdersList(mysqli $conn, ?string $statusFilter = null): array
{
    $sql = "
        SELECT o.*,
               u.email AS account_email,
               u.name AS account_name,
               u.phone AS account_phone,
               (SELECT COUNT(*) FROM orders o2 WHERE o2.user_id = o.user_id) AS user_order_count
        FROM orders o
        LEFT JOIN users u ON u.id = o.user_id
    ";
    if ($statusFilter) {
        $sql .= ' WHERE o.status = ?';
    }
    $sql .= " ORDER BY (o.status = 'pending') DESC, o.created_at DESC";

    if ($statusFilter) {
        $stmt = $conn->prepare($sql);
        $stmt->bind_param('s', $statusFilter);
        $stmt->execute();
        return $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    }
    $res = $conn->query($sql);
    return $res ? $res->fetch_all(MYSQLI_ASSOC) : [];
}

function fetchOrdersByUser(mysqli $conn, int $userId): array
{
    $stmt = $conn->prepare("
        SELECT o.*,
               (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
        FROM orders o
        WHERE o.user_id = ?
        ORDER BY o.created_at DESC
    ");
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $orders = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

    foreach ($orders as &$order) {
        $oid   = (int)$order['id'];
        $stmt2 = $conn->prepare(
            'SELECT product_id, product_name, price, quantity, size FROM order_items WHERE order_id = ?'
        );
        $stmt2->bind_param('i', $oid);
        $stmt2->execute();
        $order['items'] = $stmt2->get_result()->fetch_all(MYSQLI_ASSOC);
    }
    unset($order);

    return $orders;
}

function fetchOrderDetail(mysqli $conn, int $orderId): ?array
{
    $stmt = $conn->prepare("
        SELECT o.*,
               u.email AS account_email,
               u.name AS account_name,
               u.phone AS account_phone,
               (SELECT COUNT(*) FROM orders o2 WHERE o2.user_id = o.user_id) AS user_order_count
        FROM orders o
        LEFT JOIN users u ON u.id = o.user_id
        WHERE o.id = ?
    ");
    $stmt->bind_param('i', $orderId);
    $stmt->execute();
    $order = $stmt->get_result()->fetch_assoc();
    if (!$order) {
        return null;
    }
    $stmt2 = $conn->prepare('SELECT * FROM order_items WHERE order_id = ?');
    $stmt2->bind_param('i', $orderId);
    $stmt2->execute();
    $order['items'] = $stmt2->get_result()->fetch_all(MYSQLI_ASSOC);
    return $order;
}

/** Chuyển trạng thái hợp lệ */
function allowedNextStatuses(string $current): array
{
    $map = [
        'pending'   => ['confirmed', 'cancelled'],
        'confirmed' => ['shipping', 'cancelled'],
        'shipping'  => ['delivered'],
        'delivered' => [],
        'cancelled' => [],
    ];
    return $map[$current] ?? [];
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);

    if (
        empty($data['customer_name']) ||
        empty($data['customer_phone']) ||
        empty($data['address'])
    ) {
        respond(false, null, 'Thiếu thông tin đơn hàng');
    }

    $user_id = resolveUserId($conn, $data);
    if (!$user_id || $user_id <= 0) {
        respond(false, null, 'Cần đăng nhập để đặt hàng');
    }

    $checkout = buildCheckoutFromCart($conn, $user_id);
    if (empty($checkout['items'])) {
        $msg = !empty($checkout['errors'])
            ? implode('. ', $checkout['errors'])
            : 'Giỏ hàng trống hoặc sản phẩm không còn bán';
        respond(false, null, $msg);
    }

    $items = $checkout['items'];
    $total = (int)$checkout['total'];

    ensureOrderItemSizeColumn($conn);

    $conn->begin_transaction();

    try {
        $name           = trim($data['customer_name']);
        $phone          = trim($data['customer_phone']);
        $email          = trim($data['customer_email'] ?? '');
        $address        = $data['address'];
        $payment_method = $data['payment_method'] ?? 'cod';

        syncUserFromOrder($conn, $user_id, $name, $phone);
        $stmt = $conn->prepare("
            INSERT INTO orders
                (user_id, customer_name, customer_phone, customer_email, address, payment_method, total_amount, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
        ");
        $stmt->bind_param('isssssi', $user_id, $name, $phone, $email, $address, $payment_method, $total);
        $stmt->execute();
        $order_id = $conn->insert_id;

        $stmt2 = $conn->prepare("
            INSERT INTO order_items (order_id, product_id, size, product_name, price, quantity)
            VALUES (?, ?, ?, ?, ?, ?)
        ");

        foreach ($items as $item) {
            $product_id   = (int)$item['product_id'];
            $product_name = $item['name'];
            $price        = (int)$item['price'];
            $quantity     = (int)$item['quantity'];
            $size         = (string)($item['size'] ?? '');

            deductInventoryForOrder($conn, $product_id, $size, $quantity);

            $stmt2->bind_param('iissii', $order_id, $product_id, $size, $product_name, $price, $quantity);
            $stmt2->execute();
        }

        $clr = $conn->prepare('DELETE FROM cart WHERE user_id = ?');
        $clr->bind_param('i', $user_id);
        $clr->execute();

        $conn->commit();
        $detail = fetchOrderDetail($conn, $order_id);
        respond(true, [
            'order_id' => $order_id,
            'user_id'  => $user_id,
            'order'    => $detail,
        ], 'Đặt hàng thành công!');
    } catch (Exception $e) {
        $conn->rollback();
        respond(false, null, 'Lỗi tạo đơn hàng: ' . $e->getMessage());
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'PATCH') {
    $data   = json_decode(file_get_contents('php://input'), true);
    $id     = (int)($data['id'] ?? 0);
    $status = $data['status'] ?? '';

    if ($id <= 0 || !in_array($status, ORDER_STATUSES, true)) {
        respond(false, null, 'Dữ liệu không hợp lệ');
    }

    $stmt = $conn->prepare('SELECT id, status FROM orders WHERE id = ?');
    $stmt->bind_param('i', $id);
    $stmt->execute();
    $order = $stmt->get_result()->fetch_assoc();

    if (!$order) {
        respond(false, null, 'Không tìm thấy đơn hàng');
    }

    $current = $order['status'];
    if ($current === $status) {
        respond(true, ['id' => $id, 'status' => $status], 'Trạng thái không đổi');
    }

    $next = allowedNextStatuses($current);
    if (!in_array($status, $next, true)) {
        respond(false, null, 'Không thể chuyển từ "' . $current . '" sang "' . $status . '"');
    }

    $conn->begin_transaction();
    try {
        $upd = $conn->prepare('UPDATE orders SET status = ? WHERE id = ?');
        $upd->bind_param('si', $status, $id);
        $upd->execute();

        if ($status === 'cancelled' && $current !== 'cancelled' && $current !== 'delivered') {
            restoreOrderInventory($conn, $id);
        }

        $conn->commit();
        respond(true, ['id' => $id, 'status' => $status], 'Đã cập nhật trạng thái đơn hàng');
    } catch (Exception $e) {
        $conn->rollback();
        respond(false, null, 'Lỗi: ' . $e->getMessage());
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $order_id     = isset($_GET['id']) ? (int)$_GET['id'] : null;
    $user_id      = isset($_GET['user_id']) ? (int)$_GET['user_id'] : null;
    $statusFilter = $_GET['status'] ?? null;

    if ($order_id) {
        $order = fetchOrderDetail($conn, $order_id);
        if (!$order) {
            respond(false, null, 'Không tìm thấy đơn hàng');
        }
        if ($user_id && (int)($order['user_id'] ?? 0) !== $user_id) {
            respond(false, null, 'Bạn không có quyền xem đơn này');
        }
        respond(true, $order);
    }

    if ($user_id) {
        respond(true, fetchOrdersByUser($conn, $user_id));
    }

    $filter = ($statusFilter && in_array($statusFilter, ORDER_STATUSES, true)) ? $statusFilter : null;
    respond(true, fetchOrdersList($conn, $filter));
}

respond(false, null, 'Method không hỗ trợ');
