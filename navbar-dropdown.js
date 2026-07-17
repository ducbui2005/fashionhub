/**
 * Mini cart / wishlist dropdown — giữ menu mở khi rê từ icon xuống panel
 */
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.nav-item-wrapper').forEach((wrapper) => {
        const dropdown = wrapper.querySelector('.nav-dropdown');
        if (!dropdown) return;

        let hideTimer = null;

        const show = () => {
            if (hideTimer) {
                clearTimeout(hideTimer);
                hideTimer = null;
            }
            dropdown.classList.add('show');
        };

        const hide = () => {
            hideTimer = setTimeout(() => {
                dropdown.classList.remove('show');
                hideTimer = null;
            }, 150);
        };

        wrapper.addEventListener('mouseenter', show);
        wrapper.addEventListener('mouseleave', hide);
    });
});
