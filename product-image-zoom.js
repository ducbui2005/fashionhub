/**
 * Zoom ảnh sản phẩm — click ảnh chính hoặc thumbnail để mở lightbox
 */
const ProductImageZoom = {
    scale: 1,
    minScale: 1,
    maxScale: 4,
    panX: 0,
    panY: 0,
    isDragging: false,
    dragStart: { x: 0, y: 0, panX: 0, panY: 0 },

    init() {
        if (this._inited) return;
        this._inited = true;
        this._buildOverlay();
        this._bindPreviewClicks();
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.close();
        });
    },

    _buildOverlay() {
        const overlay = document.createElement('div');
        overlay.className = 'img-zoom-overlay';
        overlay.id = 'img-zoom-overlay';
        overlay.innerHTML = `
            <div class="img-zoom-topbar">
                <span class="img-zoom-title" id="img-zoom-title"></span>
                <div class="img-zoom-controls">
                    <button type="button" class="img-zoom-btn" data-zoom="out" title="Thu nhỏ"><i class="fa-solid fa-minus"></i></button>
                    <span class="img-zoom-level" id="img-zoom-level">100%</span>
                    <button type="button" class="img-zoom-btn" data-zoom="in" title="Phóng to"><i class="fa-solid fa-plus"></i></button>
                    <button type="button" class="img-zoom-btn" data-zoom="reset" title="Đặt lại"><i class="fa-solid fa-rotate-left"></i></button>
                    <button type="button" class="img-zoom-btn img-zoom-close" data-zoom="close" title="Đóng">&times;</button>
                </div>
            </div>
            <div class="img-zoom-stage" id="img-zoom-stage">
                <img src="" alt="" id="img-zoom-target">
            </div>
            <p class="img-zoom-footer">Cuộn chuột / chụm để zoom · Kéo để di chuyển · ESC để đóng</p>`;

        document.body.appendChild(overlay);

        this.overlay = overlay;
        this.stage = overlay.querySelector('#img-zoom-stage');
        this.img = overlay.querySelector('#img-zoom-target');
        this.levelEl = overlay.querySelector('#img-zoom-level');
        this.titleEl = overlay.querySelector('#img-zoom-title');

        overlay.querySelector('[data-zoom="close"]').addEventListener('click', () => this.close());
        overlay.querySelector('[data-zoom="in"]').addEventListener('click', () => this.zoomBy(0.35));
        overlay.querySelector('[data-zoom="out"]').addEventListener('click', () => this.zoomBy(-0.35));
        overlay.querySelector('[data-zoom="reset"]').addEventListener('click', () => this.resetTransform());

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) this.close();
        });

        this.stage.addEventListener('wheel', (e) => {
            e.preventDefault();
            this.zoomBy(e.deltaY < 0 ? 0.2 : -0.2);
        }, { passive: false });

        this.stage.addEventListener('dblclick', () => {
            if (this.scale > 1.2) this.resetTransform();
            else this.setScale(2.2);
        });

        this.stage.addEventListener('mousedown', (e) => this._startDrag(e));
        window.addEventListener('mousemove', (e) => this._onDrag(e));
        window.addEventListener('mouseup', () => this._endDrag());

        this.stage.addEventListener('touchstart', (e) => this._onTouchStart(e), { passive: false });
        this.stage.addEventListener('touchmove', (e) => this._onTouchMove(e), { passive: false });
        this.stage.addEventListener('touchend', () => this._endDrag());
    },

    _bindPreviewClicks() {
        document.addEventListener('click', (e) => {
            const wrapper = e.target.closest('.main-img-wrapper--zoomable');
            if (wrapper) {
                const img = wrapper.querySelector('#main-product-img, .main-product-img');
                if (img?.src) {
                    e.preventDefault();
                    this.open(img.src, img.alt);
                }
                return;
            }

        });

        document.addEventListener('dblclick', (e) => {
            const thumb = e.target.closest('.thumb');
            if (!thumb) return;
            const thumbImg = thumb.querySelector('img');
            const mainImg = document.getElementById('main-product-img');
            const src = thumbImg?.src || mainImg?.src;
            if (src) this.open(src, mainImg?.alt || '');
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const wrapper = document.activeElement?.closest?.('.main-img-wrapper--zoomable');
                if (wrapper) {
                    const img = wrapper.querySelector('#main-product-img, .main-product-img');
                    if (img?.src) this.open(img.src, img.alt);
                }
            }
        });
    },

    open(src, alt = '') {
        this.init();
        this.img.src = src;
        this.img.alt = alt;
        this.titleEl.textContent = alt;
        this.resetTransform();
        this.overlay.classList.add('open');
        document.body.style.overflow = 'hidden';
    },

    close() {
        if (!this.overlay) return;
        this.overlay.classList.remove('open');
        document.body.style.overflow = '';
        this._endDrag();
    },

    resetTransform() {
        this.scale = 1;
        this.panX = 0;
        this.panY = 0;
        this._applyTransform();
    },

    setScale(next) {
        this.scale = Math.min(this.maxScale, Math.max(this.minScale, next));
        if (this.scale <= 1) {
            this.panX = 0;
            this.panY = 0;
        }
        this._applyTransform();
    },

    zoomBy(delta) {
        this.setScale(this.scale + delta);
    },

    _applyTransform() {
        if (!this.img) return;
        this.img.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.scale})`;
        if (this.levelEl) {
            this.levelEl.textContent = Math.round(this.scale * 100) + '%';
        }
    },

    _startDrag(e) {
        if (this.scale <= 1) return;
        this.isDragging = true;
        this.stage.classList.add('is-dragging');
        this.dragStart = {
            x: e.clientX,
            y: e.clientY,
            panX: this.panX,
            panY: this.panY,
        };
    },

    _onDrag(e) {
        if (!this.isDragging) return;
        this.panX = this.dragStart.panX + (e.clientX - this.dragStart.x);
        this.panY = this.dragStart.panY + (e.clientY - this.dragStart.y);
        this._applyTransform();
    },

    _endDrag() {
        this.isDragging = false;
        this.stage?.classList.remove('is-dragging');
    },

    _touchPinchDist: null,

    _onTouchStart(e) {
        if (e.touches.length === 2) {
            e.preventDefault();
            this._touchPinchDist = this._getTouchDistance(e.touches);
            return;
        }
        if (e.touches.length === 1 && this.scale > 1) {
            this.isDragging = true;
            this.dragStart = {
                x: e.touches[0].clientX,
                y: e.touches[0].clientY,
                panX: this.panX,
                panY: this.panY,
            };
        }
    },

    _onTouchMove(e) {
        if (e.touches.length === 2 && this._touchPinchDist) {
            e.preventDefault();
            const dist = this._getTouchDistance(e.touches);
            const delta = (dist - this._touchPinchDist) * 0.008;
            this._touchPinchDist = dist;
            this.zoomBy(delta);
            return;
        }
        if (this.isDragging && e.touches.length === 1) {
            e.preventDefault();
            this.panX = this.dragStart.panX + (e.touches[0].clientX - this.dragStart.x);
            this.panY = this.dragStart.panY + (e.touches[0].clientY - this.dragStart.y);
            this._applyTransform();
        }
    },

    _getTouchDistance(touches) {
        const dx = touches[0].clientX - touches[1].clientX;
        const dy = touches[0].clientY - touches[1].clientY;
        return Math.hypot(dx, dy);
    },
};

document.addEventListener('DOMContentLoaded', () => ProductImageZoom.init());
