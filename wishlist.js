window.onload = async function () {
    await UserData.bootstrap();

    if (!UserData.getUserId()) {
        if (AuthModal.isLoggedIn()) {
            Notify.error('Phiên đăng nhập không hợp lệ. Vui lòng đăng xuất và đăng nhập lại.');
        } else {
            AuthModal.open('login');
            AuthModal.toast('Vui lòng đăng nhập để xem danh sách yêu thích', '#ee4d2d');
        }
        document.getElementById('wishlist-list').innerHTML = '';
        const emptyMsg = document.getElementById('empty-wishlist');
        emptyMsg.style.display = 'block';
        emptyMsg.innerHTML = `
            <i class="fa-solid fa-lock" style="font-size: 50px; color: #ccc;"></i>
            <p style="margin-top: 20px; color: #666;">Vui lòng đăng nhập để xem danh sách yêu thích.</p>
            <button onclick="AuthModal.open('login')" class="btn-buy-now" style="display: inline-block; margin-top: 20px; border:none; cursor:pointer; padding: 10px 30px;">Đăng nhập ngay</button>
        `;
        return;
    }
    renderWishlist();
    UserData.refreshUI();
};

function renderWishlist() {
    const wishlistIds = UserData.getWishlist().map(id => Number(id));
    const wishlistContainer = document.getElementById('wishlist-list');
    const emptyMsg = document.getElementById('empty-wishlist');

    if (wishlistIds.length === 0) {
        wishlistContainer.innerHTML = '';
        emptyMsg.style.display = 'block';
        emptyMsg.innerHTML = `
            <i class="fa-solid fa-heart-crack" style="font-size: 50px; color: #ccc;"></i>
            <p style="margin-top: 20px; color: #666;">Bạn chưa thích sản phẩm nào.</p>
            <a href="index.html" class="btn-buy-now" style="display: inline-block; margin-top: 20px; text-decoration: none; padding: 10px 30px;">Tiếp tục mua sắm</a>
        `;
        return;
    }

    emptyMsg.style.display = 'none';

    const favoriteProducts = products.filter(p => wishlistIds.includes(Number(p.id)));

    if (favoriteProducts.length === 0) {
        wishlistContainer.innerHTML = '';
        emptyMsg.style.display = 'block';
        emptyMsg.innerHTML = `
            <i class="fa-solid fa-heart-crack" style="font-size: 50px; color: #ccc;"></i>
            <p style="margin-top: 20px; color: #666;">Không tìm thấy sản phẩm yêu thích.</p>
            <a href="index.html" class="btn-buy-now" style="display: inline-block; margin-top: 20px; text-decoration: none; padding: 10px 30px;">Tiếp tục mua sắm</a>
        `;
        return;
    }

    wishlistContainer.innerHTML = favoriteProducts.map(item => `
        <div class="product-card">
            <div class="product-img" style="position: relative;">
                <img src="${item.img}" alt="${item.name}" onclick="goToDetail(${item.id})" style="cursor:pointer;">
                <div onclick="removeFromWishlist(${item.id})"
                     style="position: absolute; top: 10px; right: 10px; background: #fff; width: 35px; height: 35px; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; color: #ff4757; box-shadow: 0 2px 5px rgba(0,0,0,0.15);"
                     title="Xoá khỏi yêu thích">
                    <i class="fa-solid fa-trash-can"></i>
                </div>
            </div>
            <div class="product-info" style="padding: 15px; text-align: center;">
                <h4 style="margin-bottom: 8px; font-size: 15px; cursor:pointer;" onclick="goToDetail(${item.id})">${item.name}</h4>
                <p style="color: #ee4d2d; font-weight: bold; margin-bottom: 15px;">${item.price.toLocaleString('vi-VN')}đ</p>
                <button class="btn-add-cart" onclick="addToCart(${item.id})"
                        style="width: 100%; padding: 10px; background: #222; color: #fff; border: none; border-radius: 5px; cursor: pointer; transition: background 0.2s;"
                        onmouseover="this.style.background='#ee4d2d'" onmouseout="this.style.background='#222'">
                    <i class="fa-solid fa-cart-plus"></i> Thêm vào giỏ hàng
                </button>
            </div>
        </div>
    `).join('');
}

async function removeFromWishlist(id) {
    await UserData.removeFromWishlist(id);
    renderWishlist();
    UserData.refreshUI();
}

async function addToCart(id) {
    if (!(await UserData.addToCart(id))) return;
    AuthModal.toast('Đã thêm sản phẩm vào giỏ hàng! 🛒', '#2ed573');
}

function goToDetail(id) {
    sessionStorage.setItem('selectedProductId', id);
    window.location.href = 'details.html';
}
