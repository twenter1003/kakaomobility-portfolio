/* 모션: 첫 화면 등장, 입구에서 칸으로 가는 스크롤 장면, 숫자 올리기, 칸마다 순서 매기기.
   움직임을 줄이도록 설정한 기기에서는 아무것도 바꾸지 않고, 완성된 정적 화면을 그대로 둔다. */
(() => {
  "use strict";

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const SVG_NS = "http://www.w3.org/2000/svg";

  /** SVG 요소를 만든다. 값이 null이나 false인 속성은 넣지 않는다. */
  const svgEl = (name, attrs = {}, parent = null, text = null) => {
    const el = document.createElementNS(SVG_NS, name);
    Object.entries(attrs).forEach(([key, value]) => {
      if (value !== null && value !== false && value !== undefined) el.setAttribute(key, String(value));
    });
    if (text !== null) el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
  };

  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const span01 = (p, start, length) => clamp01((p - start) / length);

  /** 요소가 화면에 들어오면 한 번만 fn을 부른다. */
  const whenVisible = (el, threshold, fn) => {
    if (!("IntersectionObserver" in window)) { fn(); return; }
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      io.disconnect();
      fn();
    }, { threshold });
    io.observe(el);
  };

  /* ------------------------------------------------------------ 첫 화면, 칸 순서 */
  function initIntro() {
    document.documentElement.classList.add("js-motion");
    document.querySelectorAll(".seek-rows, .days").forEach((group) => {
      Array.from(group.children).forEach((el, k) => el.style.setProperty("--k", String(k)));
    });
  }

  /* ------------------------------------------------------------ 입구에서 칸으로: 스크롤 장면 */
  /* 설명용 예시 32건 중 차이가 난 6건. 실제 업무 데이터가 아니다. */
  const ITEM_COUNT = 32;
  const MISSES = new Map([[5, "a"], [9, "b"], [14, "b"], [19, "a"], [24, "b"], [28, "a"]]);
  const ITEM = { w: 26, h: 14 };

  /* 넓은 화면은 왼쪽에서 오른쪽으로, 좁은 화면은 위에서 아래로 흐른다 */
  const LAYOUTS = {
    wide: {
      w: 960, h: 560, labelSize: 17, monoSize: 13,
      legend: { x: 48, y: 40 },
      entrance: { band: { x: 34, y: 92, w: 4, h: 298 }, label: { x: 48, y: 82 } },
      queue: (i) => ({ x: 48 + (i % 4) * 40, y: 96 + Math.floor(i / 4) * 40 }),
      feed: "M212 242 H392",
      gate: { x: 396, y: 206, w: 112, h: 72, lx: 452, ly: 194, anchor: "middle" },
      center: { x: 452, y: 242 },
      pass: {
        lx: 600, ly: 72, cols: 9, rows: 3, cell: 36, rowGap: 40, tick: 30, top: 88,
        path: "M512 232 L592 150",
      },
      hold: { lx: 448, ly: 352, anchor: "end", slot: (k) => ({ x: 460 + (k % 3) * 34, y: 330 + Math.floor(k / 3) * 28 }), path: "M452 282 V322" },
      fork: "M566 351 H600 M600 300 V412 M600 300 H620 M600 412 H620",
      branch: {
        a: { lx: 628, ly: 276, slot: (k) => ({ x: 628 + k * 34, y: 294 }) },
        b: { lx: 628, ly: 388, slot: (k) => ({ x: 628 + k * 34, y: 406 }) },
      },
      sheetLink: "M736 300 H792 M736 412 H792",
      sheet: { x: 800, y: 262, w: 124, h: 172, rowY: 304, rowStep: 20, capX: 800, capY: 456 },
      note: { x: 48, y: 536 },
    },
    tall: {
      w: 400, h: 640, labelSize: 14, monoSize: 12,
      legend: { x: 24, y: 24 },
      entrance: { band: { x: 14, y: 46, w: 3, h: 98 }, label: null },
      queue: (i) => ({ x: 24 + (i % 8) * 44, y: 48 + Math.floor(i / 8) * 26 }),
      feed: "M200 150 V186",
      gate: { x: 130, y: 190, w: 140, h: 48, lx: 120, ly: 220, anchor: "end" },
      center: { x: 200, y: 214 },
      pass: {
        lx: 24, ly: 282, cols: 6, rows: 5, cell: 32, rowGap: 30, tick: 22, top: 292,
        path: "M170 242 L110 270",
      },
      hold: { lx: 236, ly: 282, anchor: "start", slot: (k) => ({ x: 236 + (k % 3) * 34, y: 294 + Math.floor(k / 3) * 24 }), path: "M230 242 L262 268" },
      fork: "M232 340 V459 M232 399 H238 M232 459 H238",
      branch: {
        a: { lx: 244, ly: 380, slot: (k) => ({ x: 244 + k * 34, y: 392 }) },
        b: { lx: 244, ly: 440, slot: (k) => ({ x: 244 + k * 34, y: 452 }) },
      },
      sheetLink: null,
      sheet: { x: 24, y: 450, w: 190, h: 146, rowY: 488, rowStep: 16, capX: 24, capY: 614 },
      note: { x: 236, y: 614 },
    },
  };

  /** 통과 칸 k의 왼쪽 위 좌표 */
  const passSlot = (L, k) => {
    const P = L.pass;
    const c = k % P.cols;
    const r = Math.floor(k / P.cols);
    return { x: P.lx + c * P.cell + (P.cell - ITEM.w) / 2, y: P.top + r * P.rowGap + (P.tick - ITEM.h) / 2 };
  };

  /* 진행도(0~1) 위의 시점. 단계 1~4가 각각 0~.25, .25~.5, .5~.75, .75~1에 해당한다. */
  const PHASE = {
    appear: { start: 0.02, stagger: 0.003, length: 0.06 },
    travel: { start: 0.25, stagger: 0.0045, length: 0.1 },
    linesIn: { start: 0.24, length: 0.06 },
    branchIn: { start: 0.52, length: 0.06 },
    split: { start: 0.57, stagger: 0.012, length: 0.07 },
    sheetIn: { start: 0.75, length: 0.04 },
    rows: { start: 0.78, stagger: 0.028, length: 0.04 },
    labelA: 0.82,
    labelB: 0.88,
  };

  /** 항목마다 통과 칸, 대기 칸, 갈래 칸 번호를 미리 정해 둔다. */
  function planItems() {
    const passRank = new Map();
    const missRank = new Map();
    const kindRank = new Map();
    const kindCount = { a: 0, b: 0 };
    const missKinds = [];
    for (let i = 0; i < ITEM_COUNT; i += 1) {
      const kind = MISSES.get(i);
      if (!kind) { passRank.set(i, passRank.size); continue; }
      missRank.set(i, missRank.size);
      kindRank.set(i, kindCount[kind]);
      kindCount[kind] += 1;
      missKinds.push(kind);
    }
    return { passRank, missRank, kindRank, missKinds };
  }

  /** 진행도 p에서 항목 i의 위치와 상태를 계산한다. */
  function itemState(i, p, L, plan) {
    const kind = MISSES.get(i);
    const queue = L.queue(i);
    const gate = { x: L.center.x - ITEM.w / 2, y: L.center.y - ITEM.h / 2 };
    const appear = span01(p, PHASE.appear.start + i * PHASE.appear.stagger, PHASE.appear.length);
    const tt = span01(p, PHASE.travel.start + i * PHASE.travel.stagger, PHASE.travel.length);
    const firstStop = kind ? L.hold.slot(plan.missRank.get(i)) : passSlot(L, plan.passRank.get(i));

    let pos = queue;
    if (tt > 0) pos = tt < 0.5 ? mix(queue, gate, easeInOut(tt * 2)) : mix(gate, firstStop, easeInOut((tt - 0.5) * 2));
    let state = tt < 0.5 ? "raw" : "ok";

    if (kind) {
      const branchSlot = L.branch[kind].slot(plan.kindRank.get(i));
      const t3 = span01(p, PHASE.split.start + plan.missRank.get(i) * PHASE.split.stagger, PHASE.split.length);
      if (t3 > 0) pos = mix(firstStop, branchSlot, easeInOut(t3));
      if (tt >= 0.5) state = "miss";
    }
    return { pos, state, appear, inGate: tt > 0.35 && tt < 0.65 };
  }

  /** 장면의 고정된 부분(선, 칸, 글자)과 항목을 그린다. */
  function buildScene(L, plan) {
    const svg = svgEl("svg", { class: "sv", viewBox: `0 0 ${L.w} ${L.h}`, focusable: "false" });
    svg.style.setProperty("--label", `${L.labelSize}px`);
    svg.style.setProperty("--mono-size", `${L.monoSize}px`);

    const legend = svgEl("g", { class: "sv-legend", transform: `translate(${L.legend.x} ${L.legend.y - 11})` }, svg);
    svgEl("rect", { width: ITEM.w, height: 5, rx: 2.5 }, legend);
    svgEl("rect", { y: 9, width: ITEM.w, height: 3.5, rx: 1.75 }, legend);
    svgEl("text", { class: "sv-mono", x: ITEM.w + 10, y: 11 }, legend, "위 줄 기존 결과, 아래 줄 자동화 결과");

    const E = L.entrance;
    svgEl("rect", { class: "sv-stall", x: E.band.x, y: E.band.y, width: E.band.w, height: E.band.h }, svg);
    if (E.label) svgEl("text", { class: "sv-mono", x: E.label.x, y: E.label.y }, svg, "입구");

    /* 통과 칸: 노란 칸선 */
    const P = L.pass;
    for (let r = 0; r < P.rows; r += 1) {
      for (let c = 0; c <= P.cols; c += 1) {
        svgEl("rect", { class: "sv-stall", x: P.lx + c * P.cell - 1.5, y: P.top + r * P.rowGap, width: 3, height: P.tick }, svg);
      }
    }

    const line = (d, cls) => svgEl("path", { d, class: `sv-line ${cls}`, pathLength: 1 }, svg);
    line(L.feed, "is-feed");
    const toPass = line(P.path, "is-draw");
    const toHold = line(L.hold.path, "is-draw");
    const fork = line(L.fork, "is-draw");
    const sheetLink = L.sheetLink ? line(L.sheetLink, "is-draw") : null;

    const gate = svgEl("rect", { class: "sv-gate", x: L.gate.x, y: L.gate.y, width: L.gate.w, height: L.gate.h }, svg);
    svgEl("text", { class: "sv-label", x: L.gate.lx, y: L.gate.ly, "text-anchor": L.gate.anchor }, svg, "한 줄씩 비교");
    svgEl("text", { class: "sv-label", x: P.lx, y: P.ly }, svg, "같음, 통과");
    const holdLabel = svgEl("text", { class: "sv-label", x: L.hold.lx, y: L.hold.ly, "text-anchor": L.hold.anchor }, svg, "다름");

    const branchLabels = {};
    const words = { a: ["도구 오류", "도구 쪽 확인"], b: ["데이터, 기준 차이", "기준, 대응표 반영"] };
    ["a", "b"].forEach((kind) => {
      const b = L.branch[kind];
      const g = svgEl("g", {}, svg);
      const t1 = svgEl("text", { class: "sv-label", x: b.lx, y: b.ly }, g);
      svgEl("tspan", { class: "sv-k" }, t1, `${kind} `);
      svgEl("tspan", {}, t1, words[kind][0]);
      const t2 = svgEl("text", { class: "sv-label", x: b.lx, y: b.ly }, g);
      svgEl("tspan", { class: "sv-k" }, t2, `${kind} `);
      svgEl("tspan", {}, t2, words[kind][1]);
      branchLabels[kind] = { g, before: t1, after: t2 };
    });

    const S = L.sheet;
    const sheet = svgEl("g", {}, svg);
    svgEl("rect", { class: "sv-sheet", x: S.x, y: S.y, width: S.w, height: S.h }, sheet);
    svgEl("text", { class: "sv-mono", x: S.x + 12, y: S.y + 22 }, sheet, "차이 목록");
    svgEl("text", { class: "sv-mono", x: S.capX, y: S.capY }, sheet, "요구사항의 근거");
    const rows = plan.missKinds.map((kind, m) => {
      const y = S.rowY + m * S.rowStep;
      svgEl("text", { class: "sv-mono", x: S.x + 12, y: y + 4 }, sheet, kind);
      const ratio = [0.86, 0.64, 0.78, 0.92, 0.58, 0.72][m % 6];
      return svgEl("rect", { class: `sv-row is-${kind}`, x: S.x + 30, y: y - 1, width: (S.w - 42) * ratio, height: 4 }, sheet);
    });

    svgEl("text", { class: "sv-mono", x: L.note.x, y: L.note.y }, svg, "설명용 예시");

    const items = [];
    for (let i = 0; i < ITEM_COUNT; i += 1) {
      const it = svgEl("g", { class: "it" }, svg);
      svgEl("rect", { class: "it-h", width: ITEM.w, height: 5, rx: 2.5 }, it);
      svgEl("rect", { class: "it-l", y: 9, width: ITEM.w, height: 3.5, rx: 1.75 }, it);
      items.push(it);
    }
    return { svg, items, gate, toPass, toHold, fork, sheetLink, holdLabel, branchLabels, sheet, rows };
  }

  function renderScene(scene, L, plan, p) {
    let busy = false;
    scene.items.forEach((it, i) => {
      const s = itemState(i, p, L, plan);
      it.setAttribute("transform", `translate(${s.pos.x.toFixed(1)} ${s.pos.y.toFixed(1)})`);
      it.style.opacity = s.appear.toFixed(3);
      if (it.dataset.state !== s.state) it.dataset.state = s.state;
      busy = busy || s.inGate;
    });
    scene.gate.classList.toggle("is-busy", busy);

    const linesIn = span01(p, PHASE.linesIn.start, PHASE.linesIn.length);
    const branchIn = span01(p, PHASE.branchIn.start, PHASE.branchIn.length);
    const sheetIn = span01(p, PHASE.sheetIn.start, PHASE.sheetIn.length);
    const draw = (el, v) => { if (el) el.style.strokeDashoffset = String(1 - v); };
    draw(scene.toPass, linesIn);
    draw(scene.toHold, linesIn);
    draw(scene.fork, branchIn);
    draw(scene.sheetLink, sheetIn);
    scene.holdLabel.style.opacity = String(span01(p, PHASE.travel.start + 0.04, 0.04));
    scene.sheet.style.opacity = String(sheetIn);

    const swap = (label, at) => {
      const after = span01(p, at, 0.03);
      label.g.style.opacity = String(branchIn);
      label.before.style.opacity = String(1 - after);
      label.after.style.opacity = String(after);
    };
    swap(scene.branchLabels.a, PHASE.labelA);
    swap(scene.branchLabels.b, PHASE.labelB);
    scene.rows.forEach((row, m) => {
      const t = easeOut(span01(p, PHASE.rows.start + m * PHASE.rows.stagger, PHASE.rows.length));
      row.style.transform = `scaleX(${t.toFixed(3)})`;
    });
  }

  function initScrolly() {
    const scrolly = document.querySelector(".scrolly");
    const pin = scrolly && scrolly.querySelector(".scrolly-pin");
    const stage = pin && pin.querySelector(".scrolly-stage");
    const caption = pin && pin.querySelector(".scrolly-caption");
    const flow = document.querySelector(".flow");
    if (!scrolly || !pin || !stage || !caption || !("IntersectionObserver" in window)) return;
    const steps = Array.from(scrolly.querySelectorAll(".step"));
    const narrow = window.matchMedia("(max-width: 720px)");
    const plan = planItems();
    let layout = null;
    let scene = null;
    let stickyTop = 0;
    let activeStep = -1;

    const build = () => {
      layout = narrow.matches ? LAYOUTS.tall : LAYOUTS.wide;
      scene = buildScene(layout, plan);
      stage.replaceChildren(scene.svg);
    };
    const measure = () => { stickyTop = parseFloat(getComputedStyle(pin).top) || 0; };

    /* 장면이 화면에 고정되어 있는 동안을 0에서 1로 본다 */
    const progress = () => {
      const rect = scrolly.getBoundingClientRect();
      const span = rect.height - pin.offsetHeight;
      return span > 0 ? clamp01((stickyTop - rect.top) / span) : 0;
    };

    /* 좁은 화면에서는 장면 아래 자막 칸에 지금 단계의 글을 보여 준다 */
    const showStep = (k) => {
      if (k === activeStep) return;
      activeStep = k;
      steps.forEach((step, j) => step.classList.toggle("is-active", j === k));
      const source = steps[k] && steps[k].querySelector("p");
      if (!source) return;
      caption.replaceChildren(...Array.from(source.cloneNode(true).childNodes));
      caption.classList.remove("is-swap");
      void caption.offsetWidth;
      caption.classList.add("is-swap");
    };

    let queued = false;
    const update = () => {
      queued = false;
      const p = progress();
      renderScene(scene, layout, plan, p);
      showStep(Math.min(steps.length - 1, Math.floor(p * steps.length)));
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };
    const onResize = () => { measure(); onScroll(); };

    scrolly.hidden = false;
    if (flow) flow.hidden = true;
    build();
    measure();
    update();
    narrow.addEventListener("change", () => { build(); measure(); update(); });

    let listening = false;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !listening) {
        listening = true;
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onResize);
        onResize();
      } else if (!entry.isIntersecting && listening) {
        listening = false;
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onResize);
        update();
      }
    }, { rootMargin: "25% 0px" });
    io.observe(scrolly);
  }

  /* ------------------------------------------------------------ 숫자: 화면에 들어오면 0부터 올라간다 */
  const COUNT_MS = { long: 1400, short: 900 };

  function initCounters() {
    document.querySelectorAll(".stat b").forEach((b) => {
      const nums = Array.from(b.querySelectorAll("[data-count]"));
      if (!nums.length) return;
      const real = document.createElement("span");
      real.className = "vh";
      real.textContent = b.textContent;
      const shown = document.createElement("span");
      shown.setAttribute("aria-hidden", "true");
      shown.append(...Array.from(b.childNodes));
      b.replaceChildren(real, shown);

      const targets = nums.map((el) => Number(el.dataset.count));
      if (targets.some((v) => !Number.isFinite(v))) return;
      nums.forEach((el) => { el.textContent = "0"; });
      whenVisible(b, 0.6, () => {
        let startedAt = null;
        const frame = (now) => {
          if (startedAt === null) startedAt = now;
          let running = false;
          nums.forEach((el, k) => {
            const dur = targets[k] > 20 ? COUNT_MS.long : COUNT_MS.short;
            const t = clamp01((now - startedAt) / dur);
            el.textContent = String(Math.round(targets[k] * easeOut(t)));
            running = running || t < 1;
          });
          if (running) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
    });
  }

  initIntro();
  initScrolly();
  initCounters();
})();
