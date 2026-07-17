// ===== DETAILS.JS - Đã sửa: dùng UserData thống nhất =====

window.onload = function() {
    const productId = sessionStorage.getItem('selectedProductId');
    const product = products.find(p => p.id === parseInt(productId));
    const content = document.getElementById('product-detail-content');

    if (product) {
        // Cập nhật breadcrumb nếu có
        const breadcrumb = document.getElementById('breadcrumb-name');
        if (breadcrumb) breadcrumb.textContent = product.name;
        document.title = product.name + ' | FashionHub';

        const stars = Array(5).fill(0).map((_, i) =>
            `<i class="${i < product.rating ? 'fa-solid' : 'fa-regular'} fa-star"></i>`
        ).join('');

        const originalPrice = Math.round(product.price * 1.15 / 1000) * 1000;
        const discount = Math.round((1 - product.price / originalPrice) * 100);

        content.innerHTML = `
    <div class="detail-grid">
        <!-- LEFT: ẢNH -->
        <div class="detail-img-section">
            <div class="main-img-wrapper main-img-wrapper--zoomable" role="button" tabindex="0" aria-label="Phóng to ảnh sản phẩm">
                ${product.isNew ? '<div class="img-badge">MỚI</div>' : ''}
                <img src="${product.img}" alt="${product.name}" id="main-product-img"
                     onerror="this.src='https://via.placeholder.com/500x625?text=FashionHub'">
                <span class="img-zoom-hint"><i class="fa-solid fa-magnifying-glass-plus"></i> Nhấn để phóng to</span>
            </div>
            <div class="thumb-strip">
                <div class="thumb active" onclick="changeImg(this, '${product.img}')">
                    <img src="${product.img}" alt="">
                </div>
                <div class="thumb" onclick="changeImg(this, '${product.img}')">
                    <img src="${product.img}" alt="" style="filter:brightness(1.1);">
                </div>
                <div class="thumb" onclick="changeImg(this, '${product.img}')">
                    <img src="${product.img}" alt="" style="filter:saturate(1.3);">
                </div>
            </div>
        </div>

        <!-- RIGHT: THÔNG TIN -->
        <div class="detail-info">
            <div class="product-tag">${getCategoryLabel(product.category)}</div>
            <h1 class="product-title">${product.name}</h1>

            <div class="rating-row">
                <div class="stars">${stars}</div>
                <span class="rating-count">${product.rating}.0</span>
                <span class="sold-count">Đã bán 1.5k+</span>
            </div>

            <div class="price-section">
                <div>
                    <span class="price-main">${product.price.toLocaleString('vi-VN')}đ</span>
                    <span class="price-original">${originalPrice.toLocaleString('vi-VN')}đ</span>
                </div>
                <span class="price-save">-${discount}% HÔM NAY</span>
            </div>

            <!-- SIZE SELECTOR -->
            <div>
                <div class="section-label">
                    Chọn kích cỡ
                    <span class="size-guide-link" onclick="document.getElementById('size-guide-popup')?.classList.add('open')">
                        <i class="fa-solid fa-ruler"></i> Hướng dẫn chọn size
                    </span>
                </div>
                <div class="sizes-grid" id="sizes-grid">
                    <button class="size-btn" onclick="selectSize(this)">S</button>
                    <button class="size-btn active" onclick="selectSize(this)">M</button>
                    <button class="size-btn" onclick="selectSize(this)">L</button>
                    <button class="size-btn" onclick="selectSize(this)">XL</button>
                    <button class="size-btn" onclick="selectSize(this)">XXL</button>
                </div>
                <p id="size-hint" style="font-size:12px;color:#ee4d2d;margin-top:8px;display:none;">
                    <i class="fa-solid fa-circle-exclamation"></i> Vui lòng chọn kích cỡ
                </p>
            </div>

            <!-- SỐ LƯỢNG -->
            <div class="qty-row">
                <span class="qty-label">Số lượng</span>
                <div class="qty-control">
                    <button class="qty-btn" onclick="changeQty(-1)">−</button>
                    <input type="number" class="qty-num" id="qty-input" value="1" min="1" max="99" readonly>
                    <button class="qty-btn" onclick="changeQty(1)">+</button>
                </div>
            </div>

            <!-- ACTION BUTTONS -->
            <div class="action-row">
                <button class="btn-cart" onclick="addToCart(${product.id})">
                    <i class="fa-solid fa-cart-plus"></i> THÊM VÀO GIỎ
                </button>
                <button class="btn-buynow" onclick="buyNow(${product.id})">
                    <i class="fa-solid fa-bolt"></i> MUA NGAY
                </button>
            </div>

            <!-- TRUST BADGES -->
            <div class="trust-badges">
                <div class="badge-item">
                    <i class="fa-solid fa-rotate-left"></i>
                    <span>Đổi trả 7 ngày</span>
                </div>
                <div class="badge-item">
                    <i class="fa-solid fa-truck-fast"></i>
                    <span>Giao hàng nhanh</span>
                </div>
                <div class="badge-item">
                    <i class="fa-solid fa-shield-halved"></i>
                    <span>Bảo hành chính hãng</span>
                </div>
            </div>
        </div>
    </div>`;

        // Hiện tabs nếu có
        const tabsSection = document.getElementById('tabs-section');
        if (tabsSection) tabsSection.style.display = 'block';

    } else {
        content.innerHTML = `
            <div style="text-align:center;padding:80px 0;">
                <i class="fa-solid fa-box-open" style="font-size:48px;color:#ddd;"></i>
                <p style="margin-top:20px;color:#888;">Không tìm thấy sản phẩm</p>
                <a href="product.html" style="display:inline-block;margin-top:16px;padding:10px 28px;background:#ee4d2d;color:#fff;border-radius:8px;text-decoration:none;">Xem sản phẩm khác</a>
            </div>`;
    }

    // Cập nhật badge giỏ hàng & yêu thích
    UserData.refreshUI();
};

function getCategoryLabel(cat) {
    return { shirt: 'ÁO', pants: 'QUẦN', access: 'PHỤ KIỆN' }[cat] || cat.toUpperCase();
}

// ===== SIZE =====
let selectedSize = 'M';

function selectSize(btn) {
    document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedSize = btn.textContent.trim();
    const hint = document.getElementById('size-hint');
    if (hint) hint.style.display = 'none';
}

// ===== QUANTITY =====
function changeQty(delta) {
    const input = document.getElementById('qty-input');
    let val = parseInt(input.value) + delta;
    if (val < 1) val = 1;
    if (val > 99) val = 99;
    input.value = val;
}

// ===== THUMBNAIL =====
function changeImg(thumb, src) {
    document.querySelectorAll('.thumb').forEach(t => t.classList.remove('active'));
    thumb.classList.add('active');
    const img = document.getElementById('main-product-img');
    if (img) img.src = src;
}

// ===== TABS =====
function switchTab(name) {
    document.querySelectorAll('.tab-btn').forEach((b, i) => {
        b.classList.toggle('active', ['desc','specs','reviews'][i] === name);
    });
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    const tab = document.getElementById('tab-' + name);
    if (tab) tab.classList.add('active');
}

// ===== THÊM VÀO GIỎ HÀNG - Dùng UserData =====
function addToCart(id) {
    const qty = parseInt(document.getElementById('qty-input')?.value, 10) || 1;
    if (!UserData.addToCart(id, { quantity: qty, size: selectedSize || null })) return;
    const sizeLabel = selectedSize ? ` (Size ${selectedSize})` : '';
    Notify.success(`Đã thêm vào giỏ hàng${sizeLabel}`);
}

function buyNow(id) {
    if (!selectedSize) {
        const hint = document.getElementById('size-hint');
        if (hint) hint.style.display = 'block';
        return;
    }
    addToCart(id);
    setTimeout(() => window.location.href = 'cart.html', 500);
}

// ESC để đóng modal
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        if (typeof closeModal === 'function') closeModal();
        if (typeof AuthModal !== 'undefined') AuthModal.close();
    }
});