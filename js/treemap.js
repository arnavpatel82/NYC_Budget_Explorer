import { config, formatDollar, formatPercent } from "./config.js";
import { clearSvg, drawEmptyState } from "./helpers.js";

const color = d3.scaleDiverging(d3.interpolateRgbBasis([
  config.colors.lower,
  config.colors.unchanged,
  config.colors.higher
])).domain([-1, 0, 1]).clamp(true);

function fillForAgency(agency) {
  if (!agency.adopted) return "#cbd5e1";
  return color((agency.modified - agency.adopted) / agency.adopted);
}

export function renderTreemap({ agencies, selectedAgencyId, onAgencySelect }) {
  const svg = clearSvg("#treemap");
  const { width, height, padding } = config.treemap;
  const cityTotal = d3.sum(agencies, (agency) => Math.max(0, agency.modified));

  if (!agencies.length) {
    drawEmptyState(svg, "No agencies available for this fiscal year.", width, height);
    return;
  }

  const root = d3.hierarchy({ children: agencies })
    .sum((agency) => Math.max(0, agency.modified))
    .sort((a, b) => d3.descending(a.value, b.value));

  d3.treemap().size([width, height]).paddingOuter(padding).paddingInner(2).round(true)(root);

  const cells = svg.append("g")
    .selectAll("g")
    .data(root.leaves())
    .join("g")
    .attr("transform", (d) => `translate(${d.x0},${d.y0})`);

  cells.append("rect")
    .attr("class", (d) => `agency-cell${d.data.agencyId === selectedAgencyId ? " agency-cell--selected" : ""}`)
    .attr("width", (d) => d.x1 - d.x0)
    .attr("height", (d) => d.y1 - d.y0)
    .attr("fill", (d) => fillForAgency(d.data))
    .attr("stroke", "#fff")
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", (d) => `Select ${d.data.agencyName}`)
    .append("title")
    .text((d) => {
      const agency = d.data;
      const change = agency.modified - agency.adopted;
      const percent = agency.adopted ? ` (${formatPercent(change / agency.adopted)})` : "";
      const share = cityTotal ? d3.format(".1%")(agency.modified / cityTotal) : "–";
      return `${agency.agencyName}\nCurrent modified: ${formatDollar(agency.modified)}\nPlanned spending: ${formatDollar(agency.adopted)}\nChange: ${change > 0 ? "+" : change < 0 ? "−" : ""}${formatDollar(Math.abs(change))}${percent}\nShare of city total: ${share}`;
    });

  cells.select("rect")
    .on("click", (_, d) => onAgencySelect(d.data.agencyId))
    .on("keydown", (event, d) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onAgencySelect(d.data.agencyId);
      }
    });

  // Names are deliberately clipped to their cells. Small agencies stay
  // interactive even when their labels are too small to read.
  const labelGroups = cells.append("g");
  labelGroups.append("clipPath")
    .attr("id", (_, i) => `dashboard-label-clip-${i}`)
    .append("rect")
    .attr("x", 4).attr("y", 4)
    .attr("width", (d) => Math.max(0, d.x1 - d.x0 - 8))
    .attr("height", (d) => Math.max(0, d.y1 - d.y0 - 8));

  labelGroups.append("text")
    .attr("class", "agency-label")
    .attr("clip-path", (_, i) => `url(#dashboard-label-clip-${i})`)
    .attr("x", 5).attr("y", 16)
    .text((d) => d.data.agencyName);

  d3.select("#treemap-legend").html(`
    <div class="treemap-legend__encoding">
      <span class="treemap-legend__title">Area: current modified budget</span>
      <span class="treemap-legend__title">Color: change from planned spending</span>
    </div>
    <div class="treemap-legend__scale" aria-label="Blue indicates a decrease from planned spending, gray indicates little or no change, orange indicates an increase from planned spending">
      <span class="treemap-legend__endpoint">−100%</span>
      <div class="treemap-legend__gradient" aria-hidden="true"></div>
      <span class="treemap-legend__endpoint">+100%</span>
    </div>
    <div class="treemap-legend__ticks"><span>Decrease</span><span>About the same</span><span>Increase</span></div>
  `);
}
