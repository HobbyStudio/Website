(() => {
    'use strict';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    /* Navigation: solid bar after scrolling, mobile menu, current section */
    const nav = $('[data-nav]');
    const toggle = $('[data-nav-toggle]');
    const menu = $('#nav-menu');

    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const setMenu = (open) => {
        toggle.setAttribute('aria-expanded', String(open));
        menu.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', (event) => {
        if (event.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && menu.classList.contains('is-open')) {
            setMenu(false);
            toggle.focus();
        }
    });

    const navLinks = $$('.nav-menu a[href^="#"]');
    const sections = navLinks.map((link) => $(link.getAttribute('href'))).filter(Boolean);
    if ('IntersectionObserver' in window) {
        const spy = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                navLinks.forEach((link) => link.classList.toggle('is-current', link.getAttribute('href') === `#${entry.target.id}`));
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        sections.forEach((section) => spy.observe(section));
    }

    /* Scroll reveal and number counters */
    const counters = $$('[data-count]');
    const countUp = (el) => {
        const target = Number(el.dataset.count);
        if (reduceMotion.matches) {
            el.textContent = String(target);
            return;
        }
        const start = performance.now();
        const duration = 1100;
        const step = (now) => {
            const t = Math.min(1, (now - start) / duration);
            el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
            if (t < 1) requestAnimationFrame(step);
        };
        el.textContent = '0';
        requestAnimationFrame(step);
    };

    const reveals = $$('.reveal');
    $$('.stats, .pillars, .feature-grid, .chapters').forEach((group) => {
        $$('.reveal', group).forEach((el, i) => el.style.setProperty('--i', String(i)));
    });

    if ('IntersectionObserver' in window) {
        const revealer = new IntersectionObserver((entries, observer) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-visible');
                $$('[data-count]', entry.target).forEach(countUp);
                observer.unobserve(entry.target);
            });
        }, { threshold: .15, rootMargin: '0px 0px -6% 0px' });
        reveals.forEach((el) => revealer.observe(el));
    } else {
        reveals.forEach((el) => el.classList.add('is-visible'));
        counters.forEach((el) => { el.textContent = el.dataset.count; });
    }

    /* Accessible tabs with arrow-key navigation */
    const setupTabs = (tablist, onChange) => {
        const tabs = $$('[role="tab"]', tablist);
        const select = (tab, focus) => {
            tabs.forEach((t) => {
                const active = t === tab;
                t.setAttribute('aria-selected', String(active));
                t.tabIndex = active ? 0 : -1;
                const panel = document.getElementById(t.getAttribute('aria-controls'));
                panel.classList.toggle('is-active', active);
            });
            if (focus) tab.focus();
            if (tablist.scrollWidth > tablist.clientWidth) {
                tab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
            }
            if (onChange) onChange(tab);
        };
        tabs.forEach((tab) => tab.addEventListener('click', () => select(tab, false)));
        tablist.addEventListener('keydown', (event) => {
            const index = tabs.indexOf(document.activeElement);
            if (index < 0) return;
            const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
            let next = null;
            if (event.key in keys) next = tabs[(index + keys[event.key] + tabs.length) % tabs.length];
            if (event.key === 'Home') next = tabs[0];
            if (event.key === 'End') next = tabs[tabs.length - 1];
            if (next) {
                event.preventDefault();
                select(next, true);
            }
        });
    };

    const crewTabs = $('.crew-tabs');
    if (crewTabs) setupTabs(crewTabs);

    const atlasTabs = $('.atlas-tabs');
    if (atlasTabs) {
        const backgrounds = $$('[data-atlas-bg]');
        setupTabs(atlasTabs, (tab) => {
            backgrounds.forEach((img) => img.classList.toggle('is-active', img.dataset.atlasBg === tab.dataset.key));
        });
    }

    /* Background gameplay video in the hero: fades in over the key art, plays only while visible */
    const video = $('[data-hero-video]');
    const videoToggle = $('[data-hero-toggle]');
    const videoLabel = $('[data-hero-toggle-label]');
    if (video && videoToggle) {
        let userPaused = reduceMotion.matches;
        let visible = true;
        videoToggle.hidden = false;
        const sync = () => {
            const playing = !video.paused;
            videoToggle.setAttribute('aria-pressed', String(playing));
            videoLabel.textContent = playing ? 'Pause video' : 'Play video';
        };
        const play = () => {
            if (video.preload !== 'auto') video.preload = 'auto';
            const attempt = video.play();
            if (attempt) attempt.catch(sync);
        };
        video.addEventListener('playing', () => video.classList.add('is-playing'));
        video.addEventListener('play', sync);
        video.addEventListener('pause', sync);
        videoToggle.addEventListener('click', () => {
            if (video.paused) {
                userPaused = false;
                play();
            } else {
                userPaused = true;
                video.pause();
            }
        });
        if ('IntersectionObserver' in window) {
            new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    visible = entry.isIntersecting;
                    if (visible && !userPaused) play();
                    else if (!visible) video.pause();
                });
            }, { threshold: .1 }).observe(video.closest('.hero'));
        } else if (!userPaused) {
            play();
        }
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) video.pause();
            else if (visible && !userPaused) play();
        });
        sync();
    }

    /* Screenshot lightbox */
    const lightbox = $('[data-lightbox]');
    const shots = $$('[data-gallery] button');
    if (lightbox && shots.length && typeof lightbox.showModal === 'function') {
        const img = $('[data-lightbox-img]', lightbox);
        const caption = $('[data-lightbox-caption]', lightbox);
        let current = 0;
        let opener = null;
        const show = (index) => {
            current = (index + shots.length) % shots.length;
            const shot = shots[current];
            img.src = shot.dataset.full;
            img.alt = $('img', shot).alt;
            caption.textContent = `${shot.dataset.caption}  (${current + 1} / ${shots.length})`;
        };
        shots.forEach((shot, i) => shot.addEventListener('click', () => {
            opener = shot;
            show(i);
            lightbox.showModal();
        }));
        $('[data-lightbox-close]', lightbox).addEventListener('click', () => lightbox.close());
        $('[data-lightbox-prev]', lightbox).addEventListener('click', () => show(current - 1));
        $('[data-lightbox-next]', lightbox).addEventListener('click', () => show(current + 1));
        lightbox.addEventListener('click', (event) => {
            if (event.target === lightbox) lightbox.close();
        });
        lightbox.addEventListener('keydown', (event) => {
            if (event.key === 'ArrowRight') show(current + 1);
            if (event.key === 'ArrowLeft') show(current - 1);
        });
        let touchX = null;
        lightbox.addEventListener('touchstart', (event) => { touchX = event.touches[0].clientX; }, { passive: true });
        lightbox.addEventListener('touchend', (event) => {
            if (touchX === null) return;
            const dx = event.changedTouches[0].clientX - touchX;
            if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
            touchX = null;
        });
        lightbox.addEventListener('close', () => {
            if (opener) opener.focus();
        });
    }

    /* Decorative bubbles and hero parallax */
    const bubbles = $('[data-bubbles]');
    if (bubbles && !reduceMotion.matches) {
        const count = window.innerWidth < 640 ? 10 : 18;
        for (let i = 0; i < count; i += 1) {
            const b = document.createElement('span');
            b.className = 'bubble';
            const size = 6 + Math.random() * 18;
            b.style.setProperty('--x', `${Math.random() * 100}%`);
            b.style.setProperty('--s', `${size}px`);
            b.style.setProperty('--d', `${9 + Math.random() * 10}s`);
            b.style.setProperty('--delay', `${-Math.random() * 16}s`);
            b.style.setProperty('--w', `${(Math.random() - .5) * 60}px`);
            bubbles.appendChild(b);
        }
    }

    const parallax = $('[data-parallax]');
    if (parallax && !reduceMotion.matches) {
        let ticking = false;
        window.addEventListener('scroll', () => {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(() => {
                const y = Math.min(window.scrollY, window.innerHeight);
                parallax.style.transform = `translate3d(0, ${y * .25}px, 0)`;
                ticking = false;
            });
        }, { passive: true });
    }
})();
