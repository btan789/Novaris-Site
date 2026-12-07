const root = document.documentElement;

function openingImages(requiredImages) {
  // Allow for the browser scrolling to a section after the page has loaded.
  const anchor = document.querySelector(":target");
  const anchorTop = anchor && anchor !== document.body
    ? anchor.getBoundingClientRect().top - parseFloat(getComputedStyle(anchor).scrollMarginTop)
    : 0;
  const openingBottom = innerHeight * 1.5;
  const images = Array.from(document.images).filter(image => {
    if (!image.hasAttribute("src")) return false;
    const { top, right, bottom, left, width, height } = image.getBoundingClientRect();
    if (!width || !height || right <= 0 || left >= innerWidth) return false;
    return (bottom > 0 && top < openingBottom) ||
      (bottom > anchorTop && top < anchorTop + openingBottom);
  });
  return [...new Set([...requiredImages, ...images])];
}

async function decodeImage(image) {
  image.loading = "eager";
  try {
    await image.decode();
  } catch {
    // Promoting a responsive image from lazy to eager can change its source.
    await image.decode();
  }
}

export async function showPageLoader({ requiredImages = [] } = {}) {
  const loader = document.querySelector(".page-loader");
  const logo = loader.querySelector(".page-loader-logo");
  const ring = loader.querySelector(".page-loader-fill");
  const percentage = loader.querySelector(".page-loader-percent");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sections = Array.from(document.body.children).filter(element =>
    element.matches(".skip, header, main, footer") && !element.inert);
  loader.hidden = false;
  for (const section of sections) section.inert = true;

  const slowTimer = setTimeout(() => root.classList.add("is-site-load-slow"), 15000);
  const assets = [document.fonts.ready, ...openingImages(requiredImages).map(decodeImage)];
  let ready = 0;
  try {
    await Promise.all(assets.map(async asset => {
      await asset;
      const progress = ++ready / assets.length * 100;
      ring.style.strokeDashoffset = 100 - progress;
      const percent = Math.floor(progress);
      percentage.setAttribute("aria-valuenow", percent);
      percentage.textContent = `${percent}%`;
    }));
  } catch {
    root.classList.add("is-site-load-failed");
    return;
  } finally {
    clearTimeout(slowTimer);
    root.classList.remove("is-site-load-slow");
  }

  try {
    if (!reducedMotion) {
      await logo.animate([
        { transform: "scale(1)", filter: "drop-shadow(0 0 0 rgb(255 255 255 / 0))" },
        { transform: "scale(1.12)", filter: "drop-shadow(0 0 20px rgb(255 255 255 / .75))" }
      ], { duration: 200, easing: "cubic-bezier(.35, 0, .22, 1)", fill: "forwards" }).finished;
    }
    root.classList.add("is-site-revealing");
    await loader.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: reducedMotion ? 150 : 300,
      easing: "cubic-bezier(.42, 0, .2, 1)",
      fill: "forwards"
    }).finished;
  } finally {
    loader.hidden = true;
    for (const section of sections) section.inert = false;
    root.classList.remove("is-site-loading", "is-site-revealing");
    document.dispatchEvent(new Event("site:ready"));
  }
}
