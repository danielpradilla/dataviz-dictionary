import europe from "./geo-europe.mjs";

const europeanRows = europe.map(({ id, name }, i) => [name, id, (i * 17 + 13) % 50 / 10]);
const europeSource = "Boundaries: Natural Earth, public domain. Projection: Lambert azimuthal equal-area (10°E, 52°N).";
const ukSource = "Boundaries: Natural Earth, public domain. Projection: Mercator.";

export const entries = [
  {
    id: "choropleth-europe", name: "Choropleth map", category: "map", level: "advanced",
    aliases: ["shaded map", "thematic map", "filled map"],
    summary: "Shade each geographic area by the class its value falls into.",
    use: "Compare rates, percentages or other normalized measures when their geographic pattern matters.",
    avoid: "Raw totals and precise rankings. Larger areas draw more attention even when their rates are the same as those of small areas.",
    encoding: "Countries are filled from light to dark in five fixed classes of visits per resident.",
    title: "Public library visits per resident by country, 2024",
    subtitle: "Visits per resident · selected European countries · five fixed classes",
    note: `Source: synthetic teaching data. Class breaks are 1, 2, 3 and 4 visits per resident; each break belongs to the higher class. ${europeSource}`,
    description: "Darker countries have more visits per resident. Countries with similar shades are in the same class, not necessarily tied. A small country can have just as high a rate as a large one but be harder to see.",
    columns: ["Country", "ISO3", "Visits per resident"], rows: europeanRows,
    related: ["bivariate-europe", "dorling-cartogram-europe", "bar-horizontal"]
  },
  {
    id: "bivariate-europe", name: "Bivariate map", category: "map", level: "advanced",
    aliases: ["two-variable map", "bivariate choropleth", "two-way color map"],
    summary: "Use a two-dimensional color key to map two measures at once.",
    use: "Look for places where both measures are high or low or where one is high and the other low.",
    avoid: "Exact readings or audiences unfamiliar with two-way legends. Use two small maps or a scatterplot if the combined key is hard to decode.",
    encoding: "Each country gets one of 16 colors from the intersection of its two percentile bands. Visits increase to the right in the key and loans increase upward.",
    title: "Library visit and digital loan percentiles by country, 2024",
    subtitle: "Percentile scores · selected European countries · four bands per measure",
    note: `Source: synthetic teaching data. Percentile-score breaks for both measures: 25, 50 and 75, included in the higher band. Scores represent a notional benchmark, not rankings within the displayed countries. Countries missing either score are left uncolored. ${europeSource}`,
    description: "Use the top-right colors to find countries with high scores on both measures. The bottom-right colors mean relatively high visits but low digital loans. A blank country is missing a score, not low on both measures.",
    columns: ["Country", "ISO3", "Visit percentile", "Digital loan percentile"],
    rows: europe.map(({ id, name }, i) => [name, id, (i * 23 + 13) % 100, i % 11 === 0 ? "Not available" : (i * 37 + 8) % 100]),
    related: ["choropleth-europe", "scatter-branch", "heatmap-hours"]
  },
  {
    id: "proportional-symbol-uk", name: "Proportional symbol map", category: "map", level: "advanced",
    aliases: ["bubble map", "graduated circle map", "proportional circle map"],
    summary: "Place circles at locations and size their areas by value.",
    use: "Compare totals at points without implying that the value is spread across the surrounding land.",
    avoid: "Fine comparison between similar values or tightly clustered sites. Readers can mistake radius for area or miss a small circle behind a large one.",
    encoding: "Circle area encodes event attendance. Circle centers mark cities and the three largest values have direct labels.",
    title: "Library event attendance by city, 2024",
    subtitle: "Event visits · eight UK cities · area proportional to attendance",
    note: `Source: synthetic teaching data. Event visits include repeat attendees. Radii follow the square root of attendance, with a display range of 4–24 pixels. ${ukSource}`,
    description: "London has the largest circle, followed by Manchester and Edinburgh. Compare circle areas against the size key: a circle with twice the radius represents four times the attendance.",
    columns: ["City", "Longitude", "Latitude", "Event visits"],
    rows: [["London", -0.128, 51.507, 3600], ["Manchester", -2.242, 53.481, 2400], ["Edinburgh", -3.189, 55.953, 1700], ["Belfast", -5.93, 54.60, 1250], ["Cardiff", -3.18, 51.48, 950], ["Birmingham", -1.89, 52.49, 500], ["Newcastle", -1.61, 54.97, 660], ["Inverness", -4.225, 57.478, 220]],
    related: ["flow-map-uk", "dorling-cartogram-europe", "bar-horizontal"]
  },
  {
    id: "flow-map-uk", name: "Flow map", category: "map", level: "advanced",
    aliases: ["origin-destination map", "movement map", "flow lines"],
    summary: "Connect places with directional lines sized by the amount that moves.",
    use: "Show the largest movements between a small number of origins and destinations.",
    avoid: "Dense link networks, precise totals or actual routes. Crossings can obscure direction and curved links are not paths traveled.",
    encoding: "Line width encodes book transfers. Red arrows point toward London and blue arrows point away from it. Rings mark city locations.",
    title: "Interlibrary book transfers by city pair and direction, 2024",
    subtitle: "Books transferred · six UK cities · London as hub",
    note: `Source: synthetic teaching data. Arcs are schematic and do not represent routes. Directions are relative to London. ${ukSource}`,
    description: "Follow the blue links out from London and the red links back toward it. The London-to-Manchester link is widest: it carries 300 books. Separate curves distinguish the two directions.",
    columns: ["Origin", "Destination", "Books"],
    rows: [["London", "Manchester", 300], ["Manchester", "London", 200], ["London", "Edinburgh", 160], ["Edinburgh", "London", 100], ["London", "Belfast", 130], ["Belfast", "London", 80], ["London", "Cardiff", 190], ["Cardiff", "London", 150], ["London", "Newcastle", 160], ["Newcastle", "London", 110]],
    related: ["proportional-symbol-uk", "sankey-transfers", "bar-grouped-format"]
  },
  {
    id: "dorling-cartogram-europe", name: "Dorling cartogram", category: "map", level: "advanced",
    aliases: ["circle cartogram", "non-contiguous cartogram", "Dorling map"],
    summary: "Replace territories with proportional circles positioned near their original locations.",
    use: "Compare totals geographically without letting land area dominate the display.",
    avoid: "Navigation, exact distances or questions about borders. Circles shift to avoid overlap and can change apparent neighbors.",
    encoding: "Circle area encodes library memberships. Circles start at projected country centroids and move apart to prevent overlap. ISO3 codes identify countries.",
    title: "Public library memberships by country, 2024",
    subtitle: "Thousands of memberships · selected European countries · area proportional to memberships",
    note: `Source: synthetic teaching data. Circle centers are adjusted for legibility and do not retain exact positions. ${europeSource}`,
    description: "Compare the circle areas instead of the original land areas. A small country with a high synthetic total can have a larger circle than a much bigger country. ISO3 labels help locate countries whose circles have shifted.",
    columns: ["Country", "ISO3", "Memberships (thousands)"],
    rows: europe.map(({ id, name }, i) => [name, id, 425 + (i * 277 + 494) % 1475]),
    related: ["choropleth-europe", "proportional-symbol-uk", "bar-horizontal"]
  }
];
