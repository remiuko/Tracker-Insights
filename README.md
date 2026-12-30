# Tracker Insights

[Open the dashboard](https://remiuko.github.io/Tracker-Insights/)

A standalone, read-only companion to Clean Tracker. Start with synthetic sample data or choose **Import JSON** for a Clean Tracker library array or a backup containing a library array. Files are parsed in memory. No upload, write-back, analytics service or API key is required. Refreshing restores the sample.

- **Trends** replays up to five titles ranked by highest recorded chapter within the selected months. Lines interpolate between recorded points for playback. Dots are checkpoints. A review, journal entry or latest progress timestamp counts as a record, even if two occur on one day. Days logged counts distinct local dates. Genre mix splits each record evenly across all its genres.
- **Ratings** shows monthly review averages, ranges, changes from first to last review by title and chapter-level scores. Missing months have no score. The chapter slider only affects the scatter plot.
- **Taste** explores all genres. Each title contributes one unit of area divided among remaining genres. Counts show unique matches and may overlap. Select a wedge or genre to intersect filters, press the centre to step back, or choose All titles. Three rings are shown at a time with deeper combinations on demand.
- **Reading investment** on Taste morphs between tiles and rings by current status and title. Chapters use current progress with a fallback to the highest recorded checkpoint. Logged days and dated reviews have a monthly breakdown. Days count once per title per date. Older snapshots without status use Unknown.

The date window ends in the latest recorded month. Undated totals cannot establish reading history. Scores average available art, story, characters and world scores on a 0–10 scale.

## Motion

Use **Motion** in the dashboard header. Full animates each view as it opens, unfolds the radar and its comparison, and moves the scatter plot from its tile into the enlarged view. Tap a genre to follow its branch, or switch between Tiles and Rings and change the investment metric mid-transition. Subtle shortens the timing and removes the stagger and dialog movement. Off applies the end state immediately and uses discrete steps during playback. The dashboard follows the device’s reduced-motion setting by default. A manual choice lasts until the page reloads or that setting changes.

## Development

Serve this folder with `python -m http.server` or open index.html directly. Run `node --test engine.test.js`. Data normalization and fixtures live in engine.js. The renderer in app.js and visuals.js uses vendored D3 v7.9.0 (see D3-LICENSE). GitHub Pages serves main at the repository root.

For browser motion checks, serve on port 8000 and run `python tests/motion.py` with Python Playwright and Chromium installed. The test samples actual SVG geometry across frames.

Chart references include Observable’s [population shares](https://observablehq.com/@d3/u-s-population-by-state-1790-1990) and [area chart with missing data](https://observablehq.com/@d3/area-chart-missing-data/2).

## Clean Tracker connection

Open **Tracker Insights** in Clean Tracker’s data sidebar. The sibling site at /Tracker-Insights/?embed=1 loads on demand. The same-origin parent initiates a tracker-insights:v1 MessageChannel. After ready, the parent sends one filtered snapshot. The dashboard replies rendered and closes the channel. Refresh by leaving and reopening the panel. No storage access is needed. The host and plugin share an origin, so only deploy trusted code there.

- Momentum compares distinct logged days across consecutive windows of equal month counts.
- Taste evolution compares record shares before and after the time midpoint, with five records required per half.
- Volatility is mean absolute change across consecutive scored reviews, with three reviews required per title.
- Unexpected favourite compares current score with the mean of at least three other rated titles in each of its genres. The largest positive difference of at least half a point qualifies.

## Replay

Use **Sample** to explore all four tabs with a simulated year of reviews, reading logs and 96 illustrative duels. Switch back to **My library** at any time. Sample records stay separate from imported or embedded data.

Open Replay from the tracker dashboard or standalone site. Choose a period, press Play or scrub to a recorded date. The top eight rank by latest scored review or cumulative distinct logged days per title. Rankings start fresh in the selected window, with one step per scored review or first log per title each day and alphabetical ties. These rankings are independent of Clean Tracker’s Face-Off scores.

Compare two titles using the score chart and filter the timeline to inspect the underlying records. The timeline loads 40 at a time. Streaks count consecutive local dates with any record. Multi-title days require at least two different titles. Returns count gaps of 30 or more calendar days between records for the same title within the period. A logging gap does not prove a reading break.

## Rating radar and Clash replay

The Ratings radar compares Art, Story, Characters and World on a four-sided grid. Each ring adds two points. Select one or two profiles and tap to inspect exact values and the first score minus the second. Contours are decorative. Other profiles overlays up to 100 outlines. Profiles require four scores. The six scatter plots use all records with both indicated scores. Tap to enlarge, zoom and inspect matching titles. Both views switch together between current titles and reviews in the selected window. Explicit review coverage appears on the timeline and never counts as a progress update.

Replay moves titles past one another as interpolated values cross, with a fixed scale for the selected period. An incoming bar starts at the scale minimum or the eighth-place cutoff. Intermediate values are visual estimates. Choose 0.5× to 4× or scrub through a pass. Unchanged standings advance faster. Pause freezes the animation and arrow keys step through actual records. Reduced motion uses discrete frames.

When opened inside Clean Tracker, Replay also accepts timestamped Clash point updates from the tracker. It shows up to eight participating titles and carries forward prior results at the start of the selected range. Standings are reconstructed under the current scoring rules. Standard standalone JSON imports lack these updates.
