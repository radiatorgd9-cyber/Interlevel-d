let maps = [];
let playstyles = {};
let selectedMap = null;
let dataLoaded = false;
let dataError = "";

const rateInput = document.getElementById("rate");
const accInput = document.getElementById("acc");
const level = document.getElementById("level");
const searchInput = document.getElementById("mapSearch");
const suggestions = document.getElementById("suggestions");
const suggestionTemplate = document.getElementById("suggestionTemplate");
const mapInfoFields = Array.from(document.querySelectorAll("#mapInfo [data-field]"));

async function loadData() {
    try {
        const [chartsResponse, playstylesResponse] = await Promise.all([
            fetch("./charts.json"),
            fetch("./playstyles.json")
        ]);

        if (!chartsResponse.ok) throw new Error("charts.json could not be loaded");
        if (!playstylesResponse.ok) throw new Error("playstyles.json could not be loaded");

        const chartsData = await chartsResponse.json();
        const playstylesData = await playstylesResponse.json();

        maps = Array.isArray(chartsData) ? chartsData : [];
        playstyles = Object.fromEntries(
            Object.entries(playstylesData).map(([key, value]) => [String(key).toLowerCase(), value])
        );

        dataLoaded = true;
        dataError = "";
        updateSuggestions();
    } catch (error) {
        console.error("Failed to load calculator data:", error);
        dataLoaded = false;
        dataError = "Unable to load chart data. Please refresh the page or run a local server.";
        suggestions.innerHTML = "";
        suggestions.style.display = "block";
        suggestions.innerHTML = `<div class="suggestion">${dataError}</div>`;
    }
}

function updateSuggestions(query = searchInput.value) {
    if (!dataLoaded) {
        suggestions.innerHTML = `<div class="suggestion">${dataError}</div>`;
        suggestions.style.display = "block";
        return;
    }

    const searchTerm = query.trim().toLowerCase();
    suggestions.innerHTML = "";

    if (!searchTerm) {
        suggestions.style.display = "none";
        return;
    }

    const filteredMaps = maps.filter((map) => {
        const searchableText = [
            map.name,
            map.difficulty,
            map.artist,
            ...(map.tags || [])
        ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

        return searchableText.includes(searchTerm);
    });

    if (!filteredMaps.length) {
        suggestions.innerHTML = '<div class="suggestion">No maps found</div>';
        suggestions.style.display = "block";
        return;
    }

    filteredMaps.slice(0, 5).forEach((map) => {
        const suggestion = suggestionTemplate.content.firstElementChild.cloneNode(true);
        suggestion.textContent = `${map.name} — ${map.difficulty}`;
        suggestion.addEventListener("click", () => selectMap(map));
        suggestions.appendChild(suggestion);
    });

    suggestions.style.display = "block";
}

function renderMapInfo(map) {
    const values = {
        name: map.name || "-",
        artist: map.artist || "-",
        difficulty: map.difficulty || "-",
        playstyle: map.playstyle || "-",
        keys: map.keys ?? "-",
        bpm: map.bpm ?? "-",
        time: map.time ?? "-"
    };

    mapInfoFields.forEach((field) => {
        const fieldName = field.dataset.field;
        field.textContent = values[fieldName] ?? "-";
    });
}

function selectMap(map) {
    selectedMap = map;
    searchInput.value = `${map.name} — ${map.difficulty}`;
    suggestions.innerHTML = "";
    suggestions.style.display = "none";

    renderMapInfo(map);
    level.textContent = "0.00";
}

searchInput.addEventListener("input", (event) => updateSuggestions(event.target.value));

document.getElementById("calculate").addEventListener("click", calculate);

document.addEventListener("click", (event) => {
    if (!event.target.closest(".field")) {
        suggestions.style.display = "none";
    }
});

function calculate() {
    if (!dataLoaded) {
        level.textContent = "Data unavailable";
        return;
    }

    if (!selectedMap) {
        level.textContent = "Select a map";
        return;
    }

    const rate = Number(rateInput.value);
    const accuracy = Number(accInput.value) / 100;
    const normalizedPlaystyle = String(selectedMap.playstyle || "").toLowerCase();
    const multiplier = playstyles[normalizedPlaystyle];

    if (!multiplier) {
        level.textContent = "Unsupported playstyle";
        return;
    }

    const result =
        (multiplier * selectedMap.time) / 100 +
        ((selectedMap.bpm / 100) * (rate / 2)) +
        multiplier * Math.pow(accuracy, 5);

    level.textContent = result.toFixed(2);
}

loadData();