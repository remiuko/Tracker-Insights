// Use one clock per chart so all its marks move together. A repeated tap
// starts from the last painted frame, even while reversing a transition.
const deviceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const motionMenu = document.querySelector("#motion");
const animations = new Map();
const fullMotion = () => motionMenu.value === "full";
const motionEnabled = () => motionMenu.value !== "off";
const motion = (ms) =>
  fullMotion() ? ms : motionMenu.value === "subtle" ? ms * 0.42 : 0;
const clampPhase = (t) => Math.max(0, Math.min(1, t));
function stopMotion(node, finish = false) {
  const running = animations.get(node);
  if (!running) return;
  running.clock.stop();
  animations.delete(node);
  if (finish) running.paint(1);
}
function tween(node, ms, paint) {
  stopMotion(node);
  const duration = motion(ms);
  if (!duration) return paint(1);
  paint(0);
  const clock = d3.timer((elapsed) => {
    if (!node.isConnected) return stopMotion(node);
    if (elapsed >= duration) return stopMotion(node, true);
    paint(elapsed / duration);
  });
  animations.set(node, { clock, paint });
}
function settleMotion() {
  for (const node of [...animations.keys()]) stopMotion(node, true);
}
function followDevice() {
  motionMenu.value = deviceMotion.matches ? "off" : "full";
  settleMotion();
}
followDevice();
deviceMotion.addEventListener("change", followDevice);
motionMenu.addEventListener("change", settleMotion);

function revealCharts() {
  const charts = document.getElementById("charts");
  const panels = [...charts.children];
  const stagger = fullMotion() ? 0.09 : 0;
  const plots = panels.map((panel) =>
    panel.querySelector("svg.chart, .race, .log, svg"),
  );
  tween(charts, 880, (t) => {
    panels.forEach((panel, i) => {
      const k = d3.easeCubicOut(
        clampPhase((t - stagger * Math.min(i, 4)) / 0.64),
      );
      panel.style.opacity = k === 1 ? "" : String(0.18 + 0.82 * k);
      panel.style.transform =
        k === 1 || !fullMotion() ? "" : "translateY(" + (1 - k) * 10 + "px)";
      // Taste and the two profile plots have their own geometry transitions.
      const plot = plots[i];
      if (plot && tab !== 2 && !(tab === 1 && i < 2))
        plot.style.clipPath =
          k === 1 || !fullMotion() ? "" : "inset(0 " + 100 * (1 - k) + "% 0 0)";
    });
  });
}
const categories = ["Art", "Story", "Characters", "World"];
function control(host, label, options, change) {
  const menu = host.append("select").attr("aria-label", label);
  menu
    .selectAll("option")
    .data(options)
    .join("option")
    .text((d) => d);
  menu.on("change", () => change(menu.node().selectedIndex));
  return menu;
}
function press(node, fn) {
  node
    .attr("tabindex", 0)
    .attr("role", "button")
    .style("cursor", "pointer")
    .on("click", fn)
    .on("keydown", (e, d) => {
      if (["Enter", " "].includes(e.key)) {
        e.preventDefault();
        fn(e, d);
      }
    });
}
function genreWheel() {
  const el = card(
    "Genre overlap",
    "Each title shares its area equally among its remaining genres. Counts show unique matching titles. Tap a ring to narrow the list or the centre to go back.",
  );
  if (!rows.length) return empty(el);
  const bar = el.select(".title");
  const route = el.append("div").attr("class", "route");
  const [s, w, h] = svg(el, Math.min(355, el.node().clientWidth - 20));
  const R = Math.min(w, h) / 2 - 3,
    hub = R * 0.22,
    step = (R - hub) / 3;
  const g = s
    .append("g")
    .attr("transform", "translate(" + w / 2 + "," + h / 2 + ")");
  const arcs = g.append("g"),
    labels = g.append("g").style("pointer-events", "none");
  const centre = g.append("g").attr("aria-label", "Previous genre");
  centre.append("circle").attr("r", hub).attr("fill", "#1c2432");
  const count = centre
    .append("text")
    .attr("text-anchor", "middle")
    .style("font", "600 18px system-ui")
    .style("fill", "white");
  const back = centre
    .append("text")
    .attr("text-anchor", "middle")
    .attr("y", 16);
  const list = el.append("div").attr("class", "scores");
  const scale = d3.scaleOrdinal(
    [...new Set(rows.flatMap((r) => r.genres))],
    colors,
  );
  const arc = d3
    .arc()
    .startAngle((d) => d.a)
    .endAngle((d) => d.b)
    .innerRadius((d) => d.r)
    .outerRadius((d) => d.R)
    .padAngle(0.003)
    .cornerRadius(1.5);
  let old = [];
  press(centre, () => draw(genreFilter.slice(0, -1)));
  function draw(path) {
    hide();
    const previous = genreFilter;
    genreFilter = path;
    const items = rows.filter((r) => path.every((n) => r.genres.includes(n)));
    const root = genreTree(items, path);
    const sectors = [];
    function layout(node, a, b, level) {
      let angle = a;
      for (const child of node.children) {
        const width = ((b - a) * child.weight) / node.weight;
        sectors.push({
          ...child,
          a: angle,
          b: angle + width,
          r: hub + level * step,
          R: hub + (level + 1) * step,
          key: JSON.stringify(child.path),
          level,
        });
        layout(child, angle, angle + width, level + 1);
        angle += width;
      }
    }
    layout(root, 0, Math.PI * 2, 0);
    // At the last genre, give every matching title one labelled segment.
    if (!sectors.length)
      items.forEach((row, i) =>
        sectors.push({
          name: row.title,
          path,
          items: [row],
          a: (i * 2 * Math.PI) / items.length,
          b: ((i + 1) * 2 * Math.PI) / items.length,
          r: hub,
          R,
          key: "title" + row.id,
          level: 0,
          leaf: true,
        }),
      );
    bar.selectAll("select").remove();
    const choices = root.children;
    control(
      bar,
      "Add genre",
      ["Choose genre", ...choices.map((c) => c.name + " · " + c.items.length)],
      (i) => {
        if (i) draw(choices[i - 1].path);
      },
    ).property("disabled", !choices.length);
    route.selectAll("*").remove();
    route
      .selectAll("button")
      .data(["All titles", ...path])
      .join("button")
      .text((d) => d)
      .on("click", (_, d) => draw(path.slice(0, path.indexOf(d) + 1)));
    count.text(items.length);
    back.text(path.length ? "↶ Back" : "titles");
    const anchor = old.find((d) => d.key === JSON.stringify(path));
    const returning = sectors.find((d) => d.key === JSON.stringify(previous));
    const join = arcs.selectAll("path").data(sectors, (d) => d.key);
    const leaving = join
      .exit()
      .style("pointer-events", "none")
      .attr("tabindex", -1);
    const active = join
      .enter()
      .append("path")
      .merge(join)
      .style("pointer-events", "auto")
      .attr("aria-label", (d) => d.name + " · " + d.items.length)
      .attr("fill", (d) => scale(d.name));
    press(active, (_, d) => {
      if (!d.leaf) return draw(d.path);
      const target = list
        .selectAll("div")
        .classed("selected", (r) => r === d.items[0])
        .filter((r) => r === d.items[0])
        .node();
      list.node().scrollTop = target.offsetTop - list.node().offsetTop;
    });
    tip(active, (d) =>
      d.leaf ? d.name : d.path.join(" › ") + " · " + d.items.length + " titles",
    );
    const text = labels
      .selectAll("text")
      .data(
        sectors.filter((d) => (d.b - d.a) * d.r > 14),
        (d) => d.key,
      )
      .join("text")
      .attr("text-anchor", "middle")
      .attr("dy", ".34em")
      .style("fill", "#09111d")
      .style("font-size", "10px")
      .text((d) =>
        d.name.length > (d.R - d.r) / 6
          ? d.name.slice(0, Math.floor((d.R - d.r) / 6) - 1) + "…"
          : d.name,
      );
    const captions = new Map(text.nodes().map((n) => [n.__data__.key, n]));
    const tracks = [];
    function track(node, d, exit) {
      const mid = anchor ? (anchor.b + anchor.a) / 2 : (d.a + d.b) / 2;
      const from = node.shape || { a: mid, b: mid, r: hub, R: hub, alpha: 0 };
      const to = { a: d.a, b: d.b, r: d.r, R: d.R, alpha: 1 - d.level * 0.16 };
      if (exit) {
        // Fold siblings towards the nearest boundary of the focused arc.
        const target =
          anchor === d
            ? mid
            : returning
              ? (returning.a + returning.b) / 2
              : anchor && d.a < anchor.a
                ? 0
                : 2 * Math.PI;
        to.a = to.b = target;
        to.r = to.R = returning ? returning.R : hub;
        to.alpha = 0;
      }
      const delay = !exit && fullMotion() ? d.level * 0.065 : 0;
      const interpolate = d3.interpolateObject(from, to);
      const caption = captions.get(d.key);
      tracks.push((t) => {
        const k = d3.easeCubicInOut(
          clampPhase((t - delay) / (exit ? 0.63 : 1 - delay)),
        );
        const shape = (node.shape = interpolate(k));
        node.setAttribute("d", arc(shape));
        node.setAttribute("opacity", shape.alpha);
        if (!caption) return;
        const angle = ((shape.a + shape.b) * 90) / Math.PI - 90;
        caption.setAttribute(
          "transform",
          "rotate(" +
            angle +
            ") translate(" +
            (shape.r + shape.R) / 2 +
            ",0) rotate(" +
            (angle > 90 ? 180 : 0) +
            ")",
        );
        caption.setAttribute(
          "opacity",
          clampPhase(((shape.b - shape.a) * shape.r - 6) / 8) *
            clampPhase((shape.R - shape.r) / 24),
        );
      });
    }
    active.each(function (d) {
      track(this, d, false);
    });
    leaving.each(function (d) {
      track(this, d, true);
    });
    tween(s.node(), old.length ? 1120 : 920, (t) => {
      for (const paint of tracks) paint(t);
      if (t === 1) leaving.remove();
    });
    old = sectors;
    list.selectAll("*").remove();
    const entries = list
      .selectAll("div")
      .data([...items].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1)))
      .join("div");
    entries.append("span").text((d) => d.title);
    entries.append("strong").text((d) => fmt(d.rating));
    list.node().scrollTop = 0;
  }
  draw(genreFilter);
}

function investment() {
  const el = card(
    "Reading investment",
    "All dates, grouped by current status. Chapters use current progress or the highest recorded checkpoint if missing. Logged days count distinct dates per title. Tap a tile to inspect.",
  );
  const bar = el.select(".title");
  let radial = false,
    metric = 0;
  control(
    bar,
    "Investment metric",
    ["Chapters", "Logged days", "Reviews"],
    (i) => {
      metric = i;
      draw();
    },
  );
  const toggle = bar
    .append("button")
    .attr("aria-label", "Switch between tiles and rings")
    .text("◎ Rings")
    .on("click", () => {
      radial = !radial;
      toggle.text(radial ? "▦ Tiles" : "◎ Rings");
      draw(true);
    });
  const box = el.append("div");
  const palette = d3.scaleOrdinal(
    ["Reading", "Completed", "Dropped", "Backlog", "On hold", "Unknown"],
    colors,
  );
  const [s, w, h] = svg(box, Math.min(356, el.node().clientWidth - 22));
  s.style("overflow", "hidden");
  const radius = Math.min(w, h) / 2 - 3;
  const leaves = s.append("g"),
    rings = s
      .append("g")
      .attr("transform", "translate(" + w / 2 + "," + h / 2 + ")");
  const total = rings
    .append("text")
    .attr("text-anchor", "middle")
    .attr("dy", ".32em");
  const names = s.append("g").style("pointer-events", "none");
  const note = box
    .append("p")
    .attr("class", "readout")
    .attr("aria-live", "polite");
  const key = box.append("div").attr("class", "legend");
  const unit = () => ["chapters", "logged days", "reviews"][metric];
  const outline = d3.line().curve(d3.curveLinearClosed);

  // Bend the two horizontal edges into concentric arcs in a local coordinate
  // system. Rotate that frame as it travels so the edges never swap sides.
  function polygon({ x, y, width, height, angle, span, inner, mix }) {
    if (!mix)
      return (
        "M" + x + "," + y + "h" + width + "v" + height + "h" + -width + "Z"
      );
    const steps = Math.max(1, Math.ceil((span * radius) / 22));
    const rotation = angle * mix;
    const cos = Math.cos(rotation),
      sin = Math.sin(rotation);
    const cx = (x + width / 2) * (1 - mix) + (w / 2) * mix,
      cy = (y + height / 2) * (1 - mix) + (h / 2) * mix;
    const pts = [];
    for (const outer of [true, false]) {
      const r = outer ? radius : inner;
      for (let k = 0; k <= steps; k++) {
        const f = (outer ? k / steps : 1 - k / steps) - 0.5;
        const dx = f * width * (1 - mix) + Math.sin(span * f) * r * mix;
        const dy =
          (outer ? -0.5 : 0.5) * height * (1 - mix) -
          Math.cos(span * f) * r * mix;
        pts.push([cx + dx * cos - dy * sin, cy + dx * sin + dy * cos]);
      }
    }
    return outline(pts);
  }
  function draw(switching = false) {
    hide();
    const data = rows
      .flatMap((r) => {
        if (metric === 0)
          return [
            {
              r,
              value:
                r.read ??
                d3.max(
                  r.events.filter((e) => !e.coverage),
                  (e) => e.ch,
                ) ??
                0,
            },
          ];
        const logs =
          metric === 1 ? r.events : r.events.filter((e) => e.kind === "Review");
        return d3
          .groups(logs, (e) => +d3.timeMonth(e.date))
          .map(([time, records]) => ({
            r,
            period: month(new Date(time)),
            value:
              metric === 1
                ? new Set(records.map((e) => +d3.timeDay(e.date))).size
                : records.length,
          }));
      })
      .filter((d) => d.value > 0);
    toggle.property("disabled", !data.length);
    box.selectAll(".empty").remove();
    s.style("display", data.length ? null : "none");
    if (!data.length) {
      stopMotion(s.node(), true);
      key.selectAll("*").remove();
      note.text("");
      return empty(box);
    }
    const groups = metric
      ? d3.group(
          data,
          (d) => d.r.status,
          (d) => d.r,
        )
      : d3.group(data, (d) => d.r.status);
    const root = d3
      .hierarchy(groups)
      .sum((d) => d.value || 0)
      .sort((a, b) => b.value - a.value);

    d3.treemap().size([w, h]).paddingInner(2)(root);
    const tiles = root.leaves();
    const titles = metric
      ? root.descendants().filter((d) => d.depth === 2)
      : tiles;
    for (const d of titles) d.bounds = [d.x0, d.y0, d.x1, d.y1];
    for (const d of tiles) d.rect = [d.x0, d.y0, d.x1, d.y1];
    d3.partition().size([2 * Math.PI, 3])(root);
    const label = (d) =>
      [d.data.r.title, d.data.period, d.data.r.status, d.value + " " + unit()]
        .filter(Boolean)
        .join(" · ");
    note.text(
      d3.format(",.2~f")(root.value) +
        " " +
        (metric === 1 ? "title-days" : unit()) +
        " · " +
        titles.length +
        " titles",
    );
    key
      .selectAll("span")
      .data(root.children)
      .join("span")
      .style("--c", (d) => palette(d.data[0]))
      .text((d) => d.data[0] + " · " + d3.format(".0%")(d.value / root.value));
    const tracks = [];
    // The largest month inherits the title tile when changing granularity.
    // Other months expand from (or fold into) their own title.
    const tileKey = (d) =>
      d.data.r.id +
      ":" +
      (d.depth === 2 || d === d.parent.children[0] ? "main" : d.data.period);
    const origin = new Map();
    leaves.selectAll("path").each(function (d) {
      if (this.shape && !origin.has(d.data.r.id))
        origin.set(d.data.r.id, this.shape);
    });
    const destinations = new Map();
    const join = leaves.selectAll("path").data(tiles, tileKey);
    const paths = join
      .enter()
      .append("path")
      .attr("stroke", "#101622")
      .attr("stroke-width", 0.9)
      .merge(join)
      .style("pointer-events", "auto")
      .attr("aria-label", label);
    tip(paths, label);
    press(paths, (_, d) => note.text(label(d)));
    const collapsed = (p) => ({
      ...p,
      x: p.x + p.width / 2,
      y: p.y + p.height / 2,
      width: 0,
      height: 0,
      span: 0,
      alpha: 0,
    });
    function move(node, to, from, delay, exit = false) {
      const interpolate = d3.interpolateObject(from, to);
      tracks.push((t) => {
        const k = d3.easeCubicInOut(
          clampPhase((t - delay) / (exit ? 0.65 : 0.78)),
        );
        if (k === 0 && node.shape) return;
        const shape = (node.shape = interpolate(k));
        node.setAttribute("d", polygon(shape));
        node.setAttribute("fill", shape.colour);
        node.setAttribute("opacity", shape.alpha);
      });
    }
    paths.each(function (d, i) {
      const [x, y, X, Y] = d.rect;
      const to = {
        x,
        y,
        width: X - x,
        height: Y - y,
        angle: (d.x0 + d.x1) / 2,
        span: d.x1 - d.x0,
        mix: +radial,
        inner: radius * (metric ? 0.7 : 0.53),
        alpha: 1,
        colour: d3.interpolateRgb(
          palette(d.data.r.status),
          "#131821",
        )(
          0.08 +
            (0.34 * d.parent.children.indexOf(d)) / d.parent.children.length,
        ),
      };
      if (!destinations.has(d.data.r.id)) destinations.set(d.data.r.id, to);
      if (to.angle > Math.PI) to.angle -= 2 * Math.PI;
      const from = this.shape || collapsed(origin.get(d.data.r.id) || to);
      // Reordering months near the bottom seam should take the short way.
      if (radial && Math.abs(to.angle - from.angle) > Math.PI)
        to.angle +=
          2 * Math.PI * Math.round((from.angle - to.angle) / (2 * Math.PI));
      if (!radial && from.mix === 1 && Math.abs(from.angle) > Math.PI)
        from.angle = Math.atan2(Math.sin(from.angle), Math.cos(from.angle));
      move(this, to, from, fullMotion() ? (0.22 * i) / tiles.length : 0);
    });
    const leaving = join
      .exit()
      .attr("tabindex", -1)
      .style("pointer-events", "none");
    leaving.each(function (d) {
      move(
        this,
        collapsed(destinations.get(d.data.r.id) || this.shape),
        this.shape,
        0,
        true,
      );
    });
    const hubArc = d3.arc();
    const bands = rings
      .selectAll("path")
      .data(radial ? [...root.children, ...(metric ? titles : [])] : [], (d) =>
        d.depth === 1 ? "s" + d.data[0] : "t" + d.data[0].id,
      );
    const hubs = bands
      .enter()
      .append("path")
      .attr("stroke", "#131821")
      .merge(bands)
      .attr("fill", (d) =>
        d.depth === 1
          ? palette(d.data[0])
          : d3.interpolateRgb(palette(d.data[0].status), "#131821")(0.18),
      )
      .style("pointer-events", "auto");
    const hubLabel = (d) =>
      (d.depth === 1 ? d.data[0] : d.data[0].title) +
      " · " +
      d.value +
      " " +
      unit();
    tip(hubs, hubLabel);
    press(hubs.attr("aria-label", hubLabel), (_, d) => note.text(hubLabel(d)));
    const fading = bands
      .exit()
      .attr("tabindex", -1)
      .style("pointer-events", "none");
    function band(node, d, exit) {
      const innerRadius = radius * (d.depth === 1 ? 0.25 : 0.53);
      const folded = {
        startAngle: d.x0,
        endAngle: d.x1,
        innerRadius,
        outerRadius: innerRadius,
        alpha: 0,
      };
      const to = exit
        ? folded
        : {
            ...folded,
            outerRadius: d.depth === 1 ? radius * 0.53 - 1 : radius * 0.7,
            alpha: 1,
          };
      const interpolate = d3.interpolateObject(node.band || folded, to);
      tracks.push((t) => {
        const k = d3.easeCubicInOut(
          clampPhase(exit ? t * 1.7 : (t - 0.18) / 0.82),
        );
        node.band = interpolate(k);
        node.setAttribute("opacity", node.band.alpha);
        node.setAttribute("d", hubArc(node.band));
      });
    }
    hubs.each(function (d) {
      band(this, d, false);
    });
    fading.each(function (d) {
      band(this, d, true);
    });
    total.text(d3.format(".3~s")(root.value));
    names
      .selectAll("text")
      .data(
        titles.filter(
          (d) =>
            d.bounds[2] - d.bounds[0] > 39 && d.bounds[3] - d.bounds[1] > 18,
        ),
      )
      .join("text")
      .attr("x", (d) => d.bounds[0] + 6)
      .attr("y", (d) => d.bounds[1] + 14)
      .style("fill", "#09111d")
      .style("font-weight", 600)
      .text((d) => {
        const title = metric ? d.data[0].title : d.data.r.title;
        const n = Math.floor((d.bounds[2] - d.bounds[0] - 12) / 7);
        return title.length > n ? title.slice(0, n - 1) + "…" : title;
      });
    tween(s.node(), switching ? 1450 : 1050, (t) => {
      for (const paint of tracks) paint(t);
      total.attr("opacity", radial ? clampPhase((t - 0.65) / 0.35) : 0);
      names.attr("opacity", radial ? 0 : clampPhase((t - 0.78) / 0.22));
      if (t === 1) {
        leaving.remove();
        fading.remove();
      }
    });
  }
  draw();
}

function ratingMap() {
  const radar = card(
    "Score profiles",
    "Tap the diamond for exact scores. Select another title to compare. The fine contours show depth, not additional ratings.",
  );
  const matrix = card(
    "Score pairs",
    "Each dot represents a title or a dated review. Tap a plot to enlarge and inspect overlapping points.",
  );
  const body = radar.append("div"),
    grid = matrix.append("div").attr("class", "pairs");
  const source = control(
    radar.select(".title"),
    "Map records",
    ["Titles · all dates", "Reviews · period"],
    show,
  );
  function show() {
    for (const n of animations.keys())
      if (body.node().contains(n) || grid.node().contains(n)) stopMotion(n);
    body.selectAll("*").remove();
    grid.selectAll("*").remove();
    const records = source.node().selectedIndex
      ? events.filter((e) => e.kind === "Review")
      : rows;
    matrix
      .select("h3")
      .text(source.node().selectedIndex ? "Review pairs" : "Title pairs");
    const points = records.filter((d) => d.axes);
    const label = (d) =>
      d.title +
      (d.date
        ? " · " +
          date(d.date) +
          (d.coverage
            ? " · " + d.coverage
            : d.ch !== null
              ? " · Ch. " + d.ch
              : "")
        : "");
    let first,
      second,
      update = () => {};
    function focus(d) {
      grid.selectAll("circle").classed("chosen", (p) => p === d);
      if (d.axes) {
        first.node().selectedIndex = points.indexOf(d);
        update();
      }
    }
    for (let i = 0; i < 4; i++)
      for (let j = i + 1; j < 4; j++) {
        const subset = records.filter(
          (d) => d.values?.[i] != null && d.values[j] != null,
        );
        const title = categories[i] + " × " + categories[j];
        const tile = grid
          .append("button")
          .attr("class", "pair")
          .property("disabled", !subset.length);
        tile.append("span").text(title);
        if (!subset.length) {
          tile.append("small").text("No ratings");
          continue;
        }
        const domain = () => [
          Math.max(
            0,
            Math.min(
              6,
              Math.floor(d3.min(records, (d) => d3.min(d.values || [])) ?? 0) -
                1,
            ),
          ),
          10,
        ];
        function plot(host, big, collapse) {
          const width = host.node().clientWidth,
            height = big ? Math.min(420, innerHeight * 0.52) : 120;
          const s = host
            .append("svg")
            .attr("width", "100%")
            .attr("height", height)
            .attr("class", "chart");
          const x = d3.scaleLinear(domain(i), [big ? 38 : 18, width - 14]),
            y = d3.scaleLinear(domain(j), [height - 22, 10]);
          const gx = s
            .append("g")
            .attr("transform", "translate(0," + (height - 22) + ")");
          const gy = s
            .append("g")
            .attr("transform", "translate(" + x.range()[0] + ",0)");
          const dots = s
            .append("g")
            .selectAll("circle")
            .data(subset)
            .join("circle")
            .attr("r", big ? 5 : 2.8)
            .attr("fill", "#85afff")
            .attr("opacity", big ? 0.82 : 0.72);
          function paint(X, Y) {
            gx.call(
              d3
                .axisBottom(X)
                .ticks(big ? 7 : 3)
                .tickSize(32 - height)
                .tickPadding(5),
            );
            gy.call(
              d3
                .axisLeft(Y)
                .ticks(big ? 7 : 3)
                .tickSize(x.range()[0] - width + 14)
                .tickPadding(4),
            );
            dots
              .attr("cx", (d) => X(d.values[i]))
              .attr("cy", (d) => Y(d.values[j]))
              .attr("display", (d) =>
                X(d.values[i]) < x.range()[0] ||
                X(d.values[i]) > width - 14 ||
                Y(d.values[j]) < 10 ||
                Y(d.values[j]) > height - 22
                  ? "none"
                  : null,
              );
          }
          paint(x, y);
          if (!big) {
            // Reveal by x position, with the rows offset to keep the six
            // distributions readable as a sequence.
            const nodes = dots.nodes();
            const order = tile.node().parentNode.children.length;
            const phases = nodes.map((n) =>
              fullMotion()
                ? (0.32 * n.cx.baseVal.value) / width + 0.04 * order
                : 0,
            );
            tween(s.node(), 1280, (t) => {
              nodes.forEach((node, index) => {
                const phase = clampPhase((t - phases[index]) / 0.44);
                node.setAttribute("r", 2.8 * d3.easeCubicOut(phase));
                node.setAttribute("opacity", 0.72 * phase);
              });
            });
            return;
          }

          const zoom = d3
            .zoom()
            .scaleExtent([1, 12])
            .translateExtent([
              [0, 0],
              [width, height],
            ])
            .on("zoom", (e) =>
              paint(e.transform.rescaleX(x), e.transform.rescaleY(y)),
            );
          s.call(zoom.duration(motion(300)));
          const caption = host
            .append("div")
            .attr("class", "readout")
            .text(
              "Horizontal · " +
                categories[i] +
                "     /     Vertical · " +
                categories[j],
            );
          const matches = host.append("div").attr("class", "scores");
          function inspect(d) {
            dots.classed("chosen", (p) => p === d);
            caption.text(
              categories[i] +
                " " +
                d.values[i] +
                "   /   " +
                categories[j] +
                " " +
                d.values[j],
            );
            matches
              .selectAll("button")
              .data(
                subset.filter(
                  (p) =>
                    p.values[i] === d.values[i] && p.values[j] === d.values[j],
                ),
              )
              .join("button")
              .text(label)
              .on("click", (_, p) => {
                focus(p);
                collapse();
              });
          }
          press(dots.attr("aria-label", label), (_, d) => inspect(d));
          dots.on("pointerenter", (_, d) => inspect(d));
          s.on("click.nearest", (e) => {
            if (e.target.tagName === "circle") return;
            const [a, b] = d3.pointer(e, s.node());
            const near = d3.least(
              [...dots.nodes()].filter((n) => !n.hasAttribute("display")),
              (n) => Math.hypot(a - n.cx.baseVal.value, b - n.cy.baseVal.value),
            );
            if (near) inspect(near.__data__);
          });
          inspect(
            subset.find((d) => d === points[first?.node().selectedIndex]) ||
              subset[0],
          );
        }
        plot(tile, false);
        tile.on("click", () => {
          const dialog = select("#zoom"),
            panel = dialog.node();
          const from = tile.node().getBoundingClientRect();
          panel.style.transform = panel.style.opacity = "";
          dialog.selectAll("*").remove();
          const head = dialog.append("div").attr("class", "title");
          head.append("h3").text(title);
          head.append("button").text("Close").on("click", collapse);
          panel.showModal();
          plot(dialog.append("div"), true, collapse);
          panel.scrollTop = 0;
          const to = panel.getBoundingClientRect();
          // The dialog moves from the tile's actual position, including
          // when the dashboard is embedded or scrolled.
          const dx = from.left + from.width / 2 - to.left - to.width / 2;
          const dy = from.top + from.height / 2 - to.top - to.height / 2;
          let progress = 0,
            closing = false;
          function position(k) {
            progress = k;
            const f = 1 - k;
            panel.style.transform =
              f && fullMotion()
                ? "translate(" +
                  dx * f +
                  "px," +
                  dy * f +
                  "px) scale(" +
                  (k + (f * from.width) / to.width) +
                  "," +
                  (k + (f * from.height) / to.height) +
                  ")"
                : "";
            panel.style.opacity = f ? String(0.08 + 0.92 * k) : "";
          }
          function collapse() {
            if (closing) return;
            closing = true;
            const current = progress;
            tween(panel, 420, (t) => {
              position(current * (1 - d3.easeCubicInOut(t)));
              if (t === 1) panel.close();
            });
          }
          panel.oncancel = (e) => {
            e.preventDefault();
            collapse();
          };
          tween(panel, 650, (t) => position(d3.easeCubicInOut(t)));
        });
      }
    if (!points.length) {
      body
        .append("p")
        .attr("class", "empty")
        .text("Rate all four categories to see a profile.");
      return;
    }
    const menus = body.append("div").attr("class", "profiles");
    first = control(menus, "First profile", points.map(label), () => update());
    second = control(
      menus,
      "Compare with",
      ["＋ Compare", ...points.map(label)],
      () => update(),
    );
    const [s, w, h] = svg(body, 256),
      r = Math.min(99, (w - 105) / 2);
    const g = s
      .append("g")
      .attr("transform", "translate(" + w / 2 + "," + h / 2 + ")");
    const coords = (a, k = 1) => [
      [0, (-a[0] * r * k) / 10],
      [(a[1] * r * k) / 10, 0],
      [0, (a[2] * r * k) / 10],
      [(-a[3] * r * k) / 10, 0],
    ];
    const line = d3.line().curve(d3.curveLinearClosed);
    const full = [10, 10, 10, 10];
    for (let i = 1; i <= 5; i++)
      g.append("path")
        .attr("d", line(coords(full, i / 5)))
        .attr("fill", "none")
        .attr("stroke", "#344052");
    coords(full).forEach(([x, y], i) => {
      g.append("line").attr("stroke", "#344052").attr("x2", x).attr("y2", y);
      g.append("text")
        .attr("x", x + Math.sign(x) * 8)
        .attr("y", y + Math.sign(y) * 16)
        .attr("dy", ".35em")
        .attr("text-anchor", x > 0 ? "start" : x < 0 ? "end" : "middle")
        .text(categories[i]);
    });
    const context = g.append("g");
    const layers = [colors[0], colors[1]].map((c, i) => {
      const gradient = s
        .append("defs")
        .append("radialGradient")
        .attr("id", "depth" + i);
      gradient
        .append("stop")
        .attr("offset", "0%")
        .attr("stop-color", c)
        .attr("stop-opacity", 0.025);
      gradient
        .append("stop")
        .attr("offset", "100%")
        .attr("stop-color", c)
        .attr("stop-opacity", 0.26);
      const layer = g.append("g").attr("stroke", c).attr("display", "none");
      const mesh = layer
        .selectAll("path")
        .data(d3.range(1, 21))
        .join("path")
        .attr("fill", (v) => (v === 20 ? "url(#depth" + i + ")" : "none"))
        .attr("stroke-width", (v) => (v === 20 ? 2 : 0.8))
        .attr("stroke-opacity", (v) => (v === 20 ? 1 : 0.12 + v * 0.024));
      const dots = layer
        .selectAll("circle")
        .data(categories)
        .join("circle")
        .attr("r", i ? 4 : 5)
        .attr("fill", c)
        .attr("stroke", "#151b27");
      return { layer, mesh, dots };
    });
    body.style("position", "relative");
    const details = body
      .append("div")
      .attr("class", "values")
      .attr("hidden", true);
    const others = body
      .append("button")
      .attr("class", "others")
      .attr("aria-pressed", false)
      .text("Other profiles")
      .on("click", () => {
        const show = others.attr("aria-pressed") !== "true";
        others.attr("aria-pressed", show);
        context
          .selectAll("path")
          .data(show ? points.slice(0, 100) : [])
          .join("path")
          .attr("d", (d) => line(coords(d.axes)))
          .attr("stroke", "#b7c6eb")
          .attr("opacity", 0.12)
          .attr("fill", "none");
      });
    press(s.attr("aria-label", "Show or hide exact scores"), () =>
      details.property("hidden", !details.property("hidden")),
    );
    update = () => {
      const a = points[first.node().selectedIndex],
        b = points[second.node().selectedIndex - 1];
      details.property("hidden", true);
      details.selectAll("*").remove();
      const cells = details.selectAll("div").data(categories).join("div");
      cells.append("span").text((n) => n);
      cells.append("b").text((_, i) => a.axes[i]);
      if (b) {
        cells.append("b").text((_, i) => b.axes[i]);
        cells
          .append("small")
          .text((_, i) => "Δ " + d3.format("+.2~f")(a.axes[i] - b.axes[i]));
      }
      grid
        .selectAll("circle")
        .classed("chosen", (p) => p === a)
        .classed("compared", (p) => p === b);
      [a, b].forEach((p, index) => {
        const { layer, mesh, dots } = layers[index];
        const node = layer.node();
        if (node.profile === p) return;
        node.profile = p;
        layer.attr("display", null);
        const target = p ? p.axes : [0, 0, 0, 0];
        const paths = mesh.nodes(),
          markers = dots.nodes();
        // Keep the current vertex positions on the elements so a second
        // selection can take over at any point in the unfolding mesh.
        const contours = paths.map((path, n) => {
          const v = (n + 1) / paths.length;
          const end = coords(
            target.map((score, k) => score * Math.pow(v, k % 2 ? 0.76 : 1.32)),
          );
          return d3.interpolateArray(
            path.vertices || coords([0, 0, 0, 0]),
            end,
          );
        });
        tween(node, p ? 1120 : 720, (t) => {
          contours.forEach((interp, n) => {
            const path = paths[n],
              fraction = n / (paths.length - 1);
            const delay = fullMotion()
              ? 0.29 * (p ? fraction : 1 - fraction)
              : 0;
            const k = d3.easeCubicInOut(clampPhase((t - delay) / 0.71));
            path.vertices = interp(k);
            path.setAttribute("d", line(path.vertices));
          });
          const vertices = paths.at(-1).vertices;
          markers.forEach((dot, i) => {
            dot.setAttribute("cx", vertices[i][0]);
            dot.setAttribute("cy", vertices[i][1]);
          });
          if (!p && t === 1) layer.attr("display", "none");
        });
      });
    };
    update();
  }
  show();
}
