// ColonGraph project page: headline numbers, baseline explorer, geometry and efficiency charts, ablation table. No dependencies.
(function () {
  "use strict";
  var D = window.CG;
  if (!D) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var el = function (tag, attrs, html) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (html !== undefined) e.innerHTML = html;
    return e;
  };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var OURS = /^ColonGraph/;

  var tip = el("div", { class: "tip", role: "tooltip", hidden: "" });
  document.body.appendChild(tip);
  var hideTip = function () { tip.hidden = true; };
  window.addEventListener("scroll", hideTip, { passive: true });
  function hover(node, html) {
    var show = function () {
      tip.innerHTML = html; tip.hidden = false;
      var r = node.getBoundingClientRect();
      tip.style.left = Math.min(window.innerWidth - tip.offsetWidth - 12, Math.max(12, r.left)) + "px";
      tip.style.top = (r.bottom + 8 + tip.offsetHeight > window.innerHeight ? r.top - tip.offsetHeight - 8 : r.bottom + 8) + "px";
    };
    node.addEventListener("mouseenter", show); node.addEventListener("focus", show);
    node.addEventListener("mouseleave", hideTip); node.addEventListener("blur", hideTip);
  }
  // items [{name, v, note}], better "low" | "high"; bars start at zero
  function bars(box, items, better, digits, unit) {
    box.innerHTML = "";
    var rows = items.filter(function (x) { return x.v !== null; }).sort(function (a, b) { return better === "low" ? a.v - b.v : b.v - a.v; });
    var max = Math.max.apply(null, rows.map(function (x) { return x.v; }).concat([1e-9]));
    rows.forEach(function (x) {
      var val = x.v.toFixed(digits);
      var row = el("div", { class: "bar-row" + (OURS.test(x.name) ? " ours" : ""), tabindex: "0" },
        '<span class="bar-name">' + esc(x.name) + '</span><span class="bar-track"><span class="bar" style="width:' + Math.max(0.6, 100 * x.v / max).toFixed(1) + '%"></span></span><span class="bar-val">' + val + "</span>");
      hover(row, "<strong>" + esc(x.name) + "</strong> " + val + (unit ? " " + unit : "") + (x.note ? "<br>" + esc(x.note) : ""));
      box.appendChild(row);
    });
    return rows;
  }
  function chips(container, opts, get, set) {
    container.innerHTML = "";
    opts.forEach(function (o) {
      var b = el("button", { type: "button", class: "chip", "aria-pressed": String(get() === o[0]) }, o[1]);
      b.addEventListener("click", function () { set(o[0]); });
      container.appendChild(b);
    });
  }

  // ---- datasets and metrics (Table I) ----
  var DS = [
    { key: "dyn", name: "DynamicColon", n: "3 synthetic sequences", metrics: [["PSNR (dB)", "high", 2], ["SSIM", "high", 3], ["LPIPS", "low", 3], ["Chamfer distance CH", "low", 3], ["HD95", "low", 3], ["Depth MSE<sub>D</sub>", "low", 4]] },
    { key: "c3vd", name: "C3VDv2", n: "9 phantom sequences", metrics: [["PSNR (dB)", "high", 2], ["SSIM", "high", 3], ["LPIPS", "low", 3]] },
    { key: "endo", name: "EndoMapper", n: "3 clinical sequences", metrics: [["PSNR (dB)", "high", 2], ["SSIM", "high", 3], ["LPIPS", "low", 3]] }
  ];
  var ours = D.ext.filter(function (r) { return OURS.test(r.method); })[0];
  var cs = D.ext.filter(function (r) { return r.method === "ColonSplat"; })[0];
  var mean = function (r) { return (r.c3vd[0] + r.dyn[0] + r.endo[0]) / 3; };
  var effO = D.eff.filter(function (r) { return OURS.test(r.method); })[0].vals, effC = D.eff.filter(function (r) { return r.method === "ColonSplat"; })[0].vals;
  [["+" + (mean(ours) - mean(cs)).toFixed(2) + " dB", "mean PSNR over ColonSplat, across the three datasets"],
   [(100 * (cs.dyn[3] - ours.dyn[3]) / cs.dyn[3]).toFixed(0) + "%", "lower Chamfer distance than ColonSplat on DynamicColon"],
   [effO[1].toFixed(0) + " FPS", "mean rendering speed, the fastest of all methods"],
   [effO[2].toFixed(2) + " GiB", "peak training memory, " + (100 * (effC[2] - effO[2]) / effC[2]).toFixed(0) + "% below ColonSplat"],
   [effO[0].toFixed(0) + " min", "mean training time, " + (100 * (effC[0] - effO[0]) / effC[0]).toFixed(0) + "% below ColonSplat"]].forEach(function (h) {
    $("#headline").appendChild(el("div", {}, "<dt>" + esc(h[0]) + "</dt><dd>" + esc(h[1]) + "</dd>"));
  });

  var ds = 0, metric = 0;
  DS.forEach(function (d, i) {
    var b = el("button", { type: "button", class: "tab", role: "tab", "data-i": String(i) }, esc(d.name) + " <b>" + esc(d.n) + "</b>");
    b.addEventListener("click", function () { ds = i; if (metric >= DS[i].metrics.length) metric = 0; drawExt(); });
    $("#ds-tabs").appendChild(b);
  });
  function drawExt() {
    var d = DS[ds], m = d.metrics[metric];
    $("#ds-tabs").querySelectorAll(".tab").forEach(function (b) { b.setAttribute("aria-selected", String(+b.dataset.i === ds)); });
    chips($("#metric-tabs"), d.metrics.map(function (x, i) { return [i, x[0]]; }), function () { return metric; }, function (v) { metric = v; drawExt(); });
    var items = D.ext.map(function (r) {
      return { name: r.method, v: r[d.key][metric], note: d.key === "c3vd" && r.method === "Endo-4DGS" ? "over 8 of 9 sequences (one did not complete)" : "" };
    });
    bars($("#ext-chart .bars"), items, m[1], m[2], "");
    $("#ext-title").innerHTML = m[0] + " · " + esc(d.name);
    $("#ext-sub").textContent = (m[1] === "low" ? "lower" : "higher") + " is better · mean over " + d.n;
    var me = items.filter(function (x) { return OURS.test(x.name); })[0];
    var pool = items.filter(function (x) { return !OURS.test(x.name) && x.v !== null; }).sort(function (a, b) { return m[1] === "low" ? a.v - b.v : b.v - a.v; });
    var best = pool[0], good = m[1] === "low" ? me.v <= best.v : me.v >= best.v;
    var verdict = $("#ext-verdict");
    verdict.innerHTML = (good ? "ColonGraph is best here. " : "A baseline is better here. ") + "Best baseline <strong>" + esc(best.name) + "</strong> " + best.v.toFixed(m[2]) + " vs ColonGraph " + me.v.toFixed(m[2]) + ".";
    verdict.className = "verdict " + (good ? "is-good" : "is-other");
  }
  drawExt();

  // ---- surface precision, recall, F-score (Table III) ----
  var TH = ["0.10", "0.20", "0.50"], PM = [["P", "Precision"], ["R", "Recall"], ["F", "F-score"]];
  var th = 0, pm = 2;
  function drawPrf() {
    chips($("#prf-theta"), TH.map(function (t, i) { return [i, "θ = " + t]; }), function () { return th; }, function (v) { th = v; drawPrf(); });
    chips($("#prf-metric"), PM.map(function (p, i) { return [i, p[1]]; }), function () { return pm; }, function (v) { pm = v; drawPrf(); });
    $("#prf-title").textContent = PM[pm][1] + " at θ = " + TH[th] + " · DynamicColon";
    bars($("#prf-chart .bars"), D.prf.map(function (r) { return { name: r.method, v: r.vals[3 * th + pm] }; }), "high", 3, "");
  }
  drawPrf();

  // ---- efficiency (Table IV) ----
  var EM = [["Training time (min)", "low", 2, "min"], ["Rendering speed (FPS)", "high", 2, "FPS"], ["Peak GPU memory (GiB)", "low", 2, "GiB"]];
  var em = 0;
  function drawEff() {
    chips($("#eff-metric"), EM.map(function (m, i) { return [i, m[0]]; }), function () { return em; }, function (v) { em = v; drawEff(); });
    $("#eff-title").textContent = EM[em][0];
    $("#eff-sub").textContent = (EM[em][1] === "low" ? "lower" : "higher") + " is better · mean over the three datasets";
    bars($("#eff-chart .bars"), D.eff.map(function (r) { return { name: r.method, v: r.vals[em] }; }), EM[em][1], EM[em][2], EM[em][3]);
  }
  drawEff();

  // ---- statistics (Table II) ----
  D.stat.forEach(function (r) { $("#stat-table tbody").appendChild(el("tr", {}, "<td>" + esc(r.base) + "</td>" + r.vals.map(function (v) { return "<td>" + esc(v) + "</td>"; }).join(""))); });

  // ---- ablation (Table V), one dataset at a time ----
  var ad = 0;
  var full = D.abl.filter(function (r) { return /full/.test(r.variant); })[0];
  function drawAbl() {
    var d = DS[ad];
    chips($("#abl-ds"), DS.map(function (x, i) { return [i, esc(x.name)]; }), function () { return ad; }, function (v) { ad = v; drawAbl(); });
    $("#abl-table thead").innerHTML = "<tr><th>Variant</th>" + d.metrics.map(function (m) { return "<th>" + m[0].replace(" (dB)", "").replace("Chamfer distance ", "") + (m[1] === "low" ? " ↓" : " ↑") + "</th>"; }).join("") + "</tr>";
    var body = $("#abl-table tbody"); body.innerHTML = "";
    D.abl.forEach(function (r) {
      var isFull = r === full;
      var cells = r[d.key].map(function (v, j) {
        if (v === null) return "<td>–</td>";
        var f = full[d.key][j], worse = d.metrics[j][1] === "low" ? v > f : v < f;
        return "<td" + (!isFull && worse ? ' class="bad"' : "") + ">" + (d.key === "dyn" && j === 5 ? String(v) : v.toFixed(d.metrics[j][2])) + "</td>";
      }).join("");
      body.appendChild(el("tr", isFull ? { class: "ours" } : {}, "<td>" + esc(r.variant) + "</td>" + cells));
    });
  }
  drawAbl();

  // ---- YouTube facade: nothing loads from YouTube until the click ----
  var yt = $("#yt");
  if (yt) yt.querySelector("button").addEventListener("click", function () {
    yt.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + yt.dataset.id + '?autoplay=1&rel=0" title="ColonGraph video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
  });

  var links = document.querySelectorAll(".toc a");
  if ("IntersectionObserver" in window) {
    var so = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) links.forEach(function (l) { l.classList.toggle("on", l.getAttribute("href") === "#" + e.target.id); }); });
    }, { rootMargin: "-40% 0px -55% 0px" });
    document.querySelectorAll("main section[id]").forEach(function (s) { so.observe(s); });
  }
  var copy = $("#copy-bib");
  copy.addEventListener("click", function () {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText($("#bibtex").textContent).then(function () { copy.textContent = "Copied"; setTimeout(function () { copy.textContent = "Copy"; }, 1600); }, function () {});
  });
})();
