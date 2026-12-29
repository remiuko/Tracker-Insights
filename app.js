const $ = (s) => document.querySelector(s),
  select = d3.select;
const colors = [
  "#65e1ce",
  "#b09afa",
  "#ff967f",
  "#f0cb70",
  "#76baff",
  "#eb95c6",
  "#97c47a",
  "#acb5c7",
];
const date = d3.timeFormat("%d %b %Y"),
  month = d3.timeFormat("%b %Y");
const embedded = parent !== window && location.search.includes("embed=1");
let personal = null,
  example = null;
let rows = [],
  duels = [],
  demo = !embedded,
  tab = 0,
  period = 12,
  frame,
  events,
  start,
  end,
  months,
  genreFilter = null;
const fmt = (n) => (n == null ? "—" : n.toFixed(2));
function stat(label, value, note) {
  const el = select("#stats").append("section").text(label);
  el.append("b").text(value);
  el.append("small").text(note);
}
function card(name, note, wide = false) {
  const el = select("#charts").append("section").classed("wide", wide);
  const head = el.append("div").attr("class", "title").append("div");
  head.append("h3").text(name);
  head.append("p").text(note);
  return el;
}
function empty(el) {
  el.append("p")
    .attr("class", "empty")
    .text("No matching records. Try a wider range or import more entries.");
}
function svg(el, height = 230) {
  const s = el
    .append("svg")
    .attr("class", "chart")
    .attr("height", height)
    .attr("role", "img")
    .attr(
      "aria-label",
      el.node().closest("section").querySelector("h3").textContent,
    );
  return [s, s.node().clientWidth, height];
}
function tip(nodes, label) {
  nodes
    .on("pointerenter pointermove pointerdown", (e, d) => {
      const t = $("#tip");
      t.textContent = label(d);
      t.hidden = false;
      t.style.left =
        Math.max(4, Math.min(innerWidth - t.offsetWidth - 6, e.clientX + 12)) +
        "px";
      t.style.top = Math.max(4, e.clientY - t.offsetHeight - 12) + "px";
    })
    .on("pointerleave pointercancel", hide);
}
function hide() {
  $("#tip").hidden = true;
}
window.addEventListener("scroll", hide, true);
document.addEventListener("pointerdown", hide, true);
function axes(s, x, y, format) {
  const [l, r] = x.range(),
    b = y.range()[0];
  s.append("g")
    .attr("transform", "translate(" + l + ",0)")
    .call(
      d3
        .axisLeft(y)
        .ticks(5, format)
        .tickSize(l - r)
        .tickPadding(9),
    );
  const axis = d3
    .axisBottom(x)
    .ticks(Math.max(2, Math.floor((r - l) / 74)))
    .tickSize(0)
    .tickPadding(10);
  if (x.domain()[0] instanceof Date) {
    const step = Math.ceil(
      months.length / Math.max(1, Math.floor((r - l) / 60)),
    );
    axis
      .tickValues(months.filter((_, i) => i % step === 0))
      .tickFormat(d3.timeFormat(months.length > 12 ? "%b ’%y" : "%b"));
  }
  s.append("g")
    .attr("transform", "translate(0," + b + ")")
    .call(axis);
}
function legend(el, names) {
  el.append("div")
    .attr("class", "legend")
    .selectAll("span")
    .data(names)
    .join("span")
    .style("--c", (_, i) => colors[i])
    .text((d) => d);
}
function progress() {
  const el = card(
    "Chapter progress",
    "Highest recorded chapters by title. Lines connect recorded checkpoints only.",
    true,
  );
  const groups = Array.from(
    d3
      .group(
        events.filter((e) => e.ch !== null && !e.coverage),
        (e) => e.id,
      )
      .values(),
  )
    .sort((a, b) => d3.max(b, (e) => e.ch) - d3.max(a, (e) => e.ch))
    .slice(0, 5);
  if (!groups.length) return empty(el);
  const [s, w, h] = svg(el, 285),
    compact = w < 570;
  const x = d3.scaleTime([start, end], [40, w - (compact ? 15 : 188)]),
    y = d3
      .scaleLinear([0, d3.max(groups.flat(), (e) => e.ch) || 1], [h - 32, 14])
      .nice();
  axes(s, x, y);
  const clip = s
    .append("clipPath")
    .attr("id", "reveal")
    .append("rect")
    .attr("height", h);
  const line = d3
    .line()
    .x((d) => x(d.date))
    .y((d) => y(d.ch));
  const layer = s.append("g").attr("clip-path", "url(#reveal)");
  const series = groups.map((list, i) => {
    const c = colors[i];
    layer
      .append("path")
      .attr("d", line(list))
      .attr("fill", "none")
      .attr("stroke", c)
      .attr("stroke-width", 2.2);
    const dots = layer
      .append("g")
      .selectAll("circle")
      .data(list)
      .join("circle")
      .attr("cx", (d) => x(d.date))
      .attr("cy", (d) => y(d.ch))
      .attr("r", list.length > 100 ? 1.5 : 3)
      .attr("fill", c)
      .attr("stroke", "#131821")
      .attr("stroke-width", 0.8);
    tip(
      dots,
      (d) => d.title + " · Ch. " + d.ch + "\n" + date(d.date) + " · " + d.kind,
    );
    const head = s.append("g").attr("pointer-events", "none");
    head.append("circle").attr("r", 4).attr("fill", c);
    if (!compact) head.append("line").attr("stroke", c).attr("opacity", 0.38);
    if (!compact)
      head.append("text").attr("class", "tag").style("fill", c).attr("x", 10);
    return { list, head };
  });
  if (compact)
    legend(
      el,
      groups.map((a) => a[0].title),
    );
  const player = el.append("div").attr("class", "player");
  const play = player.append("button").text("▷  Play");
  const slider = player
    .append("input")
    .attr("type", "range")
    .attr("min", 0)
    .attr("max", 1000)
    .attr("aria-label", "Replay progress");
  const out = player.append("output");
  function draw(v) {
    const t = +start + ((end - start - 1) * v) / 1000;
    slider.property("value", v);
    out.text(month(new Date(t)));
    clip.attr("width", x(t) + 4);
    const labels = [];
    for (const { list, head } of series) {
      const j = d3.bisector((d) => +d.date).right(list, t),
        a = list[j - 1],
        b = list[j];
      head.attr("display", a ? null : "none");
      if (!a) continue;
      const chapter = b
        ? a.ch + ((b.ch - a.ch) * (t - a.date)) / (b.date - a.date)
        : a.ch;
      const yy = y(chapter);
      head.attr("transform", "translate(" + x(b ? t : a.date) + "," + yy + ")");
      if (!compact)
        labels.push({
          yy,
          head,
          dx: x(t) - x(b ? t : a.date),
          text: head
            .select("text")
            .text(
              (a.title.length > 18 ? a.title.slice(0, 16) + "…" : a.title) +
                " · " +
                (b ? +chapter.toFixed(1) : chapter),
            ),
        });
    }
    let last = 0;
    labels
      .sort((a, b) => a.yy - b.yy)
      .forEach(({ text, yy, head, dx }, i) => {
        last = Math.min(
          h - 30 - 18 * (labels.length - i - 1),
          Math.max(yy, last + 18),
        );
        head
          .select("line")
          .attr("x2", dx + 7)
          .attr("y2", last - yy);
        text.attr("x", dx + 12).attr("y", last - yy + 4);
        if (text.node().getComputedTextLength() > 170)
          text.attr("textLength", 170).attr("lengthAdjust", "spacingAndGlyphs");
      });
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = null;
    play.text("▷  Play");
  }
  slider.on("input", () => {
    stop();
    draw(+slider.property("value"));
  });
  play.on("click", () => {
    if (frame) return stop();
    const offset = performance.now() - 8 * (+slider.property("value") % 1000);
    play.text("Ⅱ  Pause");
    function tick(now) {
      const v = Math.min(1000, Math.max(0, (now - offset) / 8));
      draw(v);
      if (v < 1000) frame = requestAnimationFrame(tick);
      else stop();
    }
    frame = requestAnimationFrame(tick);
  });
  draw(1000);
}
function calendar() {
  const el = card(
    "Activity calendar",
    "Daily reviews, journal entries and progress updates.",
  );
  if (!events.length) return empty(el);
  const counts = d3.rollup(
    events,
    (a) => a.length,
    (e) => +d3.timeDay(e.date),
  );
  const first = d3.timeSunday(start),
    weeks = d3.timeWeeks(first, end);
  const box = el.append("div").style("overflow-x", "auto");
  const step = Math.min(
    27,
    Math.max(10, (box.node().clientWidth - 33) / weeks.length),
  );
  const s = box
    .append("svg")
    .attr("width", 33 + weeks.length * step)
    .attr("height", 30 + 7 * step);
  const shade = d3
    .scaleSequential(["#386f77", "#6debd0"])
    .domain([1, d3.max(counts.values()) || 1]);
  const days = s
    .selectAll("rect")
    .data(d3.timeDays(start, end))
    .join("rect")
    .attr("x", (d) => 32 + step * d3.timeWeek.count(first, d))
    .attr("y", (d) => 25 + step * d.getDay())
    .attr("width", step - 2)
    .attr("height", step - 2)
    .attr("rx", 2)
    .attr("fill", (d) => (counts.has(+d) ? shade(counts.get(+d)) : "#222c3a"));
  tip(days, (d) => date(d) + " · " + (counts.get(+d) || 0) + " records");
  function label(x, y, t) {
    s.append("text")
      .attr("x", x)
      .attr("y", y)
      .attr("fill", "#a0a9ba")
      .attr("font-size", 11)
      .text(t);
  }
  months.forEach((d) =>
    label(32 + step * d3.timeWeek.count(first, d), 15, d3.timeFormat("%b")(d)),
  );
  ["Mon", "Wed", "Fri"].forEach((t, i) =>
    label(0, 28 + step * (1.5 + i * 2), t),
  );
  el.append("p").text(
    "Brighter days have more records. Blank days have none logged.",
  );
}
function mix() {
  const el = card(
    "Genre mix",
    "Share of monthly records by first listed genre.",
  );
  if (!events.length) return empty(el);
  const names = d3
    .rollups(
      events,
      (a) => a.length,
      (d) => d.genre,
    )
    .sort((a, b) => b[1] - a[1])
    .map((a) => a[0]);
  const keys = names.slice(0, 5);
  if (names.length > 5) keys.push("Other genres");
  const byMonth = d3.group(events, (d) => +d3.timeMonth(d.date));
  const series = months.map((t) => {
    const list = byMonth.get(+t) || [];
    return {
      t,
      n: list.length,
      counts: d3.rollup(
        list,
        (a) => a.length,
        (e) => Math.min(5, names.indexOf(e.genre)),
      ),
    };
  });
  const [s, w, h] = svg(el, 157),
    x = d3.scaleTime([start, end], [43, w - 10]),
    y = d3.scaleLinear([0, 1], [h - 29, 10]);
  axes(s, x, y, ".0%");
  const stack = d3
    .stack()
    .keys(d3.range(keys.length))
    .value((d, k) => d.counts.get(k) || 0)
    .offset(d3.stackOffsetExpand)(series);
  stack.forEach((layer, i) => {
    const area = d3
      .area()
      .defined((d) => d.data.n)
      .x((d) => x(d.data.t))
      .y0((d) => y(d[0]))
      .y1((d) => y(d[1]))
      .curve(d3.curveStepAfter);
    const spans = layer.flatMap((d) => [
      d,
      Object.assign([...d], {
        data: { ...d.data, t: new Date(+d3.timeMonth.offset(d.data.t, 1) - 1) },
      }),
    ]);
    s.append("path")
      .attr("fill", colors[i])
      .attr("opacity", 0.85)
      .attr("d", area(spans));
  });
  tip(
    s
      .selectAll("rect")
      .data(series)
      .join("rect")
      .attr("x", (d) => x(d.t))
      .attr("width", (d) => x(d3.timeMonth.offset(d.t, 1)) - x(d.t))
      .attr("height", h - 29)
      .attr("fill", "transparent"),
    (d) =>
      month(d.t) +
      "\n" +
      keys.map((k, i) => k + " · " + (d.counts.get(i) || 0)).join("\n"),
  );
  legend(el, keys);
}
function ratings() {
  ratingMap();
  const rated = events.filter((e) => e.rating !== null);
  stat("Scored reviews", rated.length, "In selected period");
  stat("Average score", fmt(d3.mean(rated, (e) => e.rating)), "Per review");
  stat(
    "Titles scored",
    new Set(rated.map((e) => e.id)).size,
    "With dated reviews",
  );
  const changes = Array.from(d3.group(rated, (e) => e.id).values())
    .filter((a) => a.length > 1)
    .map((a) => ({ title: a[0].title, delta: a.at(-1).rating - a[0].rating }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  stat(
    "Largest shift",
    changes.length ? d3.format("+.2f")(changes[0].delta) : "—",
    changes[0]?.title || "Needs repeat reviews",
  );
  const el = card(
    "Monthly scores",
    "Mean review score and low–high range. Gaps indicate missing scores.",
  );
  const scatter = card(
    "Score by chapter",
    "Each dot is a scored review with a chapter number.",
  );
  if (!rated.length) {
    empty(el);
    return empty(scatter);
  }
  const grouped = d3.group(rated, (e) => +d3.timeMonth(e.date));
  const data = months.map((t) => {
    const scores = (grouped.get(+t) || []).map((e) => e.rating);
    return {
      t,
      low: d3.min(scores),
      high: d3.max(scores),
      mean: d3.mean(scores),
      n: scores.length,
    };
  });
  const [s, w, h] = svg(el),
    x = d3.scaleTime([start, end], [32, w - 15]),
    y = d3.scaleLinear([0, 10], [h - 30, 8]);
  axes(s, x, y);
  const mid = (d) => x((+d.t + +d3.timeMonth.offset(d.t, 1)) / 2);
  s.append("path")
    .attr("fill", colors[0])
    .attr("opacity", 0.15)
    .attr(
      "d",
      d3
        .area()
        .defined((d) => d.n)
        .x(mid)
        .y0(y(0))
        .y1((d) => y(d.mean))(data),
    );
  s.append("path")
    .attr("fill", "none")
    .attr("stroke", colors[0])
    .attr("stroke-width", 2)
    .attr(
      "d",
      d3
        .line()
        .defined((d) => d.n)
        .x(mid)
        .y((d) => y(d.mean))(data),
    );
  const points = s
    .selectAll(".month")
    .data(data.filter((d) => d.n))
    .join("g")
    .attr("transform", (d) => "translate(" + mid(d) + ",0)");
  points
    .append("line")
    .attr("stroke", colors[1])
    .attr("stroke-width", 3)
    .attr("y1", (d) => y(d.low))
    .attr("y2", (d) => y(d.high));
  points
    .append("circle")
    .attr("r", 5)
    .attr("cy", (d) => y(d.mean))
    .attr("fill", colors[0]);
  tip(
    points,
    (d) =>
      month(d.t) +
      " · " +
      d.n +
      " reviews\nMean " +
      fmt(d.mean) +
      " · " +
      fmt(d.low) +
      "–" +
      fmt(d.high),
  );
  legend(el, ["Mean", "Range"]);
  const list = rated.filter((d) => d.ch !== null);
  if (!list.length) return empty(scatter);
  const [plot, width] = svg(scatter),
    max = d3.max(list, (d) => d.ch) || 1;
  const player = scatter
    .append("div")
    .attr("class", "player")
    .text("Up to chapter");
  const range = player
    .append("input")
    .attr("type", "range")
    .attr("aria-label", "Maximum chapter")
    .attr("min", 0)
    .attr("max", Math.ceil(max))
    .property("value", Math.ceil(max));
  const output = player.append("output");
  function update() {
    const limit = +range.property("value");
    output.text(limit);
    plot.selectAll("*").remove();
    const axis = d3.scaleLinear([0, limit || 1], [32, width - 16]);
    axes(plot, axis, y);
    tip(
      plot
        .selectAll("circle")
        .data(list.filter((d) => d.ch <= limit))
        .join("circle")
        .attr("r", 4)
        .attr("fill", colors[4])
        .attr("opacity", 0.7)
        .attr("cx", (d) => axis(d.ch))
        .attr("cy", (d) => y(d.rating)),
      (d) =>
        d.title +
        " · Ch. " +
        d.ch +
        "\n" +
        date(d.date) +
        " · " +
        fmt(d.rating),
    );
  }
  range.on("input", update);
  update();
}
function taste() {
  const grouped = d3
    .groups(rows, (r) => r.genre)
    .sort((a, b) => b[1].length - a[1].length);
  stat("Titles", rows.length, "Entire library");
  stat("Primary genres", grouped.length, "First listed genre");
  stat(
    "Average score",
    fmt(d3.mean(rows, (r) => r.rating)),
    "Rated titles only",
  );
  stat("Largest group", grouped[0]?.[1].length || 0, grouped[0]?.[0] || "—");
  const el = card(
    "Taste wheel",
    "Choose a genre to explore its titles. Each outer segment is one title.",
  );
  if (!rows.length) return empty(el);
  const list = card("Library", "Current title scores out of 10");
  const pick = surprise(rows);
  card(
    "Unexpected favourite",
    pick
      ? pick.title +
          " scored " +
          fmt(pick.rating) +
          ", " +
          fmt(pick.diff) +
          " points above your other " +
          pick.others +
          " rated titles in " +
          pick.genre +
          " on average."
      : "No title stands out by half a point or more against at least three other rated titles in the same primary genre.",
    true,
  );
  const [s, w] = svg(el, 320),
    g = s.append("g").attr("transform", "translate(" + w / 2 + ",160)");
  const radius = Math.min(w / 2, 154);
  const root = d3
    .hierarchy({
      children: grouped.map(([genre, children]) => ({ genre, children })),
    })
    .count();
  d3.partition().size([2 * Math.PI, 3])(root);
  const arc = d3
    .arc()
    .startAngle((d) => d.x0)
    .endAngle((d) => d.x1)
    .padAngle(0.007)
    .innerRadius((d) => radius * (d.depth === 1 ? 0.42 : 0.77))
    .outerRadius((d) => radius * (d.depth === 1 ? 0.75 : 1));
  const paths = g
    .selectAll("path")
    .data(root.descendants().slice(1))
    .join("path")
    .attr("d", arc)
    .attr(
      "fill",
      (d) =>
        colors[grouped.findIndex((a) => a[0] === d.data.genre) % colors.length],
    )
    .style("cursor", "pointer")
    .on("click", (_, d) => show(d.data.genre));
  tip(paths, (d) => d.data.title || d.data.genre + " · " + d.value + " titles");
  const count = g
    .append("text")
    .attr("text-anchor", "middle")
    .attr("y", 6)
    .style("font-size", 22)
    .style("fill", "white");
  const menu = list
    .select(".title")
    .append("select")
    .attr("aria-label", "Genre");
  menu
    .selectAll("option")
    .data(["All genres", ...grouped.map((d) => d[0])])
    .join("option")
    .text((d) => d);
  menu.on("change", () => show(grouped[menu.node().selectedIndex - 1]?.[0]));
  const body = list.append("div").attr("class", "scores");
  function show(name) {
    genreFilter = name;
    menu.node().selectedIndex = grouped.findIndex((a) => a[0] === name) + 1;
    paths.attr("opacity", (d) =>
      name && d.data.genre !== name ? 0.13 : d.depth === 1 ? 1 : 0.65,
    );
    const items = rows
      .filter((d) => !name || d.genre === name)
      .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
    count.text(items.length);
    body.selectAll("*").remove();
    body.node().scrollTop = 0;
    for (const item of items) {
      const row = body.append("div");
      row.append("span").text(item.title);
      row.append("strong").text(fmt(item.rating));
    }
  }
  show(genreFilter);
  legend(
    el,
    grouped.map((d) => d[0]),
  );
}
function render() {
  cancelAnimationFrame(frame);
  frame = null;
  hide();
  $("#stats").replaceChildren();
  $("#charts").replaceChildren();
  $(".ranges").hidden = tab === 2;
  $("h2").textContent = [
    "Reading trends",
    "Review ratings",
    "Reading taste",
    "Reading replay",
  ][tab];
  const all = rows.flatMap((d) => d.events).sort((a, b) => a.date - b.date);
  const dates = all.map((e) => e.date);
  if (tab === 3) for (const [t] of duels) dates.push(new Date(t));
  end = d3.timeMonth.offset(d3.timeMonth(d3.max(dates) || new Date()), 1);
  start = period
    ? d3.timeMonth.offset(end, -period)
    : d3.timeMonth(d3.min(dates) || new Date());
  months = d3.timeMonths(start, end);
  events = all.filter((e) => e.date >= start);
  $("#source").textContent =
    (demo ? "Sample data" : embedded ? "Clean Tracker" : "Local library") +
    " · " +
    (tab === 2 || !dates.length
      ? rows.length + (rows.length === 1 ? " title" : " titles")
      : month(start) + " – " + month(months.at(-1)));
  $("#sample").setAttribute("aria-pressed", demo);
  $("#personal").setAttribute("aria-pressed", !demo);
  $("#sample-note").hidden = !demo;
  if (tab === 2) return taste();
  if (tab === 3) return replay();
  const info = patterns(
    all,
    start,
    end,
    d3.timeMonth.offset(start, -months.length),
    new Date((+start + +end) / 2),
  );
  if (tab === 1) {
    ratings();
    const v = info.swing;
    card(
      "Rating volatility",
      v
        ? v.title +
            " had the largest average change between consecutive scores, " +
            fmt(v.value) +
            " points across " +
            v.n +
            " reviews. Only titles with three or more scored reviews qualify."
        : "Score the same title at least three times to compare changes between reviews.",
      true,
    );
    return;
  }
  stat(
    "Active titles",
    new Set(events.map((d) => d.id)).size,
    "Of " + rows.length + " titles",
  );
  stat(
    "Days logged",
    new Set(events.map((d) => +d3.timeDay(d.date))).size,
    "With dated records",
  );
  stat(
    "Reviews",
    events.filter((d) => d.kind === "Review").length,
    "Dated entries",
  );
  stat(
    "Journal entries",
    events.filter((d) => d.kind === "Journal").length,
    "Dated entries",
  );
  progress();
  calendar();
  mix();
  const shift = info.shift;
  if (period)
    card(
      "Reading momentum",
      info.prior
        ? info.days +
            " days logged this period versus " +
            info.prior +
            " in the previous " +
            period +
            " months. This compares recorded activity only."
        : "No records in the previous " + period + " months to compare.",
    );
  card(
    "Taste evolution",
    shift
      ? shift.genre +
          " changed the most, from " +
          shift.a +
          " of " +
          info.early +
          " records in the first half to " +
          shift.b +
          " of " +
          info.late +
          " in the second (" +
          d3.format("+.1f")(shift.delta) +
          " percentage points)."
      : Math.min(info.early, info.late) < 5
        ? "Each half of the period needs at least five records."
        : "All genre shares stayed within one percentage point.",
    !period,
  );
}
function controls(selector, change) {
  const buttons = document.querySelectorAll(selector + " button");
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        buttons.forEach((n) => n.setAttribute("aria-pressed", n === b));
        change(i);
        render();
      }),
  );
}
controls("nav", (i) => (tab = i));
controls(".ranges", (i) => (period = [3, 6, 12, 0][i]));
$("#data").onclick = () => {
  $("#error").textContent = "";
  $("dialog").showModal();
};
$("#cancel").onclick = () => $("dialog").close();
$("#choose").onclick = () => $("#file").click();
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  try {
    const next = library(JSON.parse(await file.text()));
    if (!$("dialog").open) return;
    personal = { rows: next, duels: [] };
    $("dialog").close();
    useSource(false);
  } catch {
    $("#error").textContent =
      "Unable to read this file. Select a Clean Tracker JSON library or backup.";
  }
};
function useSource(isSample) {
  if (isSample && !example) {
    const titles = sample();
    example = { rows: titles, duels: sampleClashes(titles) };
  }
  demo = isSample;
  ({ rows, duels } = demo ? example : personal);
  genreFilter = null;
  render();
}
$("#personal").onclick = () =>
  personal ? useSource(false) : $("#data").click();
$("#sample").onclick = () => useSource(true);
let timer,
  lastWidth = innerWidth;
window.onresize = () => {
  if (innerWidth === lastWidth) return;
  lastWidth = innerWidth;
  clearTimeout(timer);
  timer = setTimeout(render, 120);
};
if (embedded) {
  $("#data").hidden = true;
  $("main").hidden = true;
  const status = select("body")
    .append("p")
    .style("padding", "20px")
    .text("Waiting for Clean Tracker…");
  window.addEventListener("message", function receive(e) {
    if (
      e.source !== parent ||
      e.origin !== location.origin ||
      e.data !== "tracker-insights:v1" ||
      !e.ports[0]
    )
      return;
    window.removeEventListener("message", receive);
    const port = e.ports[0];
    port.onmessage = ({ data }) => {
      try {
        personal = { rows: library(data), duels: data.clash || [] };
        $("main").hidden = false;
        useSource(false);
        status.remove();
        port.postMessage("rendered");
      } catch {
        $("main").hidden = true;
        status.text("Could not display this library.");
      } finally {
        port.close();
      }
    };
    port.postMessage("ready");
  });
} else useSource(true);

function replay() {
  const info = replayData(events, "score", true);
  stat("Days logged", info.days, "In this period");
  stat("Longest streak", info.longest, "Consecutive logged days");
  stat("Multi-title days", info.multi, "Two or more titles logged");
  stat("Returns", info.returns, "Same title after 30+ days");
  const clash = clashFrames(duels, rows, start, end);
  if (!events.length && !clash.length)
    return empty(
      card(
        "Reading history",
        "Dated reviews, journal entries or progress updates are required.",
        true,
      ),
    );
  rankingRace(info.frames, clash);
  if (!events.length) return;
  compareReviews();
  historyLog();
}

function rankingRace(scores, clash) {
  const el = card("Ranking race", "", true);
  const mode = el
    .select(".title")
    .append("select")
    .attr("aria-label", "Rank by");
  mode
    .append("option")
    .attr("value", "score")
    .text("Latest score")
    .property("disabled", !scores.length);
  mode
    .append("option")
    .attr("value", "days")
    .text("Days logged")
    .property("disabled", !events.length);
  mode
    .append("option")
    .attr("value", "clash")
    .text("Clash rankings")
    .property("disabled", !clash.length);
  const board = el.append("div").attr("class", "race");
  const player = el.append("div").attr("class", "player");
  const button = player.append("button");
  const slider = player
    .append("input")
    .attr("type", "range")
    .attr("min", 0)
    .attr("step", 0.01)
    .attr("aria-label", "Ranking date");
  const label = player.append("output");
  const speed = player
    .insert("select", "input")
    .attr("aria-label", "Playback speed");
  for (const n of [0.5, 1, 2, 4])
    speed
      .append("option")
      .attr("value", n)
      .text(n + "×");
  speed.property("value", "1");
  let frames, index, byScore, byClash, base, ceiling, durations;
  const width = (v) => (v - base) / (ceiling - base);
  const valueText = (v) =>
    byClash
      ? v.toFixed(1)
      : byScore
        ? fmt(v)
        : Number.isInteger(v)
          ? v
          : v.toFixed(1);

  function stop() {
    cancelAnimationFrame(frame);
    frame = null;
    board.classed("playing", false);
    button.text("▷ Play");
  }
  function enterRunner(enter) {
    const row = enter.append("div").attr("class", "runner");
    row.append("small");
    row.append("span");
    row.append("i");
    row.append("b");
    return row;
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let phase = 0,
    paint;
  function between(i) {
    const before = frames[i].leaders,
      after = frames[i + 1].leaders;
    const runners = raceTransition(before, after, base);
    const elements = board
      .selectAll(".runner")
      .data(runners, (d) => d.id)
      .join(enterRunner);
    tip(
      elements,
      (d) =>
        d.title +
        " · " +
        (d.from === undefined ? "Entering" : valueText(d.first)) +
        " → " +
        (d.to === undefined ? "Leaving" : valueText(d.last)),
    );
    const parts = elements.nodes().map((node) => {
      const d = node.__data__,
        bar = node.querySelector("i"),
        rank = node.querySelector("small"),
        text = node.querySelector("b");
      bar.style.background = colors[d.id % colors.length];
      node.querySelector("span").textContent = d.title;
      node.style.zIndex = d.last > d.first ? 2 : 1;
      return (t) => {
        const y = d.position(t);
        node.style.transform = "translate3d(0," + 37 * y + "px,0)";
        node.style.opacity =
          d.from === undefined
            ? Math.min(1, t * 4)
            : d.to === undefined
              ? Math.min(1, (1 - t) * 4)
              : 1;
        const v = d.first + (d.last - d.first) * t;
        bar.style.transform = "scaleX(" + width(v) + ")";
        rank.textContent = Math.round(y) + 1;
        text.textContent = valueText(v);
      };
    });
    return (t) => {
      slider.property("value", i + t);
      for (const part of parts) part(t);
    };
  }
  function draw(i) {
    index = i;
    phase = 0;
    paint = null;
    const step = frames[i];
    slider.property("value", i).attr("aria-valuetext", date(step.date));
    label.text(i + 1 + "/" + frames.length + " · " + date(step.date));

    const bars = board
      .selectAll(".runner")
      .data(step.leaders, (d) => d.id)
      .join(enterRunner);
    bars.style("opacity", 1);
    bars.style("transform", (_, rank) => "translateY(" + rank * 37 + "px)");
    bars.select("small").text((_, rank) => rank + 1);
    bars.select("span").text((d) => d.title);
    bars
      .select("i")
      .style("transform", (d) => "scaleX(" + width(d.value) + ")")
      .style("background", (d) => colors[d.id % colors.length]);
    bars
      .select("b")
      .text((d) =>
        byClash ? d.value.toFixed(1) : byScore ? fmt(d.value) : d.value,
      );
    tip(
      bars,
      (d) =>
        d.title +
        " · " +
        (byClash
          ? d.value.toFixed(1)
          : byScore
            ? fmt(d.value)
            : d.value + " days logged"),
    );
  }
  function change() {
    stop();
    byScore = mode.property("value") === "score";
    byClash = mode.property("value") === "clash";
    frames = byClash
      ? clash
      : byScore
        ? scores
        : replayData(events, "days", true).frames;
    // Hold the domain still so an unchanged rival never shrinks as the leader gains.
    const low = d3.min(frames, (f) => f.leaders.at(-1).value);
    base = byClash ? Math.max(0, Math.floor((low - 20) / 20) * 20) : 0;
    ceiling = byScore
      ? 10
      : Math.max(
          base + 1,
          Math.ceil(d3.max(frames, (f) => f.leaders[0].value)),
        );
    durations = frames.slice(1).map((f, i) => {
      const old = frames[i].leaders;
      const changed = f.leaders.some(
        (d, k) => d.id !== old[k]?.id || d.value !== old[k]?.value,
      );
      return changed ? 1000 : 180;
    });
    el.select("p").text(
      (byClash
        ? demo
          ? "Simulated point changes after each sample duel. Press Play to watch titles trade places."
          : "Clash points after each duel, recalculated under the current rules for participating, fully rated titles."
        : byScore
          ? "Top eight by latest scored review within this period."
          : "Top eight by cumulative days logged per title in this period.") +
        " Ties sort alphabetically. Bar scale " +
        base +
        "–" +
        ceiling +
        ". " +
        (frames.length > 1 ? "Playback interpolates between records." : "") +
        (frames.length === 1 ? " One record available." : ""),
    );
    board.style("height", frames.at(-1).leaders.length * 37 + "px");
    slider
      .attr("max", frames.length - 1)
      .property("disabled", frames.length === 1);
    button.property("disabled", frames.length === 1);
    draw(frames.length - 1);
  }
  mode
    .property(
      "value",
      clash.length ? "clash" : scores.length ? "score" : "days",
    )
    .on("change", change);
  slider.on("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].includes(e.key))
      return;
    e.preventDefault();
    stop();
    draw(
      Math.max(
        0,
        Math.min(
          frames.length - 1,
          index + (["ArrowLeft", "ArrowDown"].includes(e.key) ? -1 : 1),
        ),
      ),
    );
  });
  slider.on("input", () => {
    stop();
    const v = +slider.property("value");
    draw(reduced.matches ? Math.round(v) : Math.floor(v));
    if (!reduced.matches && v > index) {
      phase = v - index;
      paint = between(index);
      paint(phase);
    }
  });
  button.on("click", () => {
    if (frame) return stop();
    if (index === frames.length - 1) draw(0);
    board.classed("playing", true);
    button.text("Ⅱ Pause");
    let last = performance.now();
    function tick(now) {
      let elapsed =
        Math.max(0, Math.min(100, now - last)) *
        Number(speed.property("value"));
      last = now;
      while (elapsed >= (1 - phase) * durations[index]) {
        elapsed -= (1 - phase) * durations[index];
        draw(index + 1);
        if (index === frames.length - 1) return stop();
      }
      phase += elapsed / durations[index];
      if (!reduced.matches) {
        if (!paint) paint = between(index);
        paint(phase);
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  });
  change();
}
function compareReviews() {
  const el = card(
    "Score progression",
    "Each dot is a review. Lines connect scores for the same title.",
  );
  const groups = Array.from(
    d3
      .group(
        events.filter((d) => d.rating !== null),
        (d) => d.id,
      )
      .values(),
  ).sort((a, b) => b.length - a.length);
  if (!groups.length) return empty(el);
  const controls = el.append("div").attr("class", "compare");
  const menus = groups.slice(0, 2).map((_, i) => {
    const menu = controls
      .append("select")
      .style("--c", colors[i])
      .attr("aria-label", "Compare title " + (i + 1));
    menu
      .selectAll("option")
      .data(groups)
      .join("option")
      .attr("value", (_, j) => j)
      .text((list) => list[0].title);
    return menu.property("value", i).on("change", update);
  });
  const [s, w, h] = svg(el);
  const x = d3.scaleTime([start, end], [28, w - 12]),
    y = d3.scaleLinear([0, 10], [h - 32, 9]);
  axes(s, x, y);
  const plot = s.append("g");
  const note = el.append("p");
  function update() {
    plot.selectAll("*").remove();
    const labels = menus.map((menu, i) => {
      menu
        .selectAll("option")
        .property(
          "disabled",
          (_, j) => menus.length > 1 && +menus[1 - i].property("value") === j,
        );
      const list = groups[+menu.property("value")];
      plot
        .append("path")
        .attr(
          "d",
          d3
            .line()
            .x((d) => x(d.date))
            .y((d) => y(d.rating))(list),
        )
        .attr("stroke", colors[i])
        .attr("fill", "none")
        .attr("stroke-width", 2);
      tip(
        plot
          .append("g")
          .selectAll("circle")
          .data(list)
          .join("circle")
          .attr("r", 4)
          .attr("fill", colors[i])
          .attr("cx", (d) => x(d.date))
          .attr("cy", (d) => y(d.rating)),
        (d) => d.title + " · " + fmt(d.rating) + "\n" + date(d.date),
      );
      return (
        list[0].title +
        " · " +
        fmt(list[0].rating) +
        (list.length > 1 ? " → " + fmt(list.at(-1).rating) : " (one review)")
      );
    });
    note.text(labels.join("   /   "));
  }
  update();
}
function historyLog() {
  const el = card(
    "Reading timeline",
    "Reviews, journal entries and the latest dated progress per title.",
  );
  const filter = el
    .select(".title")
    .append("select")
    .attr("aria-label", "Timeline title");
  filter.append("option").attr("value", "all").text("All titles");
  const grouped = d3.group(events, (d) => d.id);
  for (const [id, list] of grouped)
    filter.append("option").attr("value", id).text(list[0].title);
  const log = el.append("div").attr("class", "log");
  const more = el.append("button").text("Show earlier records");
  let items, cursor;
  function page() {
    const limit = Math.min(items.length, cursor + 40);
    while (cursor < limit) {
      const e = items[cursor];
      if (!cursor || dayNumber(e.date) !== dayNumber(items[cursor - 1].date))
        log.append("h4").text(date(e.date));
      const row = log.append("article");
      row.append("strong").text(e.title);
      row
        .append("p")
        .text(
          [
            e.kind,
            e.coverage || (e.ch !== null ? "Ch. " + e.ch : ""),
            e.rating !== null ? fmt(e.rating) + " / 10" : "",
          ]
            .filter(Boolean)
            .join(" · "),
        );
      cursor++;
    }
    more.property("hidden", cursor === items.length);
  }
  function update() {
    log.selectAll("*").remove();
    log.node().scrollTop = 0;
    const key = filter.property("value");
    items = (key === "all" ? events : grouped.get(+key)).slice().reverse();
    cursor = 0;
    page();
  }
  filter.on("change", update);
  more.on("click", page);
  update();
}

function ratingMap() {
  const el = card(
    "Rating radar",
    "The mint outline shows your selection. Each ring adds two points. Faint lines show up to 100 other profiles.",
    true,
  );
  const menu = el
    .select(".title")
    .append("select")
    .attr("aria-label", "Map records");
  const sets = [rows.filter((r) => r.axes), events.filter((r) => r.axes)];
  menu.append("option").text("Current titles · all dates");
  menu.append("option").text("Reviews · selected period");
  const body = el.append("div");
  function show() {
    body.selectAll("*").remove();
    const points = sets[menu.node().selectedIndex];
    if (!points.length) {
      body.append("p").text("Rate all four categories to see a profile.");
      return;
    }
    const names = ["Art", "Story", "Characters", "World"];
    const layout = body.append("div").attr("class", "radar-layout");
    const plot = layout.append("div").attr("class", "radar-plot");
    const side = layout.append("div").attr("class", "radar-info");
    const pick = side.append("select").attr("aria-label", "Inspect scores");
    pick
      .selectAll("option")
      .data(points)
      .join("option")
      .text(
        (d) =>
          d.title +
          (d.date
            ? " · " +
              date(d.date) +
              (d.coverage
                ? " · " + d.coverage
                : d.ch !== null
                  ? " · Ch. " + d.ch
                  : "")
            : ""),
      );
    const mean = side.append("div").attr("class", "radar-mean");
    const metrics = side
      .selectAll(".axis-value")
      .data(names)
      .join("div")
      .attr("class", "axis-value");
    metrics.append("span").text((d) => d);
    metrics.append("strong");
    const toggle = side
      .append("button")
      .attr("aria-pressed", "true")
      .text("Hide other profiles");
    const width = plot.node().clientWidth;
    const radius = Math.max(62, Math.min(164, (width - 58) / 2));
    const h = 2 * radius + 96;
    const [s] = svg(plot, h);
    const g = s
      .append("g")
      .attr("transform", "translate(" + width / 2 + "," + h / 2 + ")");
    const directions = [
      [1, 0],
      [0, -1],
      [-1, 0],
      [0, 1],
    ];
    const coords = (values) =>
      directions.map(([x, y], i) => [
        (x * radius * values[i]) / 10,
        (y * radius * values[i]) / 10,
      ]);
    const line = d3.line().curve(d3.curveLinearClosed);
    for (let i = 10; i >= 2; i -= 2) {
      g.append("path")
        .attr("d", line(coords(Array(4).fill(i))))
        .attr("fill", i % 4 ? "#1a2434" : "#16202e")
        .attr("stroke", "#36455b");
    }
    for (const [i, [x, y]] of directions.entries()) {
      g.append("line")
        .attr("x2", radius * x)
        .attr("y2", radius * y)
        .attr("stroke", "#40516a");
      g.append("text")
        .attr("text-anchor", x === 1 ? "end" : x === -1 ? "start" : "middle")
        .attr("x", x * (radius + 18))
        .attr("y", y ? y * (radius + 31) + 4 : -29)
        .style("fill", "#d2daea")
        .style("font-weight", "600")
        .text(names[i]);
    }
    // Keep the background mesh bounded even when thousands of reviews are available.
    const profiles = points.filter(
      (_, i) => i % Math.ceil(points.length / 100) === 0,
    );
    const mesh = g
      .append("g")
      .attr("fill", "none")
      .attr("stroke-width", 1)
      .attr(
        "stroke-opacity",
        Math.min(0.45, 2.7 / Math.sqrt(profiles.length * 3)),
      );
    mesh
      .selectAll("path")
      .data(profiles)
      .join("path")
      .attr("d", (d) => line(coords(d.axes)))
      .attr("stroke", (_, i) =>
        d3.interpolateRgb(
          "#688afa",
          "#cb89fc",
        )(i / Math.max(1, profiles.length - 1)),
      );
    const shape = g
      .append("path")
      .attr("stroke", colors[0])
      .attr("stroke-width", 2)
      .attr("fill", "#65e1ce23");
    const markers = g
      .selectAll(".point")
      .data(directions)
      .join("g")
      .attr("class", "point");
    markers
      .append("circle")
      .attr("fill", "#13262e")
      .attr("stroke", colors[0])
      .attr("r", 14);
    markers
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", ".34em")
      .style("font-size", "10px")
      .style("fill", "#cafff6");
    toggle.on("click", () => {
      const on = toggle.attr("aria-pressed") !== "true";
      mesh.attr("visibility", on ? "visible" : "hidden");
      toggle
        .attr("aria-pressed", String(on))
        .text(on ? "Hide other profiles" : "Show other profiles");
    });
    function inspect() {
      const d = points[pick.node().selectedIndex];
      mean.text(fmt(d3.mean(d.axes)) + " / 10");
      metrics.select("strong").text((_, i) => d.axes[i]);
      mesh.selectAll("path").attr("display", (p) => (p === d ? "none" : null));
      const xy = coords(d.axes);
      shape.attr("d", line(xy));
      markers.attr(
        "transform",
        ([x, y], i) =>
          "translate(" +
          x * Math.max(22, Math.abs(xy[i][0])) +
          "," +
          y * Math.max(22, Math.abs(xy[i][1])) +
          ")",
      );
      markers
        .select("circle")
        .attr("r", (_, i) => (String(d.axes[i]).length > 3 ? 15 : 13));
      markers.select("text").text((_, i) => d.axes[i]);
    }
    pick.on("change", inspect);
    inspect();
  }
  menu.on("change", show);
  show();
}
