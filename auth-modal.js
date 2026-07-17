const AuthModal = {

    isLoggedIn() {
        if (typeof UserData !== 'undefined' && UserData.getUserId()) return true;
        try {
            const user = JSON.parse(localStorage.getItem('fashionhub_user') || 'null');
            if (!user || typeof user !== 'object') return false;
            const raw = user.id ?? user.user_id;
            const num = Number(raw);
            return Number.isFinite(num) && num > 0;
        } catch {
            return false;
        }
    },

    requireLogin(message = 'Vui lòng đăng nhập để tiếp tục') {
        if (this.isLoggedIn()) return true;

        const overlay = document.getElementById('auth-modal-overlay');
        if (overlay) {
            this.open('login');
            this.toast(message, '#ee4d2d');
            return false;
        }

        if (typeof openModal === 'function' && document.getElementById('auth-modal')) {
            openModal('login');
            if (typeof Notify !== 'undefined') {
                Notify.error(message);
            } else if (typeof showToast === 'function') {
                showToast(message, '#ee4d2d', 'fa-circle-info');
            }
            return false;
        }

        sessionStorage.setItem('openLogin', '1');
        window.location.href = 'index.html';
        return false;
    },

    open(tab = 'login') {
        const overlay = document.getElementById('auth-modal-overlay');
        if (!overlay) return;
        overlay.classList.add('open');
        document.body.style.overflow = 'hidden';
        this.switchTab(tab);
        this.clearMsg();
    },

    close() {
        const overlay = document.getElementById('auth-modal-overlay');
        if (!overlay) return;
        overlay.classList.remove('open');
        document.body.style.overflow = '';
    },

    closeOnBg(e) {
        if (e.target === document.getElementById('auth-modal-overlay')) this.close();
    },

    switchTab(tab) {
        const isLogin = tab === 'login';

        document.getElementById('auth-tab-login')?.classList.toggle('active', isLogin);
        document.getElementById('auth-tab-register')?.classList.toggle('active', !isLogin);
        document.getElementById('auth-tab-slider')?.classList.toggle('right', !isLogin);

        document.getElementById('auth-form-login')?.classList.toggle('active', isLogin);
        document.getElementById('auth-form-register')?.classList.toggle('active', !isLogin);

        this.clearMsg();
    },

    togglePass(inputId, icon) {
        const input = document.getElementById(inputId);
        const isText = input.type === 'text';
        input.type = isText ? 'password' : 'text';
        icon.className = isText
            ? 'fa-regular fa-eye eye-toggle'
            : 'fa-regular fa-eye-slash eye-toggle';
    },

    showMsg(text, type) {
        const el = document.getElementById('auth-msg');
        const span = document.getElementById('auth-msg-text');
        if (!el || !span) return;
        el.className = 'auth-msg ' + type;
        span.textContent = text;
    },

    clearMsg() {
        const el = document.getElementById('auth-msg');
        if (el) el.className = 'auth-msg';
    },

    setLoading(btnId, loading) {
        const btn = document.getElementById(btnId);
        if (!btn) return;
        btn.disabled = loading;
        btn.textContent = loading ? 'Đang xử lý...' : (btnId === 'btn-login-submit' ? 'ĐĂNG NHẬP' : 'TẠO TÀI KHOẢN');
    },

    loginAsAdmin() {
        const Admin = window.FashionHubAdminAuth;
        if (!Admin) return false;
        Admin.signIn();
        this.close();
        this.toast('Chào mừng Admin! Đang chuyển hướng...', '#2ed573');
        Admin.redirectToPanel(800);
        return true;
    },

    async login(e) {
        e.preventDefault();
        const email = document.getElementById('auth-login-email').value.trim();
        const pass = document.getElementById('auth-login-pass').value;

        if (!email || !pass) { this.showMsg('Vui lòng điền đầy đủ thông tin', 'error'); return; }

        const Admin = window.FashionHubAdminAuth;
        if (Admin?.isValid(email, pass)) {
            this.loginAsAdmin();
            return;
        }

        this.setLoading('btn-login-submit', true);
        this.clearMsg();

        try {
            const res = await fetch('./api/auth.php?action=login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password: pass })
            });
            const data = await res.json();

            if (data.success) {
                let user = data.data;
                if (user.id) {
                    try {
                        const uRes = await fetch(`./api/users.php?id=${user.id}`);
                        const uJson = await uRes.json();
                        if (uJson.success && uJson.data) {
                            user = { ...user, ...uJson.data };
                        }
                    } catch (_) { /* ignore */ }
                }
                localStorage.setItem('fashionhub_user', JSON.stringify(user));
                this.close();
                // ── Detect admin: redirect sang trang quản lý ──
                if (user.role === 'admin' || user.email === 'admin@fashionhub.com') {
                    sessionStorage.setItem('admin_session', JSON.stringify(user));
                    this.toast('Chào mừng Admin! Đang chuyển hướng...', '#2ed573');
                    setTimeout(() => window.location.href = 'admin.html', 800);
                    return;
                }
                this.updateNavbar(user);
                await UserData.bootstrap();
                this.toast('Xin chào, ' + user.name + '! 👋', '#2ed573');
            } else {
                if (Admin?.isValid(email, pass)) {
                    this.loginAsAdmin();
                    return;
                }
                this.showMsg(data.message || 'Email hoặc mật khẩu không đúng', 'error');
            }
        } catch {
            if (Admin?.isValid(email, pass)) {
                this.loginAsAdmin();
                return;
            }
            this.showMsg('Không thể kết nối server. Thử lại sau!', 'error');
        } finally {
            this.setLoading('btn-login-submit', false);
        }
    },

    async register(e) {
        e.preventDefault();
        const body = {
            name: document.getElementById('auth-reg-name').value.trim(),
            email: document.getElementById('auth-reg-email').value.trim(),
            phone: document.getElementById('auth-reg-phone').value.trim(),
            password: document.getElementById('auth-reg-pass').value
        };

        if (!body.name || !body.email || !body.password) {
            this.showMsg('Vui lòng điền đầy đủ thông tin bắt buộc', 'error'); return;
        }
        if (body.password.length < 6) {
            this.showMsg('Mật khẩu phải có ít nhất 6 ký tự', 'error'); return;
        }

        this.setLoading('btn-register-submit', true);
        this.clearMsg();

        try {
            const res = await fetch('./api/auth.php?action=register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            const data = await res.json();

            if (data.success) {
                this.showMsg('Đăng ký thành công! Hãy đăng nhập.', 'success');
                setTimeout(() => this.switchTab('login'), 1500);
            } else {
                this.showMsg(data.message || 'Đăng ký thất bại', 'error');
            }
        } catch {
            this.showMsg('Không thể kết nối server. Thử lại sau!', 'error');
        } finally {
            this.setLoading('btn-register-submit', false);
        }
    },

    updateNavbar(user) {
        const area = document.getElementById('auth-nav-area');
        if (!area) return;
        const initial = user.name.charAt(0).toUpperCase();
        area.innerHTML = `
            <div class="user-badge" id="user-badge-btn">
                <div class="user-avatar">${initial}</div>
                <span>${user.name.split(' ').pop()}</span>
                <i class="fa-solid fa-chevron-down" style="font-size:10px;color:#aaa;"></i>
            </div>
            <div class="user-menu-dropdown" id="user-menu-dropdown">
                <div class="user-menu-header">
                    <div class="user-avatar">${initial}</div>
                    <div class="user-menu-info">
                        <strong>${user.name}</strong>
                        <span>${user.email || ''}</span>
                    </div>
                </div>
                <ul class="user-menu-list">
                    <li onclick="AuthModal.switchAccount()">
                        <i class="fa-solid fa-right-left"></i> Đổi tài khoản
                    </li>
                    <li class="danger" onclick="AuthModal.logout()">
                        <i class="fa-solid fa-right-from-bracket"></i> Đăng xuất
                    </li>
                </ul>
            </div>`;
        this.bindUserMenu();
    },

    bindUserMenu() {
        const badge = document.getElementById('user-badge-btn');
        if (!badge) return;
        badge.onclick = (e) => {
            e.stopPropagation();
            this.toggleUserMenu();
        };
    },

    toggleUserMenu() {
        const menu = document.getElementById('user-menu-dropdown');
        const badge = document.getElementById('user-badge-btn');
        if (!menu) return;
        const isOpen = menu.classList.toggle('open');
        badge?.classList.toggle('active', isOpen);
    },

    closeUserMenu() {
        document.getElementById('user-menu-dropdown')?.classList.remove('open');
        document.getElementById('user-badge-btn')?.classList.remove('active');
    },

    resetToLoginBtn() {
        const area = document.getElementById('auth-nav-area');
        if (!area) return;
        area.innerHTML = `<i class="fa-regular fa-user" id="login-btn"></i>`;
        this.bindLoginBtn();
    },

    switchAccount() {
        this.closeUserMenu();
        localStorage.removeItem('fashionhub_user');
        this.resetToLoginBtn();
        UserData.refreshUI();
        this.open('login');
    },

    bindLoginBtn() {
        const loginBtn = document.getElementById('login-btn');
        if (loginBtn) {
            loginBtn.onclick = () => this.open('login');
        }
    },

    logout() {
        this.closeUserMenu();
        localStorage.removeItem('fashionhub_user');
        this.resetToLoginBtn();
        UserData.refreshUI();
        this.toast('Đã đăng xuất thành công', '#888');
    },

    toast(msg, color = '#2ed573') {
        if (typeof Notify !== 'undefined') {
            Notify.show(msg, color);
        }
    },

    init() {
        const user = JSON.parse(localStorage.getItem('fashionhub_user') || 'null');
        if (user) this.updateNavbar(user);
        else this.bindLoginBtn();

        if (sessionStorage.getItem('openLogin')) {
            sessionStorage.removeItem('openLogin');
            if (!this.isLoggedIn()) {
                this.open('login');
                this.toast('Vui lòng đăng nhập để tiếp tục', '#ee4d2d');
            }
        }

        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                this.close();
                this.closeUserMenu();
            }
        });

        document.addEventListener('click', e => {
            if (!e.target.closest('#auth-nav-area')) {
                this.closeUserMenu();
            }
        });
    }
};

document.addEventListener('DOMContentLoaded', () => AuthModal.init());