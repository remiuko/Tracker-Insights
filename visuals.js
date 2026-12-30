const motion = (ms) =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms;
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
    const deeper = path.length > genreFilter.length;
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
    const duration = motion(640);
    const anchor = old.find((d) => d.key === JSON.stringify(path));
    const join = arcs.selectAll("path").data(sectors, (d) => d.key);
    join
      .exit()
      .interrupt()
      .style("pointer-events", "none")
      .transition()
      .duration(duration * 0.6)
      .attr("opacity", 0)
      .remove();
    const active = join
      .enter()
      .append("path")
      .each(function (d) {
        const a = anchor ? (anchor.a + anchor.b) / 2 : (d.a + d.b) / 2;
        this.shape = { a, b: a, r: deeper ? hub : R, R: deeper ? hub : R };
      })
      .merge(join)
      .interrupt()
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
    active
      .transition()
      .duration(duration)
      .attr("opacity", (d) => 1 - d.level * 0.16)
      .attrTween("d", function (d) {
        const { a, b, r, R } = d,
          interp = d3.interpolate(this.shape, { a, b, r, R });
        return (t) => arc((this.shape = interp(t)));
      });
    labels.selectAll("*").remove();
    labels
      .selectAll("text")
      .data(sectors.filter((d) => (d.b - d.a) * d.r > 14))
      .join("text")
      .attr("transform", (d) => {
        const angle = ((d.a + d.b) * 90) / Math.PI - 90;
        return (
          "rotate(" +
          angle +
          ") translate(" +
          (d.r + d.R) / 2 +
          ",0) rotate(" +
          (angle > 90 ? 180 : 0) +
          ")"
        );
      })
      .attr("text-anchor", "middle")
      .attr("dy", ".34em")
      .style("fill", "#09111d")
      .style("font-size", "10px")
      .text((d) =>
        d.name.length > (d.R - d.r) / 6
          ? d.name.slice(0, Math.floor((d.R - d.r) / 6) - 1) + "…"
          : d.name,
      )
      .attr("opacity", 0)
      .transition()
      .delay(duration * 0.65)
      .duration(duration * 0.35)
      .attr("opacity", 1);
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
      animate();
    });
  const box = el.append("div");
  const palette = d3.scaleOrdinal(
    ["Reading", "Completed", "Dropped", "Backlog", "On hold", "Unknown"],
    colors,
  );
  let animate = () => {};
  function draw() {
    box.selectAll("*").remove();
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
    if (!data.length) return empty(box);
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
    const [s, w, h] = svg(box, Math.min(356, el.node().clientWidth - 22));
    const radius = Math.min(w, h) / 2 - 3;
    d3.treemap().size([w, h]).paddingInner(2)(root);
    const tiles = root.leaves();
    const titles = metric
      ? root.descendants().filter((d) => d.depth === 2)
      : tiles;
    for (const d of titles) d.bounds = [d.x0, d.y0, d.x1, d.y1];
    for (const d of tiles) d.rect = [d.x0, d.y0, d.x1, d.y1];
    d3.partition().size([2 * Math.PI, 3])(root);
    // Match perimeter points along corresponding edges to morph each individual tile.
    function polygon(d, t) {
      const [x, y, X, Y] = d.rect,
        pts = [];
      for (const outer of [false, true]) {
        for (let i = 0; i <= 24; i++) {
          const f = outer ? 1 - i / 24 : i / 24,
            theta = d.x0 + (d.x1 - d.x0) * f;
          const r = radius * (outer ? 1 : metric ? 0.7 : 0.53);
          pts.push([
            (x + (X - x) * f) * (1 - t) + (w / 2 + Math.sin(theta) * r) * t,
            (outer ? Y : y) * (1 - t) + (h / 2 - Math.cos(theta) * r) * t,
          ]);
        }
      }
      return "M" + pts.join("L") + "Z";
    }
    const label = (d) =>
      d.data.r.title +
      (d.data.period ? " · " + d.data.period : "") +
      " · " +
      d.data.r.status +
      " · " +
      d.value +
      " " +
      ["chapters", "logged days", "reviews"][metric];
    const note = box
      .append("p")
      .attr("class", "readout")
      .attr("aria-live", "polite")
      .text(
        d3.format(",.2~f")(root.value) +
          " " +
          ["chapters", "title-days", "reviews"][metric] +
          " · " +
          titles.length +
          " titles",
      );
    const paths = s
      .append("g")
      .selectAll("path")
      .data(tiles)
      .join("path")
      .attr("stroke", "#101622")
      .attr("stroke-width", 0.9)
      .attr("fill", (d) =>
        d3.interpolateRgb(
          palette(d.data.r.status),
          "#131821",
        )(
          0.08 +
            (0.34 * d.parent.children.indexOf(d)) / d.parent.children.length,
        ),
      )
      .attr("aria-label", label);
    tip(paths, label);
    press(paths, (_, d) => note.text(label(d)));
    const inner = s
      .append("g")
      .attr("transform", "translate(" + w / 2 + "," + h / 2 + ")");
    const hubs = inner
      .selectAll("path")
      .data(root.children)
      .join("path")
      .attr(
        "d",
        d3
          .arc()
          .startAngle((d) => d.x0)
          .endAngle((d) => d.x1)
          .innerRadius(radius * 0.25)
          .outerRadius(radius * 0.53 - 1),
      )
      .attr("fill", (d) => palette(d.data[0]))
      .attr("stroke", "#131821");
    tip(hubs, (d) => d.data[0] + " · " + d.value);
    inner
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", ".32em")
      .text(d3.format(".3~s")(root.value));
    if (metric) {
      const middle = inner
        .selectAll(".monthGroup")
        .data(titles)
        .join("path")
        .attr("class", "monthGroup")
        .attr(
          "d",
          d3
            .arc()
            .startAngle((d) => d.x0)
            .endAngle((d) => d.x1)
            .innerRadius(radius * 0.53)
            .outerRadius(radius * 0.7),
        )
        .attr("fill", (d) =>
          d3.interpolateRgb(palette(d.data[0].status), "#131821")(0.18),
        )
        .attr("stroke", "#131821");
      tip(middle, (d) => d.data[0].title + " · " + d.value);
      press(middle, (_, d) => note.text(d.data[0].title + " · " + d.value));
    }
    const names = s
      .append("g")
      .style("pointer-events", "none")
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
    box
      .append("div")
      .attr("class", "legend")
      .selectAll("span")
      .data(root.children)
      .join("span")
      .style("--c", (d) => palette(d.data[0]))
      .text((d) => d.data[0] + " · " + d3.format(".0%")(d.value / root.value));
    let moment = +radial;
    function paint(t) {
      moment = t;
      paths.attr("d", (d) => polygon(d, t));
      names.attr("opacity", Math.max(0, 1 - t * 6));
      inner
        .attr("opacity", t)
        .style("pointer-events", t === 1 ? "auto" : "none");
    }
    paint(moment);
    animate = () => {
      const interp = d3.interpolateNumber(moment, +radial);
      s.interrupt()
        .transition()
        .duration(motion(940))
        .ease(d3.easeCubicInOut)
        .tween("layout", () => (t) => paint(interp(t)));
    };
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
        function plot(host, big) {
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
          if (!big) return;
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
          s.call(zoom);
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
                $("#zoom").close();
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
          const dialog = select("#zoom");
          dialog.selectAll("*").remove();
          const head = dialog.append("div").attr("class", "title");
          head.append("h3").text(title);
          head
            .append("button")
            .text("Close")
            .on("click", () => dialog.node().close());
          dialog.node().showModal();
          plot(dialog.append("div"), true);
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
      const layer = g.append("g").attr("stroke", c);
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
        layer.attr("display", p ? null : "none");
        if (!p) return;
        // Stagger the interior contour spacing by axis, preserving the measured perimeter.
        mesh
          .transition()
          .duration(motion(520))
          .attr("d", (v) =>
            line(
              coords(
                p.axes.map((n, k) => n * Math.pow(v / 20, k % 2 ? 0.76 : 1.32)),
              ),
            ),
          );
        const xy = coords(p.axes);
        dots
          .transition()
          .duration(motion(520))
          .attr("cx", (_, k) => xy[k][0])
          .attr("cy", (_, k) => xy[k][1]);
      });
    };
    update();
  }
  show();
}
