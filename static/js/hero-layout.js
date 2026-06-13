(() => {
  function toPx(value) {
    return Number.parseFloat(String(value || "").replace("px", "")) || 0;
  }

  function updateHeroLayout() {
    const hero = document.querySelector(".hero");
    const heroLeft = document.querySelector(".hero-left");
    const heroTop = document.querySelector(".hero-top");
    if (!hero || !heroLeft || !heroTop) return;

    const rootStyles = getComputedStyle(document.documentElement);
    const topbarH = toPx(rootStyles.getPropertyValue("--topbarH"));

    const viewportH = window.innerHeight;
    const padX = Math.round(viewportH * 0.1);
    const gapY = Math.round(viewportH * 0.14);

    const titleHeight = heroTop.offsetHeight;
    const available = viewportH - topbarH - (padX * 2) - gapY - titleHeight;
    const descMax = Math.max(140, available);

    hero.style.setProperty("--hero-pad", `${padX}px`);
    hero.style.setProperty("--hero-gap", `${gapY}px`);
    hero.style.setProperty("--hero-desc-max", `${descMax}px`);
  }

  window.addEventListener("resize", () => {
    window.requestAnimationFrame(updateHeroLayout);
  });

  document.addEventListener("DOMContentLoaded", () => {
    updateHeroLayout();
  });
})();
