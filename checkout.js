const API_URL = './api/orders.php';

/** Dữ liệu thanh toán đồng bộ từ MySQL (giá admin, tồn kho) */
let checkoutData = { items: [], total: 0, errors: [] };

window.onload = async function () {
    await UserData.bootstrap();

    if (!UserData.getUserId()) {
        sessionStorage.setItem('openLogin', '1');
        window.location.href = 'index.html';
        return;
    }

    const ok = await refreshCheckoutFromDb();
    if (!ok) return;

    renderCheckout();
    await prefillUserInfo();
    await initShippingAddressUI();

    document.getElementById('form-checkout').onsubmit = async function (e) {
        e.preventDefault();
        await submitOrder();
    };

    document.getElementById('btn-address-save').addEventListener('click', saveAddressFromForm);
    document.getElementById('btn-address-edit').addEventListener('click', () => showAddressEditMode(true));
    document.getElementById('btn-address-cancel').addEventListener('click', cancelAddressEdit);
};

/** Tải giỏ + giá + tồn từ SQL (api/checkout.php) */
async function refreshCheckoutFromDb() {
    const userId = UserData.getUserId();
    try {
        const res = await fetch(`./api/checkout.php?user_id=${userId}`);
        const json = await res.json();

        if (!json.success) {
            Notify.error(json.message || 'Không tải được dữ liệu thanh toán');
            return false;
        }

        checkoutData = {
            items: json.data.items || [],
            total: Number(json.data.total) || 0,
            errors: json.data.errors || [],
        };

        UserData._cart = checkoutData.items.map(line => ({
            id: line.id,
            name: line.name,
            price: line.price,
            img: line.img,
            category: line.category,
            quantity: line.quantity,
            size: line.size,
            cartId: line.cart_id,
        }));

        if (checkoutData.errors.length) {
            checkoutData.errors.forEach(msg => Notify.error(msg));
        }

        if (!checkoutData.items.length) {
            Notify.error('Giỏ hàng trống hoặc sản phẩm đã hết. Vui lòng quay lại giỏ hàng.');
            setTimeout(() => { window.location.href = 'cart.html'; }, 2000);
            return false;
        }

        return true;
    } catch (e) {
        console.error(e);
        Notify.error('Không kết nối được server. Kiểm tra XAMPP.');
        return false;
    }
}

async function prefillUserInfo() {
    const user = UserData.getUser();
    if (!user?.id) return;

    const nameEl = document.getElementById('checkout-name');
    const phoneEl = document.getElementById('checkout-phone');
    const emailEl = document.getElementById('checkout-email');

    try {
        const res = await fetch(`./api/users.php?id=${user.id}`);
        const json = await res.json();
        if (json.success && json.data) {
            UserData.updateUserProfile(json.data);
            if (nameEl) nameEl.value = json.data.name || '';
            if (emailEl) emailEl.value = json.data.email || '';
            if (phoneEl) phoneEl.value = json.data.phone || '';
            return;
        }
    } catch (_) { /* fallback local */ }

    if (nameEl) nameEl.value = user.name || '';
    if (emailEl) emailEl.value = user.email || '';
    if (phoneEl) phoneEl.value = user.phone || '';
}

async function initShippingAddressUI() {
    const saved = await UserData.getSavedAddress();
    if (saved) {
        showAddressSavedMode(saved);
    } else {
        showAddressEditMode(false);
    }
}

function showAddressSavedMode(address) {
    const savedView = document.getElementById('address-saved-view');
    const editView = document.getElementById('address-edit-view');
    const textEl = document.getElementById('address-saved-text');
    const textarea = document.getElementById('checkout-address');

    textEl.textContent = address;
    textarea.value = address;
    textarea.removeAttribute('required');

    savedView.hidden = false;
    editView.hidden = true;
}

function showAddressEditMode(fromSaved) {
    const savedView = document.getElementById('address-saved-view');
    const editView = document.getElementById('address-edit-view');
    const textarea = document.getElementById('checkout-address');
    const cancelBtn = document.getElementById('btn-address-cancel');

    savedView.hidden = true;
    editView.hidden = false;
    textarea.setAttribute('required', 'required');

    if (fromSaved) {
        cancelBtn.hidden = false;
    } else {
        cancelBtn.hidden = true;
        textarea.value = '';
    }

    textarea.focus();
}

async function cancelAddressEdit() {
    const saved = await UserData.getSavedAddress();
    if (saved) {
        showAddressSavedMode(saved);
    } else {
        showAddressEditMode(false);
    }
}

async function saveAddressFromForm() {
    const textarea = document.getElementById('checkout-address');
    const address = textarea.value.trim();

    if (!address) {
        Notify.error('Vui lòng nhập địa chỉ giao hàng');
        textarea.focus();
        return;
    }

    const ok = await UserData.saveShippingAddress(address);

    const phone = document.getElementById('checkout-phone').value.trim();
    if (phone) {
        UserData.updateUserProfile({ phone });
    }

    if (ok) {
        showAddressSavedMode(address);
        Notify.success('Đã lưu địa chỉ vào tài khoản (database)');
    } else {
        Notify.error('Không lưu được địa chỉ lên server');
    }
}

function getShippingAddress() {
    const savedView = document.getElementById('address-saved-view');
    if (!savedView.hidden) {
        return document.getElementById('address-saved-text').textContent.trim();
    }
    return document.getElementById('checkout-address').value.trim();
}

function renderCheckout() {
    const checkoutItems = document.getElementById('checkout-items');
    const checkoutTotal = document.getElementById('checkout-total');
    const items = checkoutData.items;

    if (!items.length) {
        window.location.href = 'cart.html';
        return;
    }

    checkoutItems.innerHTML = items.map(item => {
        const quantity = item.quantity || 1;
        const sizeLabel = item.size ? ` · Size ${item.size}` : '';
        const stockHint = item.stock_available != null
            ? `<span class="checkout-stock-hint">Kho còn ${item.stock_available}</span>`
            : '';
        return `
            <div class="checkout-item-row checkout-item-row--db">
                <img src="${item.img}" alt="" class="checkout-item-thumb" onerror="this.style.display='none'">
                <div class="checkout-item-main">
                    <span class="checkout-item-name">${item.name}${sizeLabel} <b>×${quantity}</b></span>
                    ${stockHint}
                    <span class="checkout-item-unit">${Number(item.price).toLocaleString('vi-VN')}đ / sp</span>
                </div>
                <span class="checkout-item-price">${Number(item.line_total || item.price * quantity).toLocaleString('vi-VN')}đ</span>
            </div>`;
    }).join('');

    checkoutTotal.textContent = checkoutData.total.toLocaleString('vi-VN') + 'đ';

    const note = document.getElementById('checkout-db-note');
    if (note) {
        note.hidden = false;
    }
}

async function submitOrder() {
    const user = UserData.getUser();
    const userId = Number(user?.id);

    if (!userId) {
        Notify.error('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
        sessionStorage.setItem('openLogin', '1');
        setTimeout(() => { window.location.href = 'index.html'; }, 1500);
        return;
    }

    if (!(await refreshCheckoutFromDb())) {
        return;
    }

    const name = document.getElementById('checkout-name').value.trim();
    const phone = document.getElementById('checkout-phone').value.trim();
    const email = document.getElementById('checkout-email').value.trim();
    const address = getShippingAddress();
    const payRadio = document.querySelector('input[name="pay"]:checked');
    const payment = payRadio?.value === 'transfer' ? 'transfer' : 'cod';

    if (!phone) {
        Notify.error('Vui lòng nhập số điện thoại');
        document.getElementById('checkout-phone').focus();
        return;
    }
    if (!address) {
        Notify.error('Vui lòng nhập địa chỉ và bấm LƯU trước khi đặt hàng');
        showAddressEditMode(false);
        document.getElementById('checkout-address').focus();
        return;
    }

    try {
        await fetch('./api/users.php', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: userId, name, phone, email }),
        });
        UserData.updateUserProfile({ name, phone, email });
    } catch (_) { /* ignore */ }

    await UserData.saveShippingAddress(address);

    const orderData = {
        user_id: userId,
        customer_name: name,
        customer_phone: phone,
        customer_email: email,
        address,
        payment_method: payment,
        total_amount: checkoutData.total,
        items: checkoutData.items,
    };

    const btnSubmit = document.querySelector('.checkout-submit-btn');
    btnSubmit.disabled = true;
    btnSubmit.textContent = 'Đang xử lý...';

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(orderData),
        });

        const result = await response.json();

        if (result.success) {
            Notify.success(`Đặt hàng thành công! Mã đơn: #${result.data.order_id}`);
            await UserData.clearCart();
            setTimeout(() => {
                window.location.href = 'my-orders.html';
            }, 2000);
        } else {
            Notify.error('Lỗi: ' + result.message);
            await refreshCheckoutFromDb();
            renderCheckout();
            btnSubmit.disabled = false;
            btnSubmit.textContent = 'XÁC NHẬN ĐẶT HÀNG';
        }
    } catch (error) {
        Notify.error('Không thể kết nối server. Vui lòng thử lại!');
        btnSubmit.disabled = false;
        btnSubmit.textContent = 'XÁC NHẬN ĐẶT HÀNG';
        console.error('API Error:', error);
    }
}
