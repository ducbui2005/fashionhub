const CAT_LABEL = { shirt: 'Áo', pants: 'Quần', access: 'Phụ kiện' };

document.addEventListener('DOMContentLoaded', async () => {
    await catalogReady;
    await UserData.bootstrap();
    initApp();
    setupEventListeners();
});

function initApp() {
    const productList = document.getElementById('product-list');
    if (!productList) return;

    const categoryToFilter = localStorage.getItem('filterCategory');

    if (categoryToFilter) {
        const filtered = products.filter(p => p.category === categoryToFilter);
        renderProducts(filtered);

        const title = document.querySelector('.container h3');
        const label = CAT_LABEL[categoryToFilter] || categoryToFilter;
        if (title) title.innerText = 'Bộ sưu tập: ' + label;

        const activeBtn = document.querySelector(`.filter-btn[data-category="${categoryToFilter}"]`);
        if (activeBtn) {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            activeBtn.classList.add('active');
        }

        localStorage.removeItem('filterCategory');
    } else {
        renderProducts(products);
    }
}

function setupEventListeners() {
    const productList = document.getElementById('product-list');
    if (!productList) return;

    const searchInput = document.querySelector('.search-box input');
    if (searchInput) {
        searchInput.addEventListener('input', filterAll);
    }
    const categoryBtns = document.querySelectorAll('.filter-btn');
    categoryBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            categoryBtns.forEach(b => b.classList.remove('active'));
            e.currentTarget.classList.add('active');
            filterAll();
        });
    });

    const priceSelect = document.getElementById('price-filter');
    if (priceSelect) {
        priceSelect.addEventListener('change', filterAll);
    }
}

function renderProducts(data) {
    const productList = document.getElementById('product-list');
    if (!productList) return;

    const wishlist = UserData.getWishlist();

    productList.innerHTML = data.map(item => {
        const isLiked = wishlist.includes(Number(item.id));
        return `
        <div class="product-card" onclick="goToDetail(${item.id})">
            <div class="product-img">
                <img src="${item.img}" alt="${item.name}">
                <div class="wishlist-btn ${isLiked ? 'active' : ''}" 
                     onclick="event.stopPropagation(); toggleWishlist(${item.id})">
                    <i class="${isLiked ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
                </div>
            </div>
            <div class="product-info">
                <h4>${item.name}</h4>
                <p class="price">${item.price.toLocaleString('vi-VN')}đ</p>
                <button class="btn-add-cart" onclick="event.stopPropagation(); addToCart(${item.id})">
                    <i class="fa-solid fa-cart-shopping"></i> Thêm vào giỏ
                </button>
            </div>
        </div>`;
    }).join('');
}

function filterAll() {
    const searchInput = document.querySelector('.search-box input');
    const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';
    const activeBtn = document.querySelector('.filter-btn.active');
    const activeCategory = activeBtn ? activeBtn.dataset.category : 'all';
    const priceRange = document.getElementById('price-filter')?.value || 'all';

    const filteredResult = products.filter(item => {
        const matchSearch = item.name.toLowerCase().includes(searchTerm);
        const matchCategory = (activeCategory === 'all' || item.category === activeCategory);
        let matchPrice = true;
        if (priceRange === 'low') matchPrice = item.price < 500000;
        else if (priceRange === 'high') matchPrice = item.price >= 500000;

        return matchSearch && matchCategory && matchPrice;
    });

    renderProducts(filteredResult);
}

async function toggleWishlist(id) {
    if (!AuthModal.requireLogin('Vui lòng đăng nhập để thêm vào yêu thích')) return;
    const ok = await UserData.toggleWishlist(id);
    if (!ok) {
        Notify.error('Không lưu được yêu thích. Thử đăng xuất rồi đăng nhập lại.');
        return;
    }
    filterAll();
    UserData.refreshUI();
}

async function addToCart(id) {
    const item = products.find(p => Number(p.id) === Number(id));
    if (!item) return;

    let options = {};
    if (item.category !== 'access') {
        const inv = await InventoryStore.resolve(item.id, item.category);
        const size = InventoryStore.pickDefaultSize(inv.bySize, inv.sizeList);
        const qty = Number(inv.bySize[size]) || 0;
        if (qty <= 0) {
            Notify.error('Sản phẩm đang hết hàng ở tất cả size');
            return;
        }
        options = { size };
    }

    if (!(await UserData.addToCart(id, options))) return;

    const panel = document.getElementById('page-cart-panel');
    if (panel) {
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    Notify.success(item.category !== 'access' && options.size
        ? `Đã thêm vào giỏ hàng (Size ${options.size})`
        : 'Đã thêm vào giỏ hàng');
}

function goToDetail(id) {
    sessionStorage.setItem('selectedProductId', id);
    window.location.href = 'details.html';
}
