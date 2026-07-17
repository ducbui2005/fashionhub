const COLLECTION_META = {
    shirt: {
        title: 'ÁO',
        desc: 'Áo sơ mi, thun, hoodie — đồng bộ từ cửa hàng',
        fallbackImg: 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?q=80&w=1200&auto=format&fit=crop',
    },
    pants: {
        title: 'QUẦN',
        desc: 'Quần jean, kaki, jogger — mẫu mới mỗi tuần',
        fallbackImg: 'https://images.unsplash.com/photo-1473966968600-fa801b544a8b?q=80&w=1200&auto=format&fit=crop',
    },
    access: {
        title: 'PHỤ KIỆN',
        desc: 'Mũ, túi, thắt lưng và phụ kiện thời trang',
        fallbackImg: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?q=80&w=1200&auto=format&fit=crop',
    },
};

const COLLECTION_ORDER = ['shirt', 'pants', 'access'];

document.addEventListener('DOMContentLoaded', async () => {
    await catalogReady;
    await UserData.bootstrap();
    renderCollections();
    UserData.refreshUI();
});

function renderCollections() {
    const grid = document.getElementById('collections-grid');
    const summary = document.getElementById('collections-summary');
    if (!grid) return;

    grid.innerHTML = '<p style="text-align:center;color:#888;padding:48px;">Đang tải bộ sưu tập...</p>';

    const total = products.length;
    if (summary) {
        summary.textContent = total
            ? `${total} sản phẩm đang bán — dữ liệu từ database`
            : 'Chưa có sản phẩm trong database';
    }

    if (!total) {
        grid.innerHTML = `
            <p style="text-align:center;color:#888;padding:48px;grid-column:1/-1;">
                <i class="fa-solid fa-box-open" style="font-size:40px;display:block;margin-bottom:12px;color:#ddd;"></i>
                Chưa có sản phẩm. Admin thêm sản phẩm tại trang quản trị.
            </p>`;
        return;
    }

    grid.innerHTML = COLLECTION_ORDER.map(cat => {
        const items = products.filter(p => p.category === cat);
        const meta = COLLECTION_META[cat];
        const cover = items.find(p => p.img)?.img || meta.fallbackImg;
        const countLabel = items.length
            ? `${items.length} sản phẩm`
            : 'Đang cập nhật';

        return `
            <div class="collection-card" onclick="filterByCollection('${cat}')" role="button" tabindex="0"
                 onkeydown="if(event.key==='Enter')filterByCollection('${cat}')">
                <img src="${escapeAttr(cover)}" alt="${escapeAttr(meta.title)}"
                     onerror="this.src='${meta.fallbackImg}'">
                <div class="collection-overlay">
                    <h3>${meta.title}</h3>
                    <p>${meta.desc}</p>
                    <span class="collection-count">${countLabel}</span>
                    <button type="button" class="btn-explore">KHÁM PHÁ NGAY</button>
                </div>
            </div>`;
    }).join('');
}

function escapeAttr(s) {
    return String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;');
}

function filterByCollection(category) {
    localStorage.setItem('filterCategory', category);
    window.location.href = 'product.html';
}

window.filterByCollection = filterByCollection;
