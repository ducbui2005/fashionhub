/** Danh sách sản phẩm — luôn lấy từ MySQL (api/products.php) */
let products = [];

const Catalog = {
    _loaded: false,

    normalize(row) {
        return {
            id: Number(row.id),
            name: row.name,
            category: row.category,
            price: Number(row.price),
            img: row.img || '',
            isNew: !!(row.isNew ?? row.is_new),
            rating: Number(row.rating ?? 5),
            stock: Number(row.stock ?? 0),
        };
    },

    async load() {
        if (this._loaded && products.length) {
            return products;
        }
        try {
            const res = await fetch('./api/products.php');
            const json = await res.json();
            if (json.success && Array.isArray(json.data)) {
                products = json.data.map(r => this.normalize(r));
                this._loaded = true;
                return products;
            }
            throw new Error(json.message || 'Không tải được sản phẩm');
        } catch (e) {
            console.error('Catalog.load:', e);
            if (typeof Notify !== 'undefined') {
                Notify.error('Không kết nối được database. Kiểm tra XAMPP và bảng products.');
            }
            products = [];
            return products;
        }
    },

    async getById(id) {
        const numId = Number(id);
        let found = products.find(p => Number(p.id) === numId);
        if (found) return found;
        try {
            const res = await fetch(`./api/products.php?id=${numId}`);
            const json = await res.json();
            if (json.success && json.data) {
                found = this.normalize(json.data);
                const idx = products.findIndex(p => Number(p.id) === numId);
                if (idx >= 0) products[idx] = found;
                else products.push(found);
                return found;
            }
        } catch (e) {
            console.warn('Catalog.getById:', e);
        }
        return null;
    },
};

const catalogReady = Catalog.load();
window.Catalog = Catalog;
window.catalogReady = catalogReady;
