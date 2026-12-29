# Tracker Insights

[Open the dashboard](https://remiuko.github.io/Tracker-Insights/)

A standalone, read-only companion to Clean Tracker. Start with synthetic sample data or choose **Import JSON** for a Clean Tracker library array or a backup containing a library array. Files are parsed in memory. No upload, write-back, analytics service or API key is required. Refreshing restores the sample.

- **Trends** replays up to five titles ranked by highest recorded chapter within the selected months. Lines interpolate between recorded points for playback. Dots are checkpoints. A review, journal entry or latest progress timestamp counts as a record, even if two occur on one day. Days logged counts distinct local dates. Genre share uses the first listed genre to count each record once.
- **Ratings** shows monthly review averages, ranges, changes from first to last review by title and chapter-level scores. Missing months have no score. The chapter slider only affects the scatter plot.
- **Taste** groups the entire library by first genre. Choose a segment or use the dropdown to inspect current title scores.

The date window ends in the latest recorded month. Undated totals cannot establish reading history. Scores average available art, story, characters and world scores on a 0–10 scale.

## Development

Serve this folder with `python -m http.server` or open index.html directly. Run `node --test engine.test.js`. Data normalization and fixtures live in engine.js. The renderer in app.js uses vendored D3 v7.9.0 (see D3-LICENSE). GitHub Pages serves main at the repository root.

Chart references include Observable’s [population shares](https://observablehq.com/@d3/u-s-population-by-state-1790-1990) and [area chart with missing data](https://observablehq.com/@d3/area-chart-missing-data/2).

## Clean Tracker connection

Open **Tracker Insights** in Clean Tracker’s data sidebar. The sibling site at /Tracker-Insights/?embed=1 loads on demand. The same-origin parent initiates a tracker-insights:v1 MessageChannel. After ready, the parent sends one filtered snapshot. The dashboard replies rendered and closes the channel. Refresh by leaving and reopening the panel. No storage access is needed. The host and plugin share an origin, so only deploy trusted code there.

- Momentum compares distinct logged days across consecutive windows of equal month counts.
- Taste evolution compares record shares before and after the time midpoint, with five records required per half.
- Volatility is mean absolute change across consecutive scored reviews, with three reviews required per title.
- Unexpected favourite compares current score with the mean of at least three other rated titles in its primary genre. The largest positive difference of at least half a point qualifies.

## Replay

Use **Sample** to explore all four tabs with a simulated year of reviews, reading logs and 96 illustrative duels. Switch back to **My library** at any time. Sample records stay separate from imported or embedded data.

Open Replay from the tracker dashboard or standalone site. Choose a period, press Play or scrub to a recorded date. The top eight rank by latest scored review or cumulative distinct logged days per title. Rankings start fresh in the selected window, with one step per scored review or first log per title each day and alphabetical ties. These rankings are independent of Clean Tracker’s Face-Off scores.

Compare two titles using the score chart and filter the timeline to inspect the underlying records. The timeline loads 40 at a time. Streaks count consecutive local dates with any record. Multi-title days require at least two different titles. Returns count gaps of 30 or more calendar days between records for the same title within the period. A logging gap does not prove a reading break.

## Rating radar and Clash replay

The Ratings radar compares Art, Story, Characters and World on a four-sided grid. Each ring adds two points. Select a title or dated review to see its scores over up to 100 other profiles. Records need all four scores. Explicit review coverage appears on the timeline and never counts as a progress update.

Replay moves titles past one another as interpolated values cross, with a fixed scale for the selected period. An incoming bar starts at the scale minimum or the eighth-place cutoff. Intermediate values are visual estimates. Choose 0.5× to 4× or scrub through a pass. Unchanged standings advance faster. Pause freezes the animation and arrow keys step through actual records. Reduced motion uses discrete frames.

When opened inside Clean Tracker, Replay also accepts timestamped Clash point updates from the tracker. It shows up to eight participating titles and carries forward prior results at the start of the selected range. Standings are reconstructed under the current scoring rules. Standard standalone JSON imports lack these updates.
