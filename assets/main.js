/* T주차시너지파트 포트폴리오: 점검 칸, 직접 맞춰 보기, 실제 앱을 여는 창, 현재 섹션 표시. */
(() => {
  "use strict";

  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* 88칸, 57칸 같은 점검 칸을 그린다. 고친 칸은 채우고, 남은 칸은 비워 둔다. */
  function initCells() {
    document.querySelectorAll("[data-cells]").forEach((grid) => {
      const total = Number(grid.dataset.cells) || 0;
      const done = Math.min(total, Number(grid.dataset.done) || 0);
      const frag = document.createDocumentFragment();
      for (let k = 0; k < total; k += 1) {
        const cell = document.createElement("i");
        cell.style.setProperty("--i", String(k));
        if (k >= done) cell.className = "is-open";
        frag.appendChild(cell);
      }
      grid.replaceChildren(frag);
    });
  }


  /* 직접 맞춰 보기: 버튼을 누르면 한 줄씩 짚어 가며 판정을 보여 준다. 판정 글은 처음부터 문서에 있다. */
  const TRY_STEP_MS = 650;

  function initTry() {
    const box = document.querySelector(".try");
    const btn = box && box.querySelector("[data-try-run]");
    if (!box || !btn) return;
    const rows = Array.from(box.querySelectorAll("tbody tr"));
    let timer = null;

    const reset = () => {
      clearTimeout(timer);
      rows.forEach((row) => row.classList.remove("is-now", "is-done"));
      box.classList.add("is-ready");
    };
    const reveal = (row) => {
      row.querySelectorAll(".verdict > *").forEach((el) => { el.style.opacity = "1"; });
    };
    const finish = () => {
      rows.forEach((row) => row.classList.remove("is-now"));
      box.classList.remove("is-ready");
      rows.forEach((row) => row.querySelectorAll(".verdict > *").forEach((el) => { el.style.opacity = ""; }));
      btn.textContent = "다시 맞춰 보기";
      btn.disabled = false;
    };
    const run = () => {
      reset();
      rows.forEach((row) => row.querySelectorAll(".verdict > *").forEach((el) => { el.style.opacity = ""; }));
      btn.disabled = true;
      if (reduceMotion.matches) { rows.forEach(reveal); finish(); return; }
      let k = 0;
      const next = () => {
        rows.forEach((row) => row.classList.remove("is-now"));
        if (k >= rows.length) { finish(); return; }
        rows[k].classList.add("is-now");
        reveal(rows[k]);
        k += 1;
        timer = setTimeout(next, TRY_STEP_MS);
      };
      next();
    };

    btn.hidden = false;
    box.classList.add("is-ready");
    btn.addEventListener("click", run);
  }

  /* 창: 누르면 화면 가득 커지고, 그때 처음 실제 앱을 불러온다. */
  function initWindows() {
    let current = null;
    let returnFocus = null;

    const partsOf = (win) => ({
      frame: win.querySelector("iframe"),
      tab: win.querySelector(".win-tab"),
      close: win.querySelector(".win-close"),
      traps: win.querySelectorAll(".trap"),
    });

    const open = (win) => {
      if (current) close();
      const { frame, close: closeBtn, traps } = partsOf(win);
      if (!frame || !closeBtn) return;
      if (!frame.getAttribute("src") && frame.dataset.src) frame.src = frame.dataset.src;
      returnFocus = document.activeElement;
      win.classList.add("is-open");
      win.setAttribute("role", "dialog");
      win.setAttribute("aria-modal", "true");
      root.classList.add("is-locked");
      frame.tabIndex = 0;
      traps.forEach((trap) => { trap.tabIndex = 0; });
      current = win;
      closeBtn.focus({ preventScroll: true });
    };

    function close() {
      if (!current) return;
      const win = current;
      const { frame, traps } = partsOf(win);
      win.classList.remove("is-open");
      win.removeAttribute("role");
      win.removeAttribute("aria-modal");
      root.classList.remove("is-locked");
      if (frame) frame.tabIndex = -1;
      traps.forEach((trap) => { trap.tabIndex = -1; });
      current = null;
      if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
      returnFocus = null;
    }

    document.addEventListener("click", (event) => {
      const opener = event.target.closest("[data-open]");
      if (opener) {
        const win = document.getElementById(opener.dataset.open);
        if (!win) return;
        event.preventDefault();
        open(win);
        return;
      }
      if (event.target.closest("[data-close]")) close();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && current) close();
    });

    /* 열린 창 안에서만 탭 이동이 돌도록 양 끝에 보초를 둔다 */
    document.addEventListener("focusin", (event) => {
      const trap = event.target.closest && event.target.closest(".trap");
      if (!trap || !current || !current.contains(trap)) return;
      const { frame, tab } = partsOf(current);
      const target = trap.dataset.trap === "start" ? frame : tab;
      if (target) target.focus();
    });
  }

  /* 줄이 화면에 들어올 때 한 번만 떠오른다. 함께 들어온 줄은 위에서부터 차례로. */
  const REVEAL_STAGGER_MS = 90;
  const REVEAL_STAGGER_MAX = 6;

  function initReveal() {
    const items = document.querySelectorAll("[data-reveal]");
    if (!items.length || reduceMotion.matches || !("IntersectionObserver" in window)) return;
    root.classList.add("js-reveal");
    const io = new IntersectionObserver((entries) => {
      let order = 0;
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const delay = Math.min(order, REVEAL_STAGGER_MAX) * REVEAL_STAGGER_MS;
        entry.target.style.setProperty("--stagger", `${delay}ms`);
        order += 1;
        entry.target.classList.add("is-in");
        io.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach((item) => io.observe(item));
  }

  /* 지금 보고 있는 섹션을 위쪽 막대에 표시한다 */
  function initNav() {
    const links = Array.from(document.querySelectorAll(".bar nav a"));
    if (!links.length || !("IntersectionObserver" in window)) return;
    const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const link = byId.get(entry.target.id);
        if (!link) return;
        if (entry.isIntersecting) {
          links.forEach((a) => a.removeAttribute("aria-current"));
          link.setAttribute("aria-current", "true");
        } else if (link.getAttribute("aria-current")) {
          link.removeAttribute("aria-current");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    byId.forEach((_, id) => {
      const section = document.getElementById(id);
      if (section) io.observe(section);
    });
  }

  initCells();
  initTry();
  initWindows();
  initReveal();
  initNav();
})();
