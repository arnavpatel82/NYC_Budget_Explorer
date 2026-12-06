import { agenciesForYear, loadData, trendForAgency, unitsForAgency } from "./data.js";
import { renderBarGraph } from "./bar_graph.js";
import { renderTreemap } from "./treemap.js";
import { renderTrendLine } from "./trend_line.js";

const state = {
  fiscalYear: null,
  selectedAgencyId: null
};

const status = document.querySelector("#status");
const fiscalYearSelect = document.querySelector("#selectFY");
const resetButton = document.querySelector("#reset");

function populateFiscalYears(fiscalYears) {
  fiscalYearSelect.selectAll?.();
  fiscalYearSelect.innerHTML = fiscalYears
    .slice()
    .reverse()
    .map((year) => `<option value="${year}">FY ${year}</option>`)
    .join("");
}

async function main() {
  try {
    const model = await loadData();
    state.fiscalYear = model.fiscalYears.at(-1);
    populateFiscalYears(model.fiscalYears);
    fiscalYearSelect.value = state.fiscalYear;
    fiscalYearSelect.disabled = false;
    resetButton.disabled = false;

    function selectedAgency() {
      return agenciesForYear(model, state.fiscalYear)
        .find((agency) => agency.agencyId === state.selectedAgencyId) ?? null;
    }

    function updateViews() {
      const agencies = agenciesForYear(model, state.fiscalYear);
      const agency = selectedAgency();

      renderTreemap({
        agencies,
        selectedAgencyId: state.selectedAgencyId,
        onAgencySelect: (agencyId) => {
          state.selectedAgencyId = state.selectedAgencyId === agencyId ? null : agencyId;
          updateViews();
        }
      });

      renderTrendLine({
        trend: agency ? trendForAgency(model, agency.agencyId) : [],
        selectedAgency: agency,
        selectedFY: state.fiscalYear
      });

      renderBarGraph({
        units: agency ? unitsForAgency(model, state.fiscalYear, agency.agencyId) : [],
        selectedAgency: agency
      });

      status.textContent = agency
        ? `FY ${state.fiscalYear} · ${agency.agencyName} selected`
        : `FY ${state.fiscalYear} · select an agency in the treemap`;
    }

    fiscalYearSelect.addEventListener("change", () => {
      state.fiscalYear = Number(fiscalYearSelect.value);
      // Agency IDs are stable, but clear a selection that is absent this year.
      if (!selectedAgency()) state.selectedAgencyId = null;
      updateViews();
    });

    resetButton.addEventListener("click", () => {
      state.selectedAgencyId = null;
      updateViews();
    });

    updateViews();
  } catch (error) {
    console.error(error);
    status.textContent = `Unable to load data: ${error.message}`;
  }
}

main();
