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
