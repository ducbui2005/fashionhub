/**
 * Đăng nhập admin demo — dùng chung mọi trang
 * Email: admin@fashionhub.com | Mật khẩu: admin123
 */
const FashionHubAdminAuth = {
    email: 'admin@fashionhub.com',
    password: 'admin123',

    normalizeEmail(value) {
        return String(value || '').trim().toLowerCase();
    },

    isValid(email, password) {
        return this.normalizeEmail(email) === this.email
            && String(password) === this.password;
    },

    signIn() {
        const user = {
            id: 0,
            name: 'Admin',
            email: this.email,
            role: 'admin',
            phone: '',
        };
        localStorage.setItem('fashionhub_user', JSON.stringify(user));
        sessionStorage.setItem('admin_session', JSON.stringify(user));
        return user;
    },

    redirectToPanel(delayMs = 800) {
        setTimeout(() => {
            window.location.href = 'admin.html';
        }, delayMs);
    },
};

window.FashionHubAdminAuth = FashionHubAdminAuth;
