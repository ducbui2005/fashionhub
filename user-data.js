const UserData = {
    _cart: [],

    getUser() {
        try {
            return JSON.parse(localStorage.getItem('fashionhub_user') || 'null');
        } catch {
            return null;
        }
    },

    getUserId() {
        const user = this.getUser();
        if (!user) return null;
        const raw = user.id ?? user.user_id;
        if (raw === undefined || raw === null || raw === '') return null;
        const num = Number(raw);
        return Number.isFinite(num) && num > 0 ? num : null;
    },

    cartKey() {
        return 'fashionhub_cart_guest';
    },

    _readGuestCart() {
        try {
            return JSON.parse(localStorage.getItem(this.cartKey()) || '[]');
        } catch {
            return [];
        }
    },

    _writeGuestCart(cart) {
        localStorage.setItem(this.cartKey(), JSON.stringify(cart));
    },

    _mapCartRow(row) {
        return {
            id: Number(row.product_id ?? row.id),
            name: row.name,
            price: Number(row.price),
            img: row.img,
            category: row.category,
            quantity: Number(row.quantity || 1),
            size: row.size || null,
            cartId: row.id || null,
        };
    },

    async syncCart() {
        const userId = this.getUserId();
        if (!userId) {
            this._cart = this._readGuestCart();
            return this._cart;
        }
        try {
            const res = await fetch(`./api/cart.php?user_id=${userId}`);
            const json = await res.json();
            if (json.success) {
                this._cart = (json.data || []).map(r => this._mapCartRow(r));
            }
        } catch (e) {
            console.warn('syncCart:', e);
        }
        return this._cart;
    },

    getCart() {
        return this._cart;
    },

    async addToCart(productId, options = {}) {
        const quantity = options.quantity || 1;
        let size = options.size ?? '';
        const item = typeof Catalog !== 'undefined'
            ? await Catalog.getById(productId)
            : products.find(p => Number(p.id) === Number(productId));
        if (!item) return false;

        if (!size && item.category === 'access') {
            size = 'Free Size';
        }

        const userId = this.getUserId();
        if (userId) {
            try {
                await fetch('./api/cart.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'add',
                        user_id: userId,
                        product_id: productId,
                        quantity,
                        size: size || '',
                    }),
                });
                await this.syncCart();
            } catch (e) {
                console.warn('addToCart API:', e);
                return false;
            }
        } else {
            const cart = this._readGuestCart();
            const idx = cart.findIndex(c =>
                Number(c.id) === Number(productId) && (c.size || '') === (size || '')
            );
            if (idx >= 0) {
                cart[idx].quantity = (cart[idx].quantity || 1) + quantity;
            } else {
                const entry = { ...item, quantity };
                if (size) entry.size = size;
                cart.push(entry);
            }
            this._writeGuestCart(cart);
            this._cart = cart;
        }
        this.refreshUI();
        return true;
    },

    async updateCartQuantity(index, delta) {
        const cart = this.getCart();
        const line = cart[index];
        if (!line) return;
        const newQty = (line.quantity || 1) + delta;
        if (newQty < 1) {
            await this.removeCartItem(index);
            return;
        }
        const userId = this.getUserId();
        if (userId) {
            try {
                await fetch('./api/cart.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'update',
                        user_id: userId,
                        product_id: line.id,
                        quantity: newQty,
                        size: line.size || '',
                    }),
                });
                await this.syncCart();
            } catch (e) {
                console.warn('updateCartQuantity:', e);
            }
        } else {
            cart[index].quantity = newQty;
            this._writeGuestCart(cart);
            this._cart = cart;
        }
        this.refreshUI();
    },

    async removeCartItem(index) {
        const cart = this.getCart();
        if (index < 0 || index >= cart.length) return;
        const line = cart[index];
        const userId = this.getUserId();

        if (userId) {
            try {
                const qs = line.cartId
                    ? `user_id=${userId}&cart_id=${line.cartId}`
                    : `user_id=${userId}&product_id=${line.id}&size=${encodeURIComponent(line.size || '')}`;
                await fetch(`./api/cart.php?${qs}`, { method: 'DELETE' });
                await this.syncCart();
            } catch (e) {
                console.warn('removeCartItem:', e);
            }
        } else {
            cart.splice(index, 1);
            this._writeGuestCart(cart);
            this._cart = cart;
        }
        this.refreshUI();
    },

    async clearCart() {
        const userId = this.getUserId();
        if (userId) {
            await fetch('./api/cart.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'clear', user_id: userId }),
            });
            await this.syncCart();
        } else {
            localStorage.removeItem(this.cartKey());
            this._cart = [];
        }
        this.refreshUI();
    },

    async getSavedAddress() {
        const user = this.getUser();
        if (!user?.id) return '';
        if (user.address) return String(user.address).trim();
        try {
            const res = await fetch(`./api/users.php?id=${user.id}`);
            const json = await res.json();
            if (json.success && json.data?.address) {
                this.updateUserProfile({ address: json.data.address }, false);
                return String(json.data.address).trim();
            }
        } catch (_) { /* ignore */ }
        return '';
    },

    async saveShippingAddress(address) {
        const user = this.getUser();
        if (!user?.id) return false;
        const trimmed = String(address || '').trim();
        if (!trimmed) return false;
        try {
            const res = await fetch('./api/users.php', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: user.id, address: trimmed }),
            });
            const json = await res.json();
            if (json.success) {
                this.updateUserProfile({ address: trimmed }, false);
                return true;
            }
        } catch (e) {
            console.warn('saveShippingAddress:', e);
        }
        return false;
    },

    updateUserProfile(fields, persist = true) {
        const user = this.getUser();
        if (!user) return;
        const next = { ...user, ...fields };
        if (persist) {
            localStorage.setItem('fashionhub_user', JSON.stringify(next));
        } else {
            localStorage.setItem('fashionhub_user', JSON.stringify(next));
        }
    },

    _wishlistCache: [],

    async syncWishlist() {
        const userId = this.getUserId();
        if (!userId) {
            this._wishlistCache = [];
            return [];
        }
        try {
            const res = await fetch(`./api/wishlist.php?user_id=${userId}`);
            const json = await res.json();
            if (json.success) {
                this._wishlistCache = (json.data || []).map(id => Number(id));
            }
        } catch (e) {
            console.warn('syncWishlist:', e);
        }
        return this._wishlistCache;
    },

    getWishlist() {
        return this._wishlistCache;
    },

    async toggleWishlist(productId) {
        const userId = this.getUserId();
        if (!userId) return false;
        try {
            const res = await fetch('./api/wishlist.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_id: userId, product_id: productId, toggle: true }),
            });
            const json = await res.json();
            if (json.success) {
                await this.syncWishlist();
                return json.data?.added !== false;
            }
        } catch (e) {
            console.warn('toggleWishlist:', e);
        }
        return false;
    },

    async removeFromWishlist(productId) {
        const userId = this.getUserId();
        if (!userId) return;
        await fetch(`./api/wishlist.php?user_id=${userId}&product_id=${productId}`, { method: 'DELETE' });
        await this.syncWishlist();
    },

    refreshUI() {
        const cart = this.getCart();
        const wishlist = this.getWishlist();
        const cartCount = cart.reduce((s, i) => s + (i.quantity || 1), 0);
        const wishlistCount = wishlist.length;

        document.querySelectorAll('#cart-icon span, .cart-badge').forEach(el => {
            el.innerText = cartCount;
        });
        document.querySelectorAll('#wishlist-icon span, .wishlist-badge, #wishlist-badge').forEach(el => {
            el.innerText = wishlistCount;
        });

        const miniWishlist = document.getElementById('mini-wishlist');
        if (miniWishlist && typeof products !== 'undefined') {
            if (wishlistCount === 0) {
                miniWishlist.innerHTML = `
                    <div class="nav-dropdown-header">
                        <span>Yêu thích</span>
                        <a href="wishlist.html">Xem tất cả</a>
                    </div>
                    <div class="nav-dropdown-body">
                        <div class="empty-msg">
                            <i class="fa-regular fa-heart"></i>
                            Chưa có sản phẩm yêu thích
                        </div>
                    </div>`;
            } else {
                const favs = products
                    .filter(p => wishlist.includes(Number(p.id)))
                    .slice(0, 4);
                miniWishlist.innerHTML = `
                    <div class="nav-dropdown-header">
                        <span>Yêu thích (${wishlistCount})</span>
                        <a href="wishlist.html">Xem tất cả</a>
                    </div>
                    <div class="nav-dropdown-body">
                        ${favs.map(i => `
                            <div class="dropdown-item" onclick="location.href='wishlist.html'">
                                <img src="${i.img}" alt="${i.name}">
                                <div>
                                    <h5>${i.name}</h5>
                                    <p>${i.price.toLocaleString('vi-VN')}đ</p>
                                </div>
                            </div>`).join('')}
                    </div>
                    <div class="nav-dropdown-footer">
                        <a href="wishlist.html">Xem danh sách yêu thích</a>
                    </div>`;
            }
        }

        const miniCart = document.getElementById('mini-cart');
        if (miniCart) {
            if (cartCount === 0) {
                miniCart.innerHTML = `
                    <div class="nav-dropdown-header">
                        <span>Giỏ hàng</span>
                        <a href="cart.html">Xem giỏ</a>
                    </div>
                    <div class="nav-dropdown-body">
                        <div class="empty-msg">
                            <i class="fa-solid fa-cart-shopping"></i>
                            Giỏ hàng đang trống
                        </div>
                    </div>`;
            } else {
                const items = cart.slice(0, 4);
                const total = cart.reduce((s, i) => s + i.price * (i.quantity || 1), 0);
                miniCart.innerHTML = `
                    <div class="nav-dropdown-header">
                        <span>Giỏ hàng (${cartCount} sp)</span>
                        <a href="cart.html">Xem giỏ</a>
                    </div>
                    <div class="nav-dropdown-body">
                        ${items.map(i => `
                            <div class="dropdown-item" onclick="location.href='cart.html'">
                                <img src="${i.img}" alt="${i.name}">
                                <div>
                                    <h5>${i.name}${i.size ? ' · ' + i.size : ''}</h5>
                                    <p>${(i.price * (i.quantity || 1)).toLocaleString('vi-VN')}đ × ${i.quantity || 1}</p>
                                </div>
                            </div>`).join('')}
                        ${cart.length > 4 ? `<div style="text-align:center;padding:8px;font-size:12px;color:#aaa;">+${cart.length - 4} sản phẩm khác</div>` : ''}
                    </div>
                    <div class="nav-dropdown-footer">
                        <a href="cart.html">Thanh toán · ${total.toLocaleString('vi-VN')}đ</a>
                    </div>`;
            }
        }

        this.renderPageCart();
    },

    renderPageCart() {
        const listEl = document.getElementById('page-cart-list');
        if (!listEl) return;

        const cart = this.getCart();
        const countEl = document.getElementById('page-cart-count');
        const footerEl = document.getElementById('page-cart-footer');
        const totalEl = document.getElementById('page-cart-total');
        const panelEl = document.getElementById('page-cart-panel');
        const cartCount = cart.reduce((s, i) => s + (i.quantity || 1), 0);

        if (countEl) {
            countEl.textContent = cartCount === 0
                ? '0 sản phẩm'
                : `${cartCount} sản phẩm`;
        }

        if (cart.length === 0) {
            listEl.innerHTML = '<p class="page-cart-empty">Chưa có sản phẩm — bấm <strong>Thêm vào giỏ</strong> ở trên.</p>';
            if (footerEl) footerEl.hidden = true;
            panelEl?.classList.remove('page-cart-panel--has-items');
            return;
        }

        panelEl?.classList.add('page-cart-panel--has-items');
        const total = cart.reduce((s, i) => s + i.price * (i.quantity || 1), 0);

        listEl.innerHTML = cart.map((item, index) => {
            const qty = item.quantity || 1;
            const lineTotal = item.price * qty;
            return `
                <article class="page-cart-item">
                    <img src="${item.img}" alt="${item.name}">
                    <div class="page-cart-item-info">
                        <h4>${item.name}</h4>
                        ${item.size ? `<span class="page-cart-size">Size ${item.size}</span>` : ''}
                        <p class="page-cart-price">${item.price.toLocaleString('vi-VN')}đ × ${qty}</p>
                        <p class="page-cart-line-total">${lineTotal.toLocaleString('vi-VN')}đ</p>
                    </div>
                    <button type="button" class="page-cart-remove" onclick="UserData.removeCartItem(${index})" title="Xóa">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </article>`;
        }).join('');

        if (totalEl) totalEl.textContent = total.toLocaleString('vi-VN') + 'đ';
        if (footerEl) footerEl.hidden = false;
    },

    async bootstrap() {
        await catalogReady;
        await Promise.all([this.syncCart(), this.syncWishlist()]);
        this.refreshUI();
    },
};

window.UserData = UserData;
