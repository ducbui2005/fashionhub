<?php
// GET → Thống kê doanh thu & đơn hàng (Dashboard admin)

header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');
require_once 'config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    respond(false, null, 'Chỉ hỗ trợ GET');
}

$excludeCancelled = "status != 'cancelled'";

function sumRevenue(mysqli $conn, string $where): int
{
    $sql = "SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE {$where}";
    $res = $conn->query($sql);
    if (!$res) {
        return 0;
    }
    $row = $res->fetch_assoc();
    return (int)($row['total'] ?? 0);
}

function countOrders(mysqli $conn, string $where = '1=1'): int
{
    $sql = "SELECT COUNT(*) AS c FROM orders WHERE {$where}";
    $res = $conn->query($sql);
    if (!$res) {
        return 0;
    }
    return (int)$res->fetch_assoc()['c'];
}

$revenueTotal     = sumRevenue($conn, $excludeCancelled);
$revenueDelivered = sumRevenue($conn, "status = 'delivered'");
$revenueDeliveredToday = sumRevenue($conn, "status = 'delivered' AND DATE(created_at) = CURDATE()");
$revenueDeliveredMonth = sumRevenue($conn, "status = 'delivered' AND YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE())");
$revenueToday     = sumRevenue($conn, "{$excludeCancelled} AND DATE(created_at) = CURDATE()");
$revenueMonth     = sumRevenue($conn, "{$excludeCancelled} AND YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE())");
$revenuePipeline  = sumRevenue($conn, "status IN ('pending','confirmed','shipping')");

$byStatus = [];
$resStatus = $conn->query("SELECT status, COUNT(*) AS cnt, COALESCE(SUM(total_amount),0) AS amount FROM orders GROUP BY status");
if ($resStatus) {
    while ($row = $resStatus->fetch_assoc()) {
        $byStatus[$row['status']] = [
            'count'  => (int)$row['cnt'],
            'amount' => (int)$row['amount'],
        ];
    }
}

$byMonth = [];
$resMonth = $conn->query("
    SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym,
           COALESCE(SUM(total_amount), 0) AS revenue,
           COUNT(*) AS orders
    FROM orders
    WHERE {$excludeCancelled}
      AND created_at >= DATE_SUB(CURDATE(), INTERVAL 5 MONTH)
    GROUP BY ym
    ORDER BY ym ASC
");
if ($resMonth) {
    while ($row = $resMonth->fetch_assoc()) {
        $byMonth[] = [
            'month'   => $row['ym'],
            'label'   => $row['ym'],
            'revenue' => (int)$row['revenue'],
            'orders'  => (int)$row['orders'],
        ];
    }
}

// Đủ 6 tháng gần nhất (kể cả tháng 0 đơn)
$labels = [];
for ($i = 5; $i >= 0; $i--) {
    $labels[] = date('Y-m', strtotime("-{$i} months"));
}
$monthMap = [];
foreach ($byMonth as $m) {
    $monthMap[$m['month']] = $m;
}
$chartMonths = [];
foreach ($labels as $ym) {
    $chartMonths[] = $monthMap[$ym] ?? [
        'month'   => $ym,
        'label'   => $ym,
        'revenue' => 0,
        'orders'  => 0,
    ];
}

// Doanh thu chỉ đơn đã giao — 6 tháng
$deliveredByMonth = [];
$resDelMonth = $conn->query("
    SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym,
           COALESCE(SUM(total_amount), 0) AS revenue,
           COUNT(*) AS orders
    FROM orders
    WHERE status = 'delivered'
      AND created_at >= DATE_SUB(CURDATE(), INTERVAL 5 MONTH)
    GROUP BY ym
    ORDER BY ym ASC
");
if ($resDelMonth) {
    while ($row = $resDelMonth->fetch_assoc()) {
        $deliveredByMonth[$row['ym']] = [
            'month'   => $row['ym'],
            'revenue' => (int)$row['revenue'],
            'orders'  => (int)$row['orders'],
        ];
    }
}
$chartDeliveredMonths = [];
foreach ($labels as $ym) {
    $chartDeliveredMonths[] = $deliveredByMonth[$ym] ?? [
        'month'   => $ym,
        'revenue' => 0,
        'orders'  => 0,
    ];
}

$deliveredRecent = [];
$resDelivered = $conn->query("
    SELECT o.id, o.customer_name, o.total_amount, o.payment_method, o.created_at,
           u.email AS account_email
    FROM orders o
    LEFT JOIN users u ON u.id = o.user_id
    WHERE o.status = 'delivered'
    ORDER BY o.created_at DESC
    LIMIT 8
");
if ($resDelivered) {
    $deliveredRecent = $resDelivered->fetch_all(MYSQLI_ASSOC);
}

$recent = [];
$resRecent = $conn->query("
    SELECT id, customer_name, total_amount, status, payment_method, created_at
    FROM orders
    ORDER BY created_at DESC
    LIMIT 5
");
if ($resRecent) {
    $recent = $resRecent->fetch_all(MYSQLI_ASSOC);
}

respond(true, [
    'revenue' => [
        'total'            => $revenueTotal,
        'delivered'        => $revenueDelivered,
        'delivered_today'  => $revenueDeliveredToday,
        'delivered_month'  => $revenueDeliveredMonth,
        'today'            => $revenueToday,
        'month'            => $revenueMonth,
        'pipeline'         => $revenuePipeline,
    ],
    'orders' => [
        'total'      => countOrders($conn, '1=1'),
        'active'     => countOrders($conn, $excludeCancelled),
        'pending'    => countOrders($conn, "status = 'pending'"),
        'delivered'  => countOrders($conn, "status = 'delivered'"),
        'cancelled'  => countOrders($conn, "status = 'cancelled'"),
    ],
    'by_status'    => $byStatus,
    'chart_months'           => $chartMonths,
    'chart_delivered_months' => $chartDeliveredMonths,
    'delivered_orders'       => $deliveredRecent,
    'recent_orders'          => $recent,
]);
