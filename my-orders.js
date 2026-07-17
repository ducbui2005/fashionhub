const ORDER_STATUS = {
    pending: { label: 'Chờ shop xác nhận', icon: 'fa-clock' },
    confirmed: { label: 'Shop đã xác nhận', icon: 'fa-store' },
    shipping: { label: 'Đang giao hàng', icon: 'fa-truck-fast' },
    delivered: { label: 'Giao hàng thành công', icon: 'fa-circle-check' },
    cancelled: { label: 'Đã hủy', icon: 'fa-ban' },
};

const TIMELINE_STEPS = [
    { key: 'placed', label: 'Đặt hàng', icon: 'fa-receipt', rank: 0 },
    { key: 'confirmed', label: 'Xác nhận', icon: 'fa-store', rank: 1 },
    { key: 'shipping', label: 'Vận chuyển', icon: 'fa-truck', rank: 2 },
    { key: 'delivered', label: 'Đã giao', icon: 'fa-box-open', rank: 3 },
];

const STATUS_RANK = { pending: 0, confirmed: 1, shipping: 2, delivered: 3, cancelled: -1 };

let allOrders = [];
let activeFilter = 'all';

window.onload = async function () {
    await UserData.bootstrap();
    UserData.refreshUI();

    if (!UserData.getUserId()) {
        sessionStorage.setItem('openLogin', '1');
        Notify.error('Vui lòng đăng nhập để xem đơn hàng');
        setTimeout(() => { window.location.href = 'index.html'; }, 1200);
        return;
    }

    document.getElementById('btn-refresh-orders')?.addEventListener('click', () => loadOrders(true));

    document.querySelectorAll('.orders-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.orders-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            activeFilter = tab.dataset.filter;
            renderOrdersList();
        });
    });

    await loadOrders();
};

async function loadOrders(showToast) {
    const userId = UserData.getUserId();
    const listEl = document.getElementById('orders-list');
    const emptyEl = document.getElementById('orders-empty');

    listEl.innerHTML = '<p style="text-align:center;color:#888;padding:40px;">Đang tải đơn hàng...</p>';

    try {
        const res = await fetch(`./api/orders.php?user_id=${userId}`);
        const json = await res.json();

        if (!json.success) {
            listEl.innerHTML = `<p style="color:#e74c3c;text-align:center;">${json.message || 'Không tải được đơn hàng'}</p>`;
            return;
        }

        allOrders = json.data || [];
        updateTabCounts();
        renderOrdersList();

        if (showToast) {
            Notify.success('Đã cập nhật trạng thái đơn hàng');
        }
    } catch (e) {
        listEl.innerHTML = '<p style="color:#e74c3c;text-align:center;">Không kết nối được server</p>';
        console.error(e);
    }
}

function updateTabCounts() {
    const counts = {
        all: allOrders.length,
        pending: allOrders.filter(o => o.status === 'pending').length,
        tracking: allOrders.filter(o => ['confirmed', 'shipping'].includes(o.status)).length,
        delivered: allOrders.filter(o => o.status === 'delivered').length,
        cancelled: allOrders.filter(o => o.status === 'cancelled').length,
    };
    document.querySelectorAll('[data-count]').forEach(el => {
        const key = el.dataset.count;
        if (counts[key] !== undefined) el.textContent = counts[key];
    });
}

function filterOrders() {
    switch (activeFilter) {
        case 'pending':
            return allOrders.filter(o => o.status === 'pending');
        case 'tracking':
            return allOrders.filter(o => ['confirmed', 'shipping'].includes(o.status));
        case 'delivered':
            return allOrders.filter(o => o.status === 'delivered');
        case 'cancelled':
            return allOrders.filter(o => o.status === 'cancelled');
        default:
            return allOrders;
    }
}

function formatDate(str) {
    if (!str) return '';
    return str.slice(0, 16).replace('T', ' ');
}

function escapeHtml(s) {
    return String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function buildTimelineHtml(order) {
    const status = order.status;
    const rank = STATUS_RANK[status] ?? 0;

    if (status === 'cancelled') {
        return `
            <div class="order-timeline-note" style="background:#fdecea;color:#c0392b;">
                <i class="fa-solid fa-ban"></i>
                <span>Đơn hàng đã bị hủy. Nếu cần hỗ trợ, liên hệ shop.</span>
            </div>`;
    }

    if (status === 'pending') {
        return `
            <div class="order-timeline order-timeline--locked">
                <div class="order-timeline-note">
                    <i class="fa-solid fa-hourglass-half"></i>
                    <span>Đơn đang <strong>chờ admin xác nhận</strong>. Sau khi shop xác nhận, bạn sẽ thấy tiến trình giao hàng bên dưới.</span>
                </div>
                ${buildStepsHtml(0, order)}
            </div>`;
    }

    const progressPercent = rank >= 3 ? 100 : rank <= 0 ? 0 : ((rank / 3) * 100);
    return `
        <div class="order-timeline">
            <div class="order-timeline-steps">
                <div class="order-timeline-progress" style="width:${progressPercent}%;"></div>
                ${buildStepsHtml(rank, order)}
            </div>
        </div>`;
}

function buildStepsHtml(currentRank, order) {
    return TIMELINE_STEPS.map(step => {
        let state = 'pending';
        if (currentRank >= step.rank) state = currentRank === step.rank ? 'active' : 'done';
        if (order.status === 'delivered' && step.rank <= 3) state = 'done';

        let timeText = '';
        if (step.rank === 0) timeText = formatDate(order.created_at);
        if (step.rank === 1 && STATUS_RANK[order.status] >= 1) timeText = 'Shop đã duyệt';
        if (step.rank === 2 && STATUS_RANK[order.status] >= 2) timeText = 'Đang giao';
        if (step.rank === 3 && order.status === 'delivered') timeText = 'Hoàn tất';

        return `
            <div class="order-step ${state}">
                <div class="order-step-dot"><i class="fa-solid ${step.icon}"></i></div>
                <div class="order-step-label">${step.label}</div>
                ${timeText ? `<div class="order-step-time">${timeText}</div>` : ''}
            </div>`;
    }).join('');
}

function renderOrderCard(order) {
    const st = ORDER_STATUS[order.status] || { label: order.status, icon: 'fa-box' };
    const items = order.items || [];
    const itemsHtml = items.slice(0, 5).map(it => {
        const size = it.size ? ` · ${it.size}` : '';
        return `<li>${escapeHtml(it.product_name)}${size} × ${it.quantity}</li>`;
    }).join('');
    const more = items.length > 5 ? `<li>+${items.length - 5} sản phẩm khác</li>` : '';

    const payLabel = order.payment_method === 'transfer' ? 'Chuyển khoản' : 'COD';
    const isTracking = !['pending', 'cancelled'].includes(order.status);

    return `
        <article class="order-card" data-order-id="${order.id}">
            <div class="order-card-header">
                <div>
                    <div class="order-card-id">Đơn hàng #${order.id}</div>
                    <div class="order-card-meta">${formatDate(order.created_at)} · ${payLabel}</div>
                </div>
                <span class="order-status-badge ${order.status}">
                    <i class="fa-solid ${st.icon}"></i> ${st.label}
                </span>
            </div>
            <div class="order-card-body">
                <ul class="order-items-preview">${itemsHtml}${more}</ul>
                <div class="order-total-row">
                    <span>Tổng thanh toán</span>
                    <strong>${Number(order.total_amount).toLocaleString('vi-VN')}đ</strong>
                </div>
                <p style="font-size:12px;color:#888;margin-bottom:12px;">
                    <i class="fa-solid fa-location-dot"></i> ${escapeHtml(order.address)}
                </p>
                ${isTracking
                    ? '<p style="font-size:11px;color:#27ae60;margin-bottom:10px;"><i class="fa-solid fa-circle-check"></i> Shop đã xác nhận — theo dõi giao hàng</p>'
                    : ''}
                ${buildTimelineHtml(order)}
            </div>
        </article>`;
}

function renderOrdersList() {
    const list = filterOrders();
    const listEl = document.getElementById('orders-list');
    const emptyEl = document.getElementById('orders-empty');

    if (!list.length) {
        listEl.innerHTML = '';
        emptyEl.hidden = false;
        const msgs = {
            pending: 'Không có đơn chờ xác nhận',
            tracking: 'Chưa có đơn đang giao — đợi shop xác nhận đơn của bạn',
            delivered: 'Chưa có đơn hoàn tất',
            cancelled: 'Không có đơn đã hủy',
            all: 'Chưa có đơn hàng',
        };
        emptyEl.querySelector('p').textContent = msgs[activeFilter] || msgs.all;
        return;
    }

    emptyEl.hidden = true;
    listEl.innerHTML = list.map(renderOrderCard).join('');
}
