export const config = {
  treemap: { width: 760, height: 700, padding: 3 },
  trend: { width: 560, height: 310 },
  bar: { width: 560, height: 430 },
  colors: {
    lower: "#2563eb",
    unchanged: "#f3f4f6",
    higher: "#ea580c",
    selected: "#111827"
  }
};

export const formatDollar = d3.format("$,.0f");
export const formatPercent = d3.format("+.1%");
