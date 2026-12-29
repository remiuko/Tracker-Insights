function numeric(v) {
  return (typeof v === "number" || (typeof v === "string" && v.trim())) &&
    Number.isFinite(+v) &&
    +v >= 0
    ? +v
    : null;
}
function score(row) {
  const values = ["art", "story", "characters", "world"]
    .map((k) => numeric(row[k]))
    .filter((v) => v !== null && v <= 10);
  return values.length ? values.reduce((a, b) => a + b) / values.length : null;
}
function library(input) {
  const rows = Array.isArray(input) ? input : input?.library;
  if (
    !Array.isArray(rows) ||
    rows.some((r) => typeof r?.title !== "string" || !r.title.trim())
  )
    throw Error("Choose a Clean Tracker export containing titles.");
  return rows.map((r, id) => {
    const title = r.title.trim(),
      genre =
        String(r.genre || "")
          .split(",")[0]
          .trim() || "Unclassified";
    const events = [];
    function add(row, kind) {
      if (!row) return;
      const t = numeric(row.t);
      if (!t || t < 1e11 || t > Date.now() + 86400000) return;
      events.push({
        id,
        title,
        genre,
        kind,
        date: new Date(t),
        ch: numeric(row.ch),
        coverage: kind === "Review" ? String(row.coverage || "") : "",
        axes: kind === "Review" ? dimensions(row) : null,
        rating: kind === "Review" ? score(row) : null,
      });
    }
    for (const [key, kind] of [
      ["reviews", "Review"],
      ["journal", "Journal"],
    ])
      if (Array.isArray(r[key])) r[key].forEach((e) => add(e, kind));
    if (numeric(r.read) !== null) add({ t: r.readAt, ch: r.read }, "Progress");
    return {
      title,
      genre,
      rating: score(r),
      axes: dimensions(r),
      events: events.sort((a, b) => a.date - b.date),
    };
  });
}
function sample() {
  const titles = [
    "Kingdom",
    "Solo Leveling",
    "Tower of God",
    "Berserk",
    "Nano Machine",
    "Vagabond",
    "Vinland Saga",
    "Absolute Regression",
    "Omniscient Reader",
    "Pluto",
    "Monster",
    "The Boxer",
    "Wind Breaker",
    "The Horizon",
    "Lookism",
    "Death Note",
    "Dandadan",
    "Slam Dunk",
  ];
  const genres = [
    "Historical",
    "Fantasy",
    "Fantasy",
    "Dark fantasy",
    "Martial arts",
    "Historical",
    "Historical",
    "Martial arts",
    "Fantasy",
    "Mystery",
    "Mystery",
    "Sports",
    "Sports",
    "Dark fantasy",
    "Martial arts",
    "Mystery",
    "Fantasy",
    "Sports",
  ];
  const now = new Date();
  let seed = 59;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rating = () => ({
    characters: Math.round(60 + random() * 40) / 10,
    world: Math.round(60 + random() * 40) / 10,
    story: Math.round(65 + random() * 35) / 10,
    art: Math.round(60 + random() * 40) / 10,
  });
  return library(
    titles.map((title, i) => {
      const reviews = [],
        journal = [];
      let ch = [125, 10, 62, 30, 5][i] || 1;
      for (let m = 0; m < 12; m++) {
        if (i >= 5 && random() < 0.55) continue;
        for (const day of [3, 13, 21]) {
          if (random() < 0.21) continue;
          ch += Math.ceil(random() * ([21, 11, 18, 14, 9][i] || 4));
          const t = +new Date(
            now.getFullYear(),
            now.getMonth() - 12 + m,
            day + Math.floor(random() * 7),
          );
          if (m !== 5 && random() < 0.4) reviews.push({ ch, t, ...rating() });
          else journal.push({ ch, t });
        }
      }
      return { title, genre: genres[i], reviews, journal, ...rating() };
    }),
  );
}
if (typeof module !== "undefined") module.exports = { library, sample, score };

// Compare equal calendar windows. Use logged days because progress edits
// and imported chapter numbers cannot establish actual reading speed.
function patterns(records, from, until, split, mid) {
  const recent = records.filter((e) => e.date >= from && e.date < until);
  const previous = records.filter((e) => e.date >= split && e.date < from);
  const days = (items) => new Set(items.map((e) => e.date.toDateString())).size;
  const genres = new Map(),
    titles = new Map();
  let early = 0,
    late = 0;
  for (const e of recent) {
    if (!genres.has(e.genre)) genres.set(e.genre, [0, 0]);
    if (e.date < mid) {
      early++;
      genres.get(e.genre)[0]++;
    } else {
      late++;
      genres.get(e.genre)[1]++;
    }
    if (e.rating == null) continue;
    if (!titles.has(e.id)) titles.set(e.id, []);
    titles.get(e.id).push(e);
  }
  const shifts = [];
  if (early >= 5 && late >= 5)
    for (const [genre, [a, b]] of genres) {
      const delta = 100 * (b / late - a / early);
      if (Math.abs(delta) >= 1) shifts.push({ genre, delta, a, b });
    }
  shifts.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const swings = [];
  for (const reviews of titles.values()) {
    if (reviews.length < 3) continue;
    reviews.sort((a, b) => a.date - b.date);
    const change = reviews
      .slice(1)
      .reduce((sum, r, i) => sum + Math.abs(r.rating - reviews[i].rating), 0);
    swings.push({
      title: reviews[0].title,
      n: reviews.length,
      value: change / (reviews.length - 1),
    });
  }
  swings.sort((a, b) => b.value - a.value);
  return {
    days: days(recent),
    prior: days(previous),
    early,
    late,
    shift: shifts[0],
    swing: swings[0],
  };
}
function surprise(rows) {
  const rated = rows.filter(
    (r) => r.rating != null && r.genre !== "Unclassified",
  );
  const groups = new Map();
  for (const r of rated) {
    const g = groups.get(r.genre) || { n: 0, sum: 0 };
    g.n++;
    g.sum += r.rating;
    groups.set(r.genre, g);
  }
  return rated
    .flatMap((r) => {
      const { n, sum } = groups.get(r.genre);
      const diff = r.rating - (sum - r.rating) / (n - 1);
      return n >= 4 && diff >= 0.5 ? [{ ...r, diff, others: n - 1 }] : [];
    })
    .sort((a, b) => b.diff - a.diff)[0];
}
if (typeof module !== "undefined")
  Object.assign(module.exports, { patterns, surprise });

// Use calendar days in the user's time zone, including across DST changes.
function dayNumber(date) {
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
}
function replayData(records, mode = "score", granular = false) {
  const byDay = new Map();
  for (const e of [...records].sort((a, b) => a.date - b.date)) {
    const key = dayNumber(e.date);
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push(e);
  }
  const frames = [],
    values = new Map(),
    last = new Map();
  let streak = 0,
    longest = 0,
    previous,
    returns = 0,
    multi = 0;
  function snapshot(date) {
    const leaders = Array.from(values.values())
      .sort(
        (a, b) =>
          b.value - a.value || a.title.localeCompare(b.title) || a.id - b.id,
      )
      .slice(0, 8);
    frames.push({ date, leaders });
  }
  for (const [day, items] of byDay) {
    streak = previous === day - 1 ? streak + 1 : 1;
    longest = Math.max(longest, streak);
    previous = day;
    const seen = new Set();
    let changed = false;
    for (const e of items) {
      if (day - last.get(e.id) >= 30) returns++;
      last.set(e.id, day);
      if (mode === "score" ? e.rating !== null : !seen.has(e.id)) {
        const value =
          mode === "score" ? e.rating : (values.get(e.id)?.value || 0) + 1;
        values.set(e.id, { id: e.id, title: e.title, value });
        if (granular) snapshot(e.date);
        changed = true;
      }
      seen.add(e.id);
    }
    if (seen.size > 1) multi++;
    if (changed && !granular) snapshot(items[0].date);
  }
  return { frames, longest, returns, multi, days: byDay.size };
}
if (typeof module !== "undefined") module.exports.replayData = replayData;

function dimensions(row) {
  const v = ["art", "story", "characters", "world"].map((k) => numeric(row[k]));
  return v.every((n) => n !== null && n <= 10) ? v : null;
}
function clashFrames(steps, rows, start, end) {
  const table = new Map(),
    frames = [];
  for (const [time, updates] of steps) {
    const date = new Date(time);
    if (date >= end) break;
    for (const [id, value] of updates)
      if (rows[id] && Number.isFinite(value))
        table.set(id, { id, title: rows[id].title, value });
    if (date >= start && table.size)
      frames.push({
        date,
        leaders: [...table.values()]
          .sort((a, b) => b.value - a.value || a.title.localeCompare(b.title))
          .slice(0, 8),
      });
  }
  return frames;
}
if (typeof module !== "undefined")
  Object.assign(module.exports, { dimensions, clashFrames });

// Each pair trades places around its own crossing. Summing these small
// moves lets a title pass several neighbours in sequence within one record.
function raceTransition(before, after, base) {
  const a = new Map(before.map((d, i) => [d.id, i]));
  const b = new Map(after.map((d, i) => [d.id, i]));
  const rows = [...after, ...before.filter((d) => !b.has(d.id))].map((d) => {
    const from = a.get(d.id),
      to = b.get(d.id);
    return {
      ...d,
      from,
      to,
      first:
        before[from]?.value ?? (before.length === 8 ? before[7].value : base),
      last: after[to]?.value ?? (after.length === 8 ? after[7].value : base),
      start: from ?? before.length + to,
      end: to ?? after.length + from,
      passes: [],
    };
  });
  for (const row of rows) {
    for (const other of rows) {
      const direction = Math.sign(row.start - other.start);
      if (direction * (row.end - other.end) >= 0) continue;
      const gap = Math.abs(row.first - other.first),
        total = gap + Math.abs(row.last - other.last);
      const at = Math.max(0.12, Math.min(0.88, total ? gap / total : 0.5));
      row.passes.push({ direction, at });
    }
    row.position = (t) => {
      let rank = row.start;
      for (const { direction, at } of row.passes) {
        const f = Math.max(0, Math.min(1, (t - at) / 0.24 + 0.5));
        rank -= direction * f * f * (3 - 2 * f);
      }
      return rank;
    };
  }
  return rows;
}
if (typeof module !== "undefined")
  module.exports.raceTransition = raceTransition;

// Illustrative point exchanges, independent of the tracker's scoring engine.
function sampleClashes(titles) {
  const timestamps = [
    ...new Set(titles.flatMap((row) => row.events.map((e) => +e.date))),
  ].sort((a, b) => a - b);
  const points = titles.map(() => 1500);
  return timestamps.slice(0, 96).map((_, i) => {
    const date =
      timestamps[
        Math.floor((i * timestamps.length) / Math.min(96, timestamps.length))
      ];
    const a = i % points.length,
      b = (a + 1 + ((i * 7) % (points.length - 1))) % points.length;
    const delta = (i % 5 < 2 ? -1 : 1) * (7 + ((i * 11) % 19));
    points[a] += delta;
    points[b] -= delta;
    return [
      date,
      [
        [a, points[a]],
        [b, points[b]],
      ],
    ];
  });
}
if (typeof module !== "undefined") module.exports.sampleClashes = sampleClashes;
