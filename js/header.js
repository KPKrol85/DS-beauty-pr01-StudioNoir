const SECTION_SELECTOR = 'main section[id]';
const ACTIVE_CLASS = 'is-active';

const updateActiveLink = (linksById, nextId) => {
  linksById.forEach((link, sectionId) => {
    const isActive = sectionId === nextId;
    link.classList.toggle(ACTIVE_CLASS, isActive);

    if (isActive) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  });
};

const initSectionSpy = (header, initialScrollY) => {
  const navLinks = Array.from(document.querySelectorAll('.nav__link[href^="#"]'));
  if (!navLinks.length) return;

  const linksById = new Map();
  navLinks.forEach((link) => {
    const sectionId = link.getAttribute('href')?.slice(1);
    if (sectionId) {
      linksById.set(sectionId, link);
    }
  });

  const pageSections = Array.from(document.querySelectorAll(SECTION_SELECTOR));

  if (!pageSections.length) return;

  let activeSectionId = null;
  const updateFromPosition = (scrollY, headerHeight) => {
    const probeLine = scrollY + headerHeight + 24;
    // A short final section may never reach the reading line before scrolling ends.
    const atPageEnd = scrollY > 0 &&
      Math.ceil(scrollY + window.innerHeight) >= document.documentElement.scrollHeight;

    const current = atPageEnd ? pageSections[pageSections.length - 1] : pageSections.find((section, index) => {
      const next = pageSections[index + 1];
      if (!next) return probeLine >= section.offsetTop;
      return probeLine >= section.offsetTop && probeLine < next.offsetTop;
    });

    const nextId = current && linksById.has(current.id) ? current.id : null;
    if (nextId !== activeSectionId) {
      activeSectionId = nextId;
      updateActiveLink(linksById, activeSectionId);
    }
  };

  const updateFromViewport = () => updateFromPosition(window.scrollY, header.offsetHeight);
  const initialHeaderHeight = header.offsetHeight;

  // Observer thresholds need not fire when the reading line crosses a section boundary.
  // Both paths use the same boundaries, including sections without a navigation link.
  window.addEventListener('scroll', updateFromViewport, { passive: true });
  window.addEventListener('resize', updateFromViewport);
  updateFromPosition(initialScrollY, initialHeaderHeight);

  if (!('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(
    updateFromViewport,
    {
      root: null,
      rootMargin: `-${initialHeaderHeight + 20}px 0px -52% 0px`,
      threshold: [0.2, 0.4, 0.6, 0.8]
    }
  );

  pageSections.forEach((section) => observer.observe(section));
};

const initHeaderMiniCta = () => {
  const miniCta = document.querySelector('[data-header-mini-cta]');
  const hero = document.querySelector('.hero');

  if (!miniCta || !hero) return;

  // The link is inert from the moment it starts to hide; CSS visibility
  // follows only after the fade-out.
  const setVisible = (visible) => {
    miniCta.classList.toggle('is-visible', visible);
    miniCta.inert = !visible;
  };

  if (!('IntersectionObserver' in window)) {
    const onScroll = () => {
      setVisible(window.scrollY > hero.offsetHeight * 0.6);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return;
  }

  const observer = new IntersectionObserver(
    ([entry]) => {
      setVisible(!entry.isIntersecting);
    },
    { threshold: 0.15 }
  );

  observer.observe(hero);
};

export const initHeader = () => {
  const header = document.querySelector('[data-header]');
  if (!header) return;

  const setScrolled = (scrollY) => {
    header.classList.toggle('header--scrolled', scrollY > 20);
  };

  const initViewport = () => {
    const scrollY = window.scrollY;
    window.addEventListener('scroll', () => setScrolled(window.scrollY), { passive: true });

    initSectionSpy(header, scrollY);
    setScrolled(scrollY);
    initHeaderMiniCta();
  };

  if (!('ResizeObserver' in window)) {
    initViewport();
    return;
  }

  // Measure after the browser lays out the initialized page, before it paints.
  const observer = new ResizeObserver(() => {
    observer.disconnect();
    initViewport();
  });
  observer.observe(header);
};
