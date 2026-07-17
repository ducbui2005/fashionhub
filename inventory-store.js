/**
 * Tồn kho — chỉ từ MySQL (bảng inventory + products.stock)
 */
const InventoryStore = {
    SIZES: {
        shirt: ['S', 'M', 'L', 'XL', 'XXL'],
        pants: ['28', '29', '30', '31', '32', '33', '34'],
        access: ['Free Size'],
    },

    getSizesForCategory(category) {
        return this.SIZES[category] || ['Free Size'];
    },

    sum(bySize) {
        return Object.values(bySize || {}).reduce((s, q) => s + (Number(q) || 0), 0);
    },

    async fetchFromApi(productId) {
        try {
            const res = await fetch(`./api/inventory.php?product_id=${productId}`);
            const json = await res.json();
            if (json.success && json.data) {
                return json.data;
            }
        } catch (e) {
            console.warn('Inventory API:', e);
        }
        return null;
    },

    async fetchAllFromApi() {
        try {
            const res = await fetch('./api/inventory.php?all=1');
            const json = await res.json();
            if (json.success && json.data) {
                return json.data;
            }
        } catch (e) {
            console.warn('Inventory API all:', e);
        }
        return {};
    },

    async resolve(productId, category) {
        const api = await this.fetchFromApi(productId);
        const sizeList = this.getSizesForCategory(category);

        let bySize = {};
        let source = 'default';

        if (api?.bySize && Object.keys(api.bySize).length > 0) {
            bySize = { ...api.bySize };
            source = 'database';
        } else if (api && Number(api.totalStock) > 0) {
            sizeList.forEach(s => { bySize[s] = 0; });
            bySize[sizeList[0]] = Number(api.totalStock);
            source = 'database-total';
        } else {
            sizeList.forEach(s => { bySize[s] = 0; });
        }

        sizeList.forEach(s => {
            if (bySize[s] === undefined) bySize[s] = 0;
        });

        let totalStock = api?.totalStock;
        if (totalStock === undefined || totalStock === null) {
            totalStock = this.sum(bySize);
        }

        return { bySize, totalStock, source, sizeList };
    },

    buildSizeButtonsHtml(bySize, sizeList) {
        return sizeList.map(size => {
            const qty = Number(bySize[size]) || 0;
            const out = qty <= 0;
            const low = qty > 0 && qty <= 10;
            const cls = ['size-btn', out ? 'out-of-stock' : '', low ? 'low-stock' : ''].filter(Boolean).join(' ');
            const title = out ? 'Hết hàng' : `Còn ${qty} cái`;
            const disabled = out ? 'disabled' : '';
            return `<button type="button" class="${cls}" ${disabled} title="${title}" onclick="selectSize(this)" data-qty="${qty}">${size}</button>`;
        }).join('');
    },

    pickDefaultSize(bySize, sizeList) {
        for (const s of sizeList) {
            if ((Number(bySize[s]) || 0) > 0) return s;
        }
        return sizeList[0] || 'M';
    },

    async syncToDatabase(productId, bySize) {
        try {
            const res = await fetch('./api/inventory.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ product_id: productId, sizes: bySize }),
            });
            return await res.json();
        } catch {
            return { success: false };
        }
    },
};

window.InventoryStore = InventoryStore;
