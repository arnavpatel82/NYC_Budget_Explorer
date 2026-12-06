import { config, formatDollar } from "./config.js";
import { clearSvg, drawEmptyState } from "./helpers.js";

export function renderTrendLine({ trend, selectedAgency, selectedFY }) {
  const svg = clearSvg("#trend-line");
  const { width, height } = config.trend;
  const margin = { top: 24, right: 20, bottom: 42, left: 76 };

  if (!selectedAgency) {
    drawEmptyState(svg, "Select an agency in the treemap to view its history.", width, height);
    return;
  }

  if (!trend.length) {
    drawEmptyState(svg, "No budget history available for this agency.", width, height);
    return;
  }

  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const [minYear, maxYear] = d3.extent(trend, (d) => d.fiscalYear);
  const x = d3.scaleLinear()
    .domain(minYear === maxYear ? [minYear - 1, maxYear + 1] : [minYear, maxYear])
    .range([0, innerWidth]);
  const maxAmount = d3.max(trend, (d) => Math.max(d.adopted, d.modified)) || 1;
  const y = d3.scaleLinear()
    .domain([0, maxAmount])
    .nice()
    .range([innerHeight, 0]);

  const plot = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
  const formatCompact = (value) => d3.format("~s")(value).replace("G", "B");

  plot.append("g")
    .attr("class", "grid-lines")
    .call(d3.axisLeft(y).ticks(4).tickSize(-innerWidth).tickFormat(formatCompact));

  plot.append("g")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x).ticks(Math.min(trend.length, 11)).tickFormat((year) => (
      Number.isInteger(year) ? `FY${year}` : ""
    )));

  // Shade the difference between planned and current modified budgets.
  // The CSS classes keep these colors editable alongside the line colors.
  const changeArea = (edge) => d3.area()
    .x((d) => x(d.fiscalYear))
    .y0((d) => y(d.adopted))
    .y1((d) => y(edge(d.adopted, d.modified)));

  plot.append("path")
    .datum(trend)
    .attr("class", "trend-gap trend-gap--raised")
    .attr("d", changeArea(Math.max));
  plot.append("path")
    .datum(trend)
    .attr("class", "trend-gap trend-gap--cut")
    .attr("d", changeArea(Math.min));

  const selected = trend.find((d) => d.fiscalYear === selectedFY);
  if (selected) {
    const selectedX = x(selectedFY);
    plot.append("line")
      .attr("class", "trend-selected-fy")
      .attr("x1", selectedX)
      .attr("x2", selectedX)
      .attr("y1", -8)
      .attr("y2", innerHeight);
  }

  const series = [
    { key: "adopted", label: "Planned spending" },
    { key: "modified", label: "Current modified spending" }
  ];
  const line = d3.line()
    .defined((d) => Number.isFinite(d.value))
    .x((d) => x(d.fiscalYear))
    .y((d) => y(d.value));

  for (const item of series) {
    const values = trend.map((d) => ({ fiscalYear: d.fiscalYear, value: d[item.key] }));
    plot.append("path")
      .datum(values)
      .attr("class", `trend-line trend-line--${item.key}`)
      .attr("d", line);

    const points = plot.selectAll(`circle.point-${item.key}`)
      .data(values)
      .join("circle")
      .attr("class", `trend-point point-${item.key}`)
      .attr("cx", (d) => x(d.fiscalYear))
      .attr("cy", (d) => y(d.value))
      .attr("r", 3.2);

    // Native SVG titles provide point details without adding a custom tooltip.
    points.append("title")
      .text((d) => `FY ${d.fiscalYear} ${item.label}: ${formatDollar(d.value)}`);
  }

  if (selected) {
    const selectedX = x(selectedFY);
    const header = plot.append("text")
      .attr("class", "trend-selected-value")
      .attr("x", 0)
      .attr("y", -11);
    header.append("tspan")
      .attr("class", "trend-selected-value__year")
      .text(`FY${selectedFY}`);
    header.append("tspan")
      .attr("class", "trend-selected-value__planned")
      .attr("dx", 12)
      .text(`Planned ${formatDollar(selected.adopted)}`);
    header.append("tspan")
      .attr("class", "trend-selected-value__modified")
      .attr("dx", 12)
      .text(`Current ${formatDollar(selected.modified)}`);

    for (const item of series) {
      plot.append("circle")
        .attr("class", `trend-selected-dot trend-selected-dot--${item.key}`)
        .attr("cx", selectedX)
        .attr("cy", y(selected[item.key]))
        .attr("r", 6.2);
    }
  }

  const legend = svg.append("g")
    .attr("class", "trend-legend")
    .attr("transform", `translate(${margin.left},${height - 8})`);
  const lineEntry = (label, className, xPosition) => {
    const entry = legend.append("g").attr("transform", `translate(${xPosition},0)`);
    entry.append("line")
      .attr("class", `trend-legend__swatch ${className}`)
      .attr("x1", 0).attr("x2", 18).attr("y1", 0).attr("y2", 0);
    entry.append("text").attr("x", 24).attr("y", 4).text(label);
  };
  const areaEntry = (label, className, xPosition) => {
    const entry = legend.append("g").attr("transform", `translate(${xPosition},0)`);
    entry.append("rect").attr("class", className)
      .attr("x", 0).attr("y", -5).attr("width", 12).attr("height", 10);
    entry.append("text").attr("x", 18).attr("y", 4).text(label);
  };

  const legendEntries = [
    { label: "Planned", type: "line", className: "trend-legend__swatch--adopted", width: 70 },
    { label: "Current modified", type: "line", className: "trend-legend__swatch--modified", width: 130 },
    { label: "Increase", type: "area", className: "trend-legend__swatch--raised", width: 70 },
    { label: "Decrease", type: "area", className: "trend-legend__swatch--cut", width: 75 },
    { label: "Selected FY", type: "line", className: "trend-legend__swatch--selected", width: 90 }
  ];
  const slotWidth = innerWidth / legendEntries.length;
  legendEntries.forEach((entry, index) => {
    const xPosition = index * slotWidth + Math.max(0, (slotWidth - entry.width) / 2);
    if (entry.type === "area") areaEntry(entry.label, entry.className, xPosition);
    else lineEntry(entry.label, entry.className, xPosition);
  });
}
