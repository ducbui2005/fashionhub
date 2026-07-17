/**
 * Thông báo popup góc phải trên — dùng chung toàn site
 * Notify.show('Nội dung', 'success' | 'error' | 'info' | 'warning')
 * Notify.show('Nội dung', '#ff4757') — hỗ trợ màu legacy
 */
const Notify = {
    TYPES: {
        success: { icon: 'fa-circle-check', accent: '#2ed573' },
        error: { icon: 'fa-circle-xmark', accent: '#ff4757' },
        info: { icon: 'fa-circle-info', accent: '#3498db' },
        warning: { icon: 'fa-triangle-exclamation', accent: '#f39c12' },
    },

    _colorToType(color) {
        const c = String(color).toLowerCase();
        if (['#ff4757', '#ee4d2d', '#e74c3c', '#f44336'].includes(c)) return 'error';
        if (['#888', '#6b7280', '#95a5a6'].includes(c)) return 'info';
        if (['#f39c12', '#ffa502'].includes(c)) return 'warning';
        return 'success';
    },

    _escape(text) {
        const el = document.createElement('div');
        el.textContent = text == null ? '' : String(text);
        return el.innerHTML;
    },

    _container() {
        let root = document.getElementById('fh-notify-container');
        if (!root) {
            root = document.createElement('div');
            root.id = 'fh-notify-container';
            root.className = 'fh-notify-container';
            root.setAttribute('aria-live', 'polite');
            document.body.appendChild(root);
        }
        return root;
    },

    show(message, typeOrColor = 'success', duration = 3500) {
        let type = typeOrColor;
        if (typeof typeOrColor === 'string' && typeOrColor.startsWith('#')) {
            type = this._colorToType(typeOrColor);
        }
        const meta = this.TYPES[type] || this.TYPES.info;

        const el = document.createElement('div');
        el.className = `fh-notify fh-notify--${type}`;
        el.setAttribute('role', 'alert');
        el.style.setProperty('--fh-notify-accent', meta.accent);
        el.innerHTML = `
            <div class="fh-notify__icon"><i class="fa-solid ${meta.icon}"></i></div>
            <div class="fh-notify__body"><p class="fh-notify__msg">${this._escape(message)}</p></div>
            <button type="button" class="fh-notify__close" aria-label="Đóng">&times;</button>
            <div class="fh-notify__progress" style="animation-duration:${duration}ms"></div>`;

        el.querySelector('.fh-notify__close').addEventListener('click', () => this._dismiss(el));

        this._container().appendChild(el);
        requestAnimationFrame(() => el.classList.add('fh-notify--visible'));

        el._timer = setTimeout(() => this._dismiss(el), duration);
        return el;
    },

    _dismiss(el) {
        if (!el || el._dismissed) return;
        el._dismissed = true;
        clearTimeout(el._timer);
        el.classList.remove('fh-notify--visible');
        el.classList.add('fh-notify--leave');
        setTimeout(() => el.remove(), 320);
    },

    success(msg, duration) { return this.show(msg, 'success', duration); },
    error(msg, duration) { return this.show(msg, 'error', duration); },
    info(msg, duration) { return this.show(msg, 'info', duration); },
    warning(msg, duration) { return this.show(msg, 'warning', duration); },

    /** Thay window.prompt — Promise<string|null> */
    prompt(message, defaultValue = '') {
        return new Promise((resolve) => {
            const overlay = document.createElement('div');
            overlay.className = 'fh-prompt-overlay';
            overlay.innerHTML = `
                <div class="fh-prompt-box" role="dialog" aria-modal="true">
                    <p class="fh-prompt-msg">${this._escape(message).replace(/\n/g, '<br>')}</p>
                    <input type="text" class="fh-prompt-input" autocomplete="off">
                    <div class="fh-prompt-actions">
                        <button type="button" class="fh-prompt-btn fh-prompt-btn--ghost" data-act="cancel">Huỷ</button>
                        <button type="button" class="fh-prompt-btn fh-prompt-btn--primary" data-act="ok">OK</button>
                    </div>
                </div>`;

            const input = overlay.querySelector('.fh-prompt-input');
            input.value = defaultValue == null ? '' : String(defaultValue);

            const finish = (val) => {
                overlay.remove();
                resolve(val);
            };

            overlay.querySelector('[data-act=cancel]').addEventListener('click', () => finish(null));
            overlay.querySelector('[data-act=ok]').addEventListener('click', () => finish(input.value));
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) finish(null);
            });
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') finish(input.value);
                if (e.key === 'Escape') finish(null);
            });

            document.body.appendChild(overlay);
            input.focus();
            input.select();
        });
    },
};

/** Alias tương thích code cũ */
function showToast(message, colorOrType = 'success', _icon) {
    Notify.show(message, colorOrType);
}

window.Notify = Notify;
window.showToast = showToast;
