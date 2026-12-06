import { config, formatDollar } from "./config.js";
import { clearSvg, drawEmptyState } from "./helpers.js";

export function renderBarGraph({ units, selectedAgency }) {
  const svg = clearSvg("#bar-graph");
  const { width, height } = config.bar;
  const margin = { top: 8, right: 16, bottom: 28, left: 168 };

  if (!selectedAgency) {
    drawEmptyState(svg, "Select an agency in the treemap to compare its units.", width, height);
    return;
  }

  const sortedUnits = units.slice().sort((a, b) => {
    const aOther = a.unitNumber === "OTHER" || a.unitName.toLowerCase() === "other units";
    const bOther = b.unitNumber === "OTHER" || b.unitName.toLowerCase() === "other units";
    if (aOther !== bOther) return aOther ? 1 : -1;
    return d3.descending(a.modified, b.modified) || d3.ascending(a.unitRank, b.unitRank);
  });
  if (!sortedUnits.length) {
    drawEmptyState(svg, "No unit data for this agency and fiscal year.", width, height);
    return;
  }

  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const maxAmount = d3.max(sortedUnits, (d) => Math.max(d.adopted, d.modified)) || 1;
  const x = d3.scaleLinear().domain([0, maxAmount]).nice().range([0, innerWidth]);
  const y = d3.scaleBand().domain(sortedUnits.map((d) => d.unitNumber))
    .range([0, innerHeight]).padding(0.12);
  const plot = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

  const rows = plot.selectAll("g.unit-row").data(sortedUnits).join("g")
    .attr("class", "unit-row")
    .attr("transform", (d) => `translate(0,${y(d.unitNumber)})`);
  rows.append("title").text((d) => `${d.unitName}\nAdopted: ${formatDollar(d.adopted)}\nCurrent modified: ${formatDollar(d.modified)}`);

  const barHeight = Math.min(10, (y.bandwidth() - 4) / 2);
  rows.append("line").attr("class", "unit-planned-line")
    .attr("x1", 0).attr("x2", (d) => x(d.adopted))
    .attr("y1", (y.bandwidth() - barHeight) / 2)
    .attr("y2", (y.bandwidth() - barHeight) / 2);
  rows.append("rect").attr("class", "unit-bar unit-bar--modified")
    .attr("x", 0).attr("y", (y.bandwidth() + 2) / 2)
    .attr("width", (d) => x(d.modified)).attr("height", barHeight);

  rows.append("text").attr("class", "unit-label")
    .attr("x", -8).attr("y", y.bandwidth() / 2).attr("text-anchor", "end")
    .attr("dominant-baseline", "middle")
    .text((d) => d.unitName.length > 24 ? `${d.unitName.slice(0, 23)}…` : d.unitName)
    .append("title")
    .text((d) => `${d.unitName}\nAdopted: ${formatDollar(d.adopted)}\nCurrent modified: ${formatDollar(d.modified)}`);

  plot.append("g").attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x).ticks(4).tickFormat((value) => d3.format("~s")(value).replace("G", "B")));

  const legend = svg.append("g").attr("class", "bar-legend")
    .attr("transform", `translate(${margin.left},${height - 4})`);
  legend.append("line").attr("class", "bar-legend__planned")
    .attr("x1", 0).attr("x2", 12).attr("y1", 4).attr("y2", 4);
  legend.append("text").attr("x", 17).attr("y", 8).text("Planned spending");
  legend.append("rect").attr("class", "bar-legend__modified").attr("x", 125).attr("width", 12).attr("height", 8);
  legend.append("text").attr("x", 142).attr("y", 8).text("Current modified spending");
}
