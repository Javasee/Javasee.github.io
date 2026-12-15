(() => {
    const body = document.querySelector('.reading-body');
    if (!body) return;
    const {copy, copied} = document.currentScript.dataset;

    const wide = matchMedia('(min-width: 1280px) and (min-height: 360px)');
    const slot = body.querySelector('.toc-slot');
    const toc = slot?.querySelector('details');
    const summary = toc?.querySelector('summary');
    const topLink = document.getElementById('top-link');
    const footer = document.querySelector('.post-footer');
    const compact = matchMedia('(max-width: 900px)');
    function heading(hash) {
        if (!hash) return null;
        try {
            const el = document.getElementById(decodeURIComponent(hash.slice(1)));
            return el && body.contains(el) && /^H[1-6]$/.test(el.tagName) ? el : null;
        } catch { return null; }
    }
    const entries = Array.from(toc?.querySelectorAll('a[href^="#"]') || [], link => ({link, el: heading(link.hash)})).filter(item => item.el);
    let active, frame, inlineOpen = toc?.open;
    let landed = null;
    function refresh() {
        frame = 0;
        if (topLink && footer) {
            const nearFooter = compact.matches && footer.getBoundingClientRect().top <= innerHeight - 8;
            topLink.classList.toggle('over-footer', nearFooter);
        }
        if (!wide.matches || !entries.length) return;
        const threshold = Math.min(innerHeight * .24, 140);
        let next = entries[0];
        for (const item of entries) {
            if (item.el.getBoundingClientRect().top > threshold) break;
            next = item;
        }
        // 末节下方可能没有足够空间滚到顶部；保留明确点击的章节，直至继续滚动。
        if (landed && Math.abs(scrollY - landed.y) > 2) landed = null;
        if (landed) next = landed.item;
        else if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 1) {
            next = entries[entries.length - 1];
        }
        if (next === active) return;
        active?.link.removeAttribute('aria-current');
        active = next;
        active.link.setAttribute('aria-current', 'location');
        const pane = toc.querySelector('.inner');
        const box = pane.getBoundingClientRect(), row = active.link.getBoundingClientRect();
        if (row.top < box.top) pane.scrollTop += row.top - box.top;
        else if (row.bottom > box.bottom) pane.scrollTop += row.bottom - box.bottom;
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(refresh); }
    function layout() {
        if (!toc) return;
        if (wide.matches) inlineOpen = toc.open;
        slot.classList.toggle('is-rail', wide.matches);
        toc.open = wide.matches || inlineOpen;
        summary.inert = wide.matches;
        if (wide.matches) {
            summary.removeAttribute('accesskey');
            summary.removeAttribute('title');
            slot.setAttribute('role', 'navigation');
            slot.setAttribute('aria-label', summary.textContent.trim());
        } else {
            summary.accessKey = 'c';
            summary.title = '目录 (Alt + C)';
            slot.removeAttribute('role');
            slot.removeAttribute('aria-label');
            active?.link.removeAttribute('aria-current');
            active = null;
        }
        schedule();
    }
    wide.addEventListener('change', layout);
    layout();
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    window.addEventListener('pageshow', schedule);
    document.fonts.ready.then(schedule);

    // PaperMod 用 pushState 更新地址，不会触发 hashchange。等滚动停止再提示。
    let pending, timer;
    function reveal() {
        if (!pending) return;
        const target = pending;
        pending = null;
        if (target.getBoundingClientRect().bottom < 0 || target.getBoundingClientRect().top > innerHeight) return;
        const item = entries.find(entry => entry.el === target);
        if (wide.matches && item) {
            landed = {item, y: scrollY};
            schedule();
        }
        target.classList.add('section-flash');
        setTimeout(() => target.classList.remove('section-flash'), 1400);
    }
    function settle() {
        if (!pending) return;
        clearTimeout(timer);
        timer = setTimeout(reveal, 140);
    }
    function mark(hash) {
        landed = null;
        pending = heading(hash);
        settle();
    }
    body.addEventListener('click', event => {
        const a = event.target.closest('a[href^="#"]');
        if (a) mark(a.hash);
    });
    window.addEventListener('scroll', settle, {passive: true});
    window.addEventListener('hashchange', () => mark(location.hash));
    if (location.hash) window.addEventListener('load', () => mark(location.hash), {once:true});

    // 复制按钮放在代码滚动区外；只有浏览器确认成功后才显示 Copied。
    if (!copy) return;
    for (const code of body.querySelectorAll('.md-content pre > code')) {
        if (code.closest('td.lntd:first-child')) continue;
        const host = code.closest('div.highlight') || code.parentElement;
        if (host.classList.contains('copy-host')) continue;
        host.classList.add('copy-host');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'copy-code';
        button.textContent = copy;
        button.setAttribute('aria-live','polite');
        button.setAttribute('aria-label','复制代码');
        let reset;
        button.addEventListener('click', async () => {
            if (button.hasAttribute('aria-busy')) return;
            clearTimeout(reset);
            button.setAttribute('aria-busy', 'true');
            try {
                if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(code.textContent);
                } else {
                    const range = document.createRange();
                    range.selectNodeContents(code);
                    const selection = getSelection();
                    selection.removeAllRanges();
                    selection.addRange(range);
                    if (!document.execCommand('copy')) throw new Error('copy');
                    selection.removeAllRanges();
                }
                button.textContent = '✓ ' + copied;
                button.setAttribute('aria-label','已复制');
            } catch {
                button.textContent = 'Copy failed';
                button.setAttribute('aria-label','复制失败，请手动复制');
            } finally {
                button.removeAttribute('aria-busy');
                button.classList.add('copy-feedback');
                reset = setTimeout(() => {
                    button.textContent = copy;
                    button.setAttribute('aria-label','复制代码');
                    button.classList.remove('copy-feedback');
                }, 2000);
            }
        });
        host.append(button);
    }
})();
