const navbar = document.querySelector('.navbar');

function updateNavbar() {
    navbar.classList.toggle('scrolled', window.scrollY > 80);
}

window.addEventListener('scroll', updateNavbar, { passive: true });
updateNavbar();
