const assert = require("node:assert/strict");
const { score, library, sample } = require("./engine");
const t = 1700000000000;
assert.equal(score({ art: "", world: null }), null);
assert.equal(score({ art: "8", story: 6 }), 7);
assert.throws(() => library({}));
const input = [
  {
    title: "A",
    genre: "Sports, Drama",
    read: 9,
    readAt: t,
    reviews: [{ t: t - 1, ch: "", story: 8 }, { ch: 7 }],
    journal: [{ t: t - 2, ch: "0" }],
  },
];
assert.deepEqual(library(input), library({ library: input }));
const [row] = library(input);
assert.equal(row.genre, "Sports");
assert.deepEqual(
  row.events.map((e) => e.ch),
  [0, null, 9],
);
assert.equal(library([{ title: "A", read: 7 }])[0].events.length, 0);
assert.deepEqual(sample(), sample());
const { patterns, surprise } = require("./engine");
const logs = Array.from({ length: 10 }, (_, i) => ({
  id: 1,
  title: "A",
  date: new Date(2025, 1, i + 1),
  genre: i < 5 ? "A" : "B",
  rating: i % 2 ? 7 : 9,
}));
const p = patterns(
  logs,
  new Date(2025, 1, 1),
  new Date(2025, 1, 11),
  new Date(2025, 0, 22),
  new Date(2025, 1, 6),
);
assert.equal(p.days, 10);
assert.equal(p.prior, 0);
assert.equal(p.swing.value, 2);
assert.equal(p.shift.delta, -100);
assert.equal(patterns(logs.slice(0, 2), 0, Infinity, 0, 0).swing, undefined);
const scores = [7, 7, 8, 10].map((rating) => ({ rating, genre: "Fantasy" }));
assert.equal(surprise(scores).rating, 10);
assert.equal(surprise(scores.slice(1)), undefined);
const { replayData } = require("./engine");
const checkpoints = [
  [1, 1, 6],
  [1, 2, 7],
  [1, 1, 8],
  [2, 2, null],
  [1, 2, 0],
].map(([id, day, rating], i) => ({
  id,
  title: String(id),
  date: new Date(2025, 0, day, i),
  rating,
}));
const race = replayData(checkpoints);
assert.deepEqual([race.longest, race.multi, race.days], [2, 1, 2]);
assert.deepEqual(
  race.frames[0].leaders.map((d) => d.value),
  [8],
);
assert.deepEqual(
  race.frames[1].leaders.map((d) => d.value),
  [0],
);
assert.deepEqual(
  replayData(checkpoints, "days").frames[1].leaders.map((d) => d.value),
  [2, 1],
);
assert.equal(
  replayData([
    checkpoints[0],
    { ...checkpoints[0], date: new Date(2025, 0, 31) },
  ]).returns,
  1,
);
assert.equal(replayData([]).longest, 0);
const unscored = {
  ...checkpoints[0],
  date: new Date(2025, 0, 3),
  rating: null,
};
assert.equal(replayData([...checkpoints, unscored]).frames.length, 2);
assert.equal(replayData([unscored]).frames.length, 0);
assert.equal(replayData([unscored], "days").frames[0].leaders[0].value, 1);
const many = Array.from({ length: 12 }, (_, id) => ({
  ...checkpoints[0],
  id,
  title: String.fromCharCode(90 - id),
}));
assert.deepEqual(
  replayData(many).frames[0].leaders.map((d) => d.title),
  Array.from("OPQRSTUV"),
);
const { dimensions, clashFrames } = require("./engine");
assert.deepEqual(
  dimensions({ art: 8.75, story: 7, characters: 8, world: 6 }),
  [8.75, 7, 8, 6],
);
assert.equal(dimensions({ art: 8 }), null);
const history = clashFrames(
  [
    [
      1,
      [
        [0, 1520],
        [1, 1480],
      ],
    ],
    [
      3,
      [
        [1, 1510],
        [2, 1490],
      ],
    ],
  ],
  ["a", "b", "c"].map((title) => ({ title })),
  2,
  4,
);
assert.deepEqual(
  history[0].leaders.map((d) => d.title),
  ["a", "b", "c"],
);
const [covered] = library([
  {
    title: "Test",
    read: 350,
    reviews: [{ t, coverage: "Ch. 0–200", ch: "", art: 8 }],
  },
]);
assert.equal(covered.events[0].ch, null);
assert.equal(covered.events[0].coverage, "Ch. 0–200");

{
  const { raceTransition, replayData } = require("./engine");
  const list = (values) =>
    values
      .map((value, id) => ({ value, id, title: String(id) }))
      .sort((a, b) => b.value - a.value);
  const before = list([9, 7, 5, 4]),
    after = list([9, 7, 5, 10]);
  const rows = raceTransition(before, after, 0);
  assert.deepEqual(
    rows.map((r) => r.position(0)),
    [3, 0, 1, 2],
  );
  assert.deepEqual(
    rows.map((r) => r.position(1)),
    [0, 1, 2, 3],
  );
  assert.equal(rows[0].position(0.33), 2);
  assert.equal(rows[0].position(0.66), 1);
  const records = [6, 8].map((rating, i) => ({
    title: "A",
    rating,
    id: 0,
    date: new Date(2025, 1, 1, 12, i),
  }));
  assert.deepEqual(
    replayData(records, "score", true).frames.map((f) => f.leaders[0].value),
    [6, 8],
  );
  assert.equal(replayData(records, "days", true).frames.length, 1);
}

{
  const { sampleClashes, clashFrames } = require("./engine");
  const rows = sample(),
    games = sampleClashes(rows);
  assert.equal(games.length, 96);
  assert.deepEqual(games, sampleClashes(rows));
  const frames = clashFrames(games, rows, new Date(0), new Date());
  assert.equal(frames.at(-1).leaders.length, 8);
  assert.ok(new Set(frames.map((f) => f.leaders[0].id)).size > 1);
}
const { genreTree } = require("./engine");
const multiple = library([
  {
    title: "One",
    genre: "Action, Fantasy, Drama, Action, Mystery, fantasy",
    status: "Completed",
    art: 7,
    story: 9,
  },
  { title: "Two", genres: ["fantasy", "Action"] },
]);
assert.deepEqual(multiple[0].values, [7, 9, null, null]);
assert.deepEqual(multiple[0].genres, ["Action", "Fantasy", "Drama", "Mystery"]);
assert.equal(multiple[0].status, "Completed");
const tree = genreTree(multiple);
assert.equal(
  tree.children.reduce((n, c) => n + c.weight, 0),
  2,
);
assert.equal(tree.children.find((c) => c.name === "Fantasy").items.length, 2);
assert.equal(
  genreTree([multiple[0]], ["Drama", "Fantasy", "Mystery"]).children[0].name,
  "Action",
);
assert.equal(genreTree([multiple[0]], multiple[0].genres).children.length, 0);
