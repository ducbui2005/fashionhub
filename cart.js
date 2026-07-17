window.onload = async function () {
    await UserData.bootstrap();

    const userId = UserData.getUserId();
    if (userId) {
        try {
            const res = await fetch(`./api/checkout.php?user_id=${userId}`);
            const json = await res.json();
            if (json.success && json.data?.items) {
                UserData._cart = json.data.items.map(line => ({
                    id: line.id,
                    name: line.name,
                    price: line.price,
                    img: line.img,
                    category: line.category,
                    quantity: line.quantity,
                    size: line.size,
                    cartId: line.cart_id,
                }));
            }
        } catch (_) { /* dùng giỏ đã sync */ }
    }

    if (!userId) {
        if (AuthModal.isLoggedIn()) {
            Notify.error('Phiên đăng nhập không hợp lệ. Vui lòng đăng xuất và đăng nhập lại.');
        } else {
            AuthModal.open('login');
            AuthModal.toast('Vui lòng đăng nhập để xem giỏ hàng', '#ee4d2d');
        }
        document.getElementById('cart-content').innerHTML = '';
        const emptyCart = document.getElementById('empty-cart');
        emptyCart.style.display = 'block';
        emptyCart.innerHTML = `
            <i class="fa-solid fa-lock" style="font-size: 50px; color: #ccc;"></i>
            <p style="margin-top: 20px; color: #666;">Vui lòng đăng nhập để xem giỏ hàng.</p>
            <button onclick="AuthModal.open('login')" class="btn-buy-now" style="display:inline-block; margin-top:20px; border:none; cursor:pointer; padding: 10px 30px;">Đăng nhập ngay</button>
        `;
        return;
    }
    renderCart();
    UserData.refreshUI();
};

function renderCart() {
    const cart = UserData.getCart();
    const cartContent = document.getElementById('cart-content');
    const emptyCart = document.getElementById('empty-cart');

    if (cart.length === 0) {
        cartContent.innerHTML = '';
        emptyCart.style.display = 'block';
        emptyCart.innerHTML = `
            <i class="fa-solid fa-cart-shopping" style="font-size: 50px; color: #ccc;"></i>
            <p style="margin-top: 20px; color: #666;">Giỏ hàng đang trống!</p>
            <a href="index.html" class="btn-buy-now" style="display:inline-block; margin-top:20px; text-decoration:none; padding: 10px 30px;">Tiếp tục mua sắm</a>
        `;
        return;
    }

    emptyCart.style.display = 'none';

    let total = 0;
    let html = `
        <table class="cart-table" style="width: 100%; border-collapse: collapse;">
            <thead>
                <tr style="border-bottom: 2px solid #eee; text-align: left;">
                    <th style="padding: 15px;">Sản phẩm</th>
                    <th style="padding: 15px;">Giá</th>
                    <th style="padding: 15px;">Số lượng</th>
                    <th style="padding: 15px;">Tổng</th>
                    <th style="padding: 15px;">Thao tác</th>
                </tr>
            </thead>
            <tbody>
    `;

    cart.forEach((item, index) => {
        const qty = item.quantity || 1;
        const itemTotal = item.price * qty;
        total += itemTotal;
        html += `
            <tr style="border-bottom: 1px solid #eee;">
                <td style="padding: 15px;">
                    <div style="display: flex; align-items: center; gap: 15px;">
                        <img src="${item.img}" width="65" style="border-radius: 8px; object-fit:cover; height:65px;">
                        <div>
                            <span style="font-weight:600;">${item.name}</span>
                            ${item.size ? `<br><span style="font-size:12px;color:#888;">Size: ${item.size}</span>` : ''}
                        </div>
                    </div>
                </td>
                <td style="padding: 15px;">${item.price.toLocaleString('vi-VN')}đ</td>
                <td style="padding: 15px;">
                    <div class="quantity-controls" style="display:flex;align-items:center;gap:8px;">
                        <button onclick="updateQuantity(${index}, -1)" style="width:30px;height:30px;border:1px solid #ddd;background:#f5f5f5;border-radius:6px;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;">−</button>
                        <span style="min-width:24px;text-align:center;font-weight:600;">${qty}</span>
                        <button onclick="updateQuantity(${index}, 1)" style="width:30px;height:30px;border:1px solid #ddd;background:#f5f5f5;border-radius:6px;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;">+</button>
                    </div>
                </td>
                <td style="padding: 15px; color:#ee4d2d; font-weight:700;">${itemTotal.toLocaleString('vi-VN')}đ</td>
                <td style="padding: 15px;">
                    <button onclick="removeItem(${index})" style="background: none; border: 1px solid #ffdddd; color: #ff4757; cursor: pointer; padding:6px 12px; border-radius:6px; transition:all 0.2s;"
                            onmouseover="this.style.background='#ff4757';this.style.color='#fff'" onmouseout="this.style.background='none';this.style.color='#ff4757'">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    });

    html += `
            </tbody>
        </table>
        <div style="text-align: right; margin-top: 30px; padding: 20px; background:#fff; border-radius:12px;">
            <h3 style="margin-bottom:16px;">Tổng cộng: <span style="color: #ee4d2d; font-size: 24px;">${total.toLocaleString('vi-VN')}đ</span></h3>
            <button class="btn-buy-now" onclick="window.location.href='checkout.html'" style="padding: 14px 50px; font-size:15px;">
                🛒 THANH TOÁN NGAY
            </button>
        </div>
    `;

    cartContent.innerHTML = html;
}

async function updateQuantity(index, change) {
    await UserData.updateCartQuantity(index, change);
    renderCart();
}

async function removeItem(index) {
    await UserData.removeCartItem(index);
    renderCart();
}
