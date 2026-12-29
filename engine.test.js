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
