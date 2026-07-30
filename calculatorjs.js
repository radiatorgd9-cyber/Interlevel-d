let maps = [];
let playstyles = {};
let slotDefinitions = [];
let dataLoaded = false;

const level = document.getElementById("level");
const slotContainer = document.getElementById("slotContainer");

const ACCURACY_EXPONENT = 1.2;
const FINAL_MULTIPLIER = 0.5;

slotDefinitions = buildSlotDefinitions();
renderSlots();

function formatPlaystyle(value) {
    return String(value || "-")
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
}

function normalizePattern(value) {
    return String(value || "")
        .trim()
        .toLowerCase();
}

function getMapPatterns(map) {
    if (Array.isArray(map?.patterns) && map.patterns.length) {
        return map.patterns.map(normalizePattern).filter(Boolean);
    }

    if (map?.playstyle) {
        return [normalizePattern(map.playstyle)];
    }

    return [];
}

function buildSlotDefinitions() {
    const fixedPatterns = ["stream", "jumpstream", "jack", "handstream"];
    return fixedPatterns.map((pattern) => ({
        id: pattern,
        pattern,
        selectedMap: null,
        rate: 1,
        accuracy: 100,
        searchValue: ""
    }));
}

function renderSlots() {
    if (!slotContainer) return;

    slotContainer.innerHTML = slotDefinitions.map((slot) => `
        <div class="slot-card" data-slot-id="${slot.id}">
            <button type="button" class="slot-header-btn" data-slot-id="${slot.id}">
                <span class="slot-header-title">${formatPlaystyle(slot.pattern)}</span>
                <span class="slot-header-state">Waiting</span>
            </button>

            <div class="slot-search-wrap">
                <input type="text" class="slot-search" placeholder="Search ${formatPlaystyle(slot.pattern)}..." autocomplete="off">
                <div class="slot-suggestions suggestions" aria-live="polite"></div>
            </div>

            <div class="slot-selected">
                <span class="slot-empty">No song selected</span>
            </div>

            <div class="slot-input-row">
                <div class="field field-inline">
                    <label>Rate</label>
                    <input type="number" class="slot-rate" step="0.05" value="${slot.rate}">
                </div>
                <div class="field field-inline">
                    <label>Accuracy</label>
                    <input type="number" class="slot-acc" step="0.01" value="${slot.accuracy}">
                </div>
            </div>

        </div>
    `).join("");

    slotDefinitions.forEach((slot) => {
        const card = slotContainer.querySelector(`[data-slot-id="${slot.id}"]`);
        if (!card) return;

        slot.card = card;
        slot.searchInput = card.querySelector(".slot-search");
        slot.suggestions = card.querySelector(".slot-suggestions");
        slot.selectedDisplay = card.querySelector(".slot-selected");
        slot.rateInput = card.querySelector(".slot-rate");
        slot.accInput = card.querySelector(".slot-acc");
        slot.headerButton = card.querySelector(".slot-header-btn");

        slot.searchInput.addEventListener("input", (event) => {
            slot.searchValue = event.target.value;
            updateSuggestions(slot);
        });

        slot.searchInput.addEventListener("focus", () => updateSuggestions(slot));

        slot.rateInput.addEventListener("input", () => {
            slot.rate = Number(slot.rateInput.value) || 1;
        });

        slot.accInput.addEventListener("input", () => {
            slot.accuracy = Number(slot.accInput.value) || 98.5;
        });

        slot.headerButton.addEventListener("click", () => {
            if (slot.selectedMap) {
                clearSelection(slot);
            } else {
                slot.searchInput.focus();
                updateSuggestions(slot);
            }
        });

        slot.searchInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                calculate();
            }
        });

        slot.rateInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                calculate();
            }
        });

        slot.accInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                calculate();
            }
        });

        renderSlot(slot);
    });
}

function renderSlot(slot) {
    const card = slot.card;
    if (!card) return;

    card.classList.toggle("is-selected", Boolean(slot.selectedMap));

    if (slot.selectedMap) {
        slot.selectedDisplay.innerHTML = `
            <div class="slot-song-title">${slot.selectedMap.name}</div>
            <div class="slot-song-artist">${slot.selectedMap.artist || "-"}</div>
            <div class="slot-meta-row">
                <div class="slot-meta-box">
                    <span>Difficulty</span>
                    <strong>${slot.selectedMap.difficulty || "-"}</strong>
                </div>
                <div class="slot-meta-box">
                    <span>BPM</span>
                    <strong>${slot.selectedMap.bpm ?? "-"}</strong>
                </div>
            </div>
            <div class="slot-mapper">${slot.selectedMap.mapper || "-"}</div>
        `;
        slot.searchInput.value = slot.selectedMap.name || "";
    } else {
        slot.selectedDisplay.innerHTML = '<span class="slot-empty">No song selected</span>';
        slot.searchInput.value = slot.searchValue || "";
    }

    const headerState = slot.selectedMap ? "Deselect" : "Select";
    slot.headerButton.querySelector(".slot-header-state").textContent = headerState;
    slot.headerButton.classList.toggle("is-selected", Boolean(slot.selectedMap));
    slot.rateInput.value = slot.rate;
    slot.accInput.value = slot.accuracy;
}

function isMapAssignedElsewhere(map, currentSlotId) {
    return slotDefinitions.some((slot) => slot.id !== currentSlotId && slot.selectedMap?.id === map.id);
}

function updateSuggestions(slot, query = slot.searchInput.value) {
    if (!dataLoaded) {
        slot.suggestions.innerHTML = '<div class="suggestion">Loading data...</div>';
        slot.suggestions.style.display = "block";
        slot.suggestions.classList.add("is-open");
        return;
    }

    const searchTerm = query.trim().toLowerCase();
    slot.suggestions.innerHTML = "";

    const availableMaps = maps.filter((map) => {
        const patterns = getMapPatterns(map);
        const matchesPattern = patterns.includes(slot.pattern);
        const notUsedElsewhere = !isMapAssignedElsewhere(map, slot.id);
        return matchesPattern && notUsedElsewhere;
    });

    const filteredMaps = availableMaps.filter((map) => {
        const searchableText = [
            map.name,
            map.difficulty,
            map.artist,
            map.mapper,
            ...(map.tags || [])
        ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

        return searchableText.includes(searchTerm);
    });

    if (!searchTerm) {
        slot.suggestions.style.display = "none";
        slot.suggestions.classList.remove("is-open");
        return;
    }

    if (!filteredMaps.length) {
        slot.suggestions.innerHTML = '<div class="suggestion">No maps found</div>';
        slot.suggestions.style.display = "block";
        slot.suggestions.classList.add("is-open");
        return;
    }

    filteredMaps.slice(0, 5).forEach((map) => {
        const suggestion = document.createElement("button");
        suggestion.type = "button";
        suggestion.className = "suggestion";
        suggestion.textContent = `${map.name} — ${map.difficulty}`;
        suggestion.addEventListener("click", () => selectSlotMap(slot, map));
        slot.suggestions.appendChild(suggestion);
    });

    slot.suggestions.style.display = "block";
    slot.suggestions.classList.add("is-open");
}

function selectSlotMap(slot, map) {
    slot.selectedMap = map;
    slot.searchValue = map.name || "";
    slot.suggestions.innerHTML = "";
    slot.suggestions.style.display = "none";
    slot.suggestions.classList.remove("is-open");
    renderSlot(slot);
}

function clearSelection(slot) {
    slot.selectedMap = null;
    slot.searchValue = "";
    renderSlot(slot);
}

async function loadData() {
    try {
        const baseUrl = new URL("./", window.location.href);
        const [selectedImportResponse, playstylesResponse] = await Promise.all([
            fetch(new URL("selected_import.json", baseUrl)),
            fetch(new URL("playstyles.json", baseUrl))
        ]);

        const selectedImportData = await selectedImportResponse.json();
        const playstylesData = await playstylesResponse.json();

        maps = Array.isArray(selectedImportData) ? selectedImportData : [];
        playstyles = Object.fromEntries(
            Object.entries(playstylesData).map(([key, value]) => [String(key).toLowerCase(), value])
        );

        slotDefinitions = buildSlotDefinitions();
        dataLoaded = true;
        renderSlots();
    } catch (error) {
        console.error("Failed to load calculator data:", error);
        dataLoaded = false;
    }
}

document.getElementById("calculate").addEventListener("click", calculate);

document.addEventListener("click", (event) => {
    if (!event.target.closest(".slot-card")) {
        slotDefinitions.forEach((slot) => {
            slot.suggestions.style.display = "none";
            slot.suggestions.classList.remove("is-open");
        });
    }
});

function calculate() {
    if (!dataLoaded) {
        level.textContent = "--";
        return;
    }

    const incompleteSlot = slotDefinitions.find((slot) => !slot.selectedMap);
    if (incompleteSlot) {
        level.textContent = "--";
        return;
    }

    let total = 0;

    for (const slot of slotDefinitions) {
        const bpm = Number(slot.selectedMap.bpm);
        const rate = Number(slot.rateInput.value);
        const accuracy = Number(slot.accInput.value);

        const normalizedPattern = normalizePattern(slot.selectedMap.playstyle || slot.pattern);
        const multiplier = playstyles[normalizedPattern];

        if (!multiplier) {
            level.textContent = "--";
            return;
        }

        const effectiveBpm = bpm * rate * multiplier;

        total +=
            effectiveBpm +
            accuracy * Math.pow(effectiveBpm / 100, 1.2);
    }

    const interlevel = total * 0.5;

    level.textContent = interlevel.toFixed(2);
}

loadData();