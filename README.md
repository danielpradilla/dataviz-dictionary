# Dataviz Dictionary

[Open Dataviz Dictionary](https://www.danielpradilla.info/projects/dataviz-dictionary/) to find a chart by question, compare alternatives, and inspect examples. The companion [style guide](https://www.danielpradilla.info/projects/dataviz-dictionary/style-guide.html) documents Daniel Pradilla’s conventions for chart titles, labels, color, scales, accessibility, and source notes.

## Preview and edit

Serve `site/` with any static HTTP server. The project needs no build or runtime dependencies. On a workstation with the workspace web root enabled, use `http://127.0.0.1:8090/dev/dataviz-dictionary/site/`.

- `site/theme.css`: shared UI and chart tokens. Change chart colors here. The guide’s swatches and both pages’ examples read the same values.
- `site/catalog.mjs`: question groups, entry text, exact synthetic data, and related charts.
- `site/charts.mjs`: SVG figures rendered from the catalog rows.
- `site/style-guide.html`: writing and visual conventions with a worked example.
- [References and editorial decisions](REFERENCES.md): what the project adopted from the EU guide and why.

A chart entry needs a stable identifier, a question group, a chart description, a labelled dataset, and related entries. Match the plot scale and the title to the metric in the table. Identify synthetic data in the figure’s source note.
