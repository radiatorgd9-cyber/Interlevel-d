async function loadMaps() {

    const container = document.getElementById("packContainer");

    const stats = document.getElementById("mapStats");



    if (!container || !stats) {

        return;

    }



    try {

        const baseUrl = new URL("./", window.location.href);



        const response = await fetch(new URL("selectedimport.json", baseUrl));



        if (!response.ok) {

            throw new Error(`HTTP ${response.status}`);

        }



        const maps = await response.json();



        const packs = {};



        for (const map of maps) {

            (packs[map.pack] ??= []).push(map);

        }



        stats.textContent =

            `${maps.length} Ranked Charts • ${Object.keys(packs).length} Packs`;



        container.innerHTML = "";



        for (const packName of Object.keys(packs).sort()) {



            const charts = packs[packName];



            charts.sort((a, b) =>

                a.name.localeCompare(b.name) ||

                a.difficulty.localeCompare(b.difficulty)

            );



            const details = document.createElement("details");

            details.className = "pack";

            details.open = true;



            details.innerHTML = `

                <summary>${packName} (${charts.length})</summary>



                <div class="pack-content">



                    <div class="grid-header">

                        <div>Song</div>

                        <div>Difficulty</div>

                        <div>Artist</div>

                        <div>Mapper</div>

                    </div>



                    ${charts.map(chart => `

                        <div class="grid-row">

                            <div class="song">${chart.name}</div>

                            <div class="diff">${chart.difficulty}</div>

                            <div class="artist">${chart.artist}</div>

                            <div class="mapper">${chart.mapper}</div>

                        </div>

                    `).join("")}



                </div>

            `;



            container.appendChild(details);

        }



    } catch (error) {

        console.error("Failed to load ranked maps:", error);

        stats.textContent = "Failed to load ranked maps.";

    }

}



loadMaps();
