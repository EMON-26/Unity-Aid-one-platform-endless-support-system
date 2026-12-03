/* ui-effects.js
   - Navbar lift on scroll
   - Card tilt on mouse move
   - Simple hero particle SVG overlay
*/

(function () {
  // NAV LIFT
  const nav = document.querySelector('.navbar-modern');
  if (nav) {
    const threshold = 20;
    window.addEventListener(
      'scroll',
      () => {
        if (window.scrollY > threshold) nav.classList.add('scrolled');
        else nav.classList.remove('scrolled');
      },
      { passive: true }
    );
  }

  // CARD TILT
  const cards = document.querySelectorAll('.feature-card, .card-modern, .service-card');
  const intensity = 10;
  function onMove(e, el) {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = (e.clientX - cx) / (r.width / 2);
    const dy = (e.clientY - cy) / (r.height / 2);
    el.style.transform = `perspective(900px) translateZ(18px) rotateX(${(-dy * intensity).toFixed(
      2
    )}deg) rotateY(${(dx * intensity).toFixed(2)}deg) translateY(-8px)`;
    el.style.boxShadow = `0 ${20 + Math.abs(dy * 20)}px ${
      40 + Math.abs(dx * 40)
    }px rgba(0,0,0,0.55)`;
  }
  cards.forEach((card) => {
    card.addEventListener('mousemove', (e) => onMove(e, card));
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
      card.style.boxShadow = '';
    });
    card.addEventListener('mouseenter', () => {
      card.style.transition = 'transform 0.12s ease, box-shadow 0.12s ease';
    });
  });

  // HERO PARTICLES (SVG)
  (function () {
    const hero = document.querySelector('.hero-section');
    if (!hero) return;
    if (hero.querySelector('.hero-particles')) return;

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'hero-particles');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    svg.setAttribute('viewBox', '0 0 1200 600');
    svg.style.opacity = '0.6';
    svg.innerHTML = `
      <defs>
        <filter id="fblur"><feGaussianBlur stdDeviation="30"/></filter>
        <radialGradient id="g1"><stop offset="0%" stop-color="#7c3aed"/><stop offset="100%" stop-color="#06b6d4"/></radialGradient>
      </defs>
      <circle cx="150" cy="120" r="100" fill="url(#g1)" filter="url(#fblur)" style="animation: move1 18s linear infinite; transform-origin: center;"></circle>
      <circle cx="900" cy="60" r="70" fill="#06b6d4" filter="url(#fblur)" style="animation: move2 22s linear infinite;"></circle>
      <circle cx="1050" cy="320" r="120" fill="#7c3aed" filter="url(#fblur)" style="animation: move3 26s linear infinite;"></circle>
      <style>
        @keyframes move1 { 0%{transform:translate(0,0)}50%{transform:translate(60px,-40px)}100%{transform:translate(0,0)} }
        @keyframes move2 { 0%{transform:translate(0,0)}50%{transform:translate(-80px,70px)}100%{transform:translate(0,0)} }
        @keyframes move3 { 0%{transform:translate(0,0)}50%{transform:translate(-100px,-20px)}100%{transform:translate(0,0)} }
      </style>
    `;
    hero.appendChild(svg);
  })();
})();
