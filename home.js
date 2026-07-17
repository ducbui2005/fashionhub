document.addEventListener('DOMContentLoaded', async () => {
    await UserData.bootstrap();
    initHomeSearch();
});

function goToDetail(id) {
    sessionStorage.setItem('selectedProductId', id);
    window.location.href = 'details.html';
}

function initHomeSearch() {
    const searchInput = document.querySelector('.search-box input');
    const suggestionsBox = document.getElementById('search-suggestions');
    if (!searchInput || !suggestionsBox) return;

    searchInput.addEventListener('input', function () {
        const query = this.value.toLowerCase().trim();
        if (query.length < 1) {
            suggestionsBox.style.display = 'none';
            return;
        }
        const matches = products.filter(p =>
            p.name.toLowerCase().includes(query) ||
            p.category.toLowerCase().includes(query)
        ).slice(0, 6);
        renderSuggestions(matches);
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-box')) {
            suggestionsBox.style.display = 'none';
        }
    });
}

function renderSuggestions(matches) {
    const suggestionsBox = document.getElementById('search-suggestions');
    if (!suggestionsBox) return;

    if (matches.length === 0) {
        suggestionsBox.innerHTML = '<p style="padding:15px;font-size:13px;color:#999;text-align:center;">Không tìm thấy sản phẩm...</p>';
    } else {
        suggestionsBox.innerHTML = matches.map(item => `
            <div class="suggestion-item" onclick="handleSuggestionClick(${item.id})">
                <img src="${item.img}" alt="${item.name}">
                <div class="info">
                    <h5>${item.name}</h5>
                    <p>${item.price.toLocaleString('vi-VN')}đ</p>
                </div>
            </div>
        `).join('');
    }
    suggestionsBox.style.display = 'block';
}

function handleSuggestionClick(id) {
    goToDetail(id);
    const suggestionsBox = document.getElementById('search-suggestions');
    const searchInput = document.querySelector('.search-box input');
    if (suggestionsBox) suggestionsBox.style.display = 'none';
    if (searchInput) searchInput.value = '';
}

const slider = document.getElementById('slider-wrapper');
const slides = document.querySelectorAll('.slider-container .slide');
let isDragging = false;
let startPos = 0;
let currentTranslate = 0;
let prevTranslate = 0;
let animationID = 0;
let currentIndex = 0;

function getSlideWidth() {
    return slider?.offsetWidth || window.innerWidth;
}

function initHeroSlider() {
    if (!slider || !slides.length) return;

    setPositionByIndex(false);

    const container = slider.closest('.slider-container');
    container?.addEventListener('mousedown', dragStart);
    container?.addEventListener('mouseup', dragEnd);
    container?.addEventListener('mouseleave', dragEnd);
    container?.addEventListener('mousemove', dragAction);
    container?.addEventListener('touchstart', dragStart, { passive: true });
    container?.addEventListener('touchend', dragEnd);
    container?.addEventListener('touchmove', dragAction, { passive: false });

    window.addEventListener('resize', () => setPositionByIndex(false));
}

function changeSlide(direction) {
    if (!slider || !slides.length) return;
    const total = slides.length;
    currentIndex = (currentIndex + direction + total) % total;
    setPositionByIndex();
}

function dragStart(event) {
    if (event.target.closest('.slide-content--static, .prev, .next, .btn-shop-now')) return;
    startPos = getPositionX(event);
    isDragging = true;
    slider.style.transition = 'none';
    animationID = requestAnimationFrame(animation);
}

function dragAction(event) {
    if (!isDragging) return;
    const currentPosition = getPositionX(event);
    currentTranslate = prevTranslate + currentPosition - startPos;
    if (event.cancelable && event.type === 'touchmove') event.preventDefault();
}

function dragEnd() {
    if (!slider || !isDragging) return;
    isDragging = false;
    cancelAnimationFrame(animationID);

    const movedBy = currentTranslate - prevTranslate;
    const total = slides.length;
    if (movedBy < -80) {
        currentIndex = (currentIndex + 1) % total;
    } else if (movedBy > 80) {
        currentIndex = (currentIndex - 1 + total) % total;
    }
    setPositionByIndex();
}

function getPositionX(event) {
    return event.type.includes('mouse') ? event.pageX : event.touches[0].clientX;
}

function animation() {
    setSliderTransform();
    if (isDragging) requestAnimationFrame(animation);
}

function setSliderTransform() {
    if (slider) slider.style.transform = `translateX(${currentTranslate}px)`;
}

function setPositionByIndex(animate = true) {
    if (!slider) return;
    const w = getSlideWidth();
    currentTranslate = currentIndex * -w;
    prevTranslate = currentTranslate;
    slider.style.transition = animate ? 'transform 0.5s ease-out' : 'none';
    setSliderTransform();
}

window.changeSlide = changeSlide;

document.addEventListener('DOMContentLoaded', initHeroSlider);

window.addEventListener('load', function () {
    const loader = document.getElementById('loading-screen');
    if (!loader) return;
    setTimeout(() => {
        loader.classList.add('fade-out');
        setTimeout(() => { loader.style.display = 'none'; }, 500);
    }, 800);
});
