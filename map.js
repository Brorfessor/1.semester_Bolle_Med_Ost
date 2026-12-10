const CSV_FIL = "BMO_data_map.csv";

const kategoriFarver = {
    "To go": "#FF642E",
    "Siddepladser": "#1E1E1E",
    "Lukket": "#9E9E9E"
};

// Bydele, der samles under "København" i byfilteret
const koebenhavn = ["Nørrebro", "Østerbro", "Vesterbro", "Frederiksberg", "Indre by",
    "Amager", "Nordvest", "Valby", "Sydhavn", "Christianshavn", "Reffen", "Kastrup",
    "Kastrup Lufthavn", "Charlottenlund", "Lyngby"];

// Kolonner, der skal laves om fra tekst til tal
const talKolonner = ["bolle", "smor", "ost", "kaffe", "sodt", "bmo_score",
    "kit_score", "pris_bmo", "pris_kit", "lat", "lng"];

// Laver CSV-tekst om til en liste af objekter: én linje = ét sted.
// Første linje er overskrifterne, som bliver til objektets navne (keys).
function laesCsv(tekst) {
    const linjer = tekst.trim().split(/\r?\n/);
    const overskrifter = delLinje(linjer[0]);
    return linjer.slice(1).map(linje => {
        const vaerdier = delLinje(linje);
        const sted = {};
        overskrifter.forEach((navn, i) => {
            const v = (vaerdier[i] ?? "").trim();
            // Tomme felter bliver til null, talkolonner bliver til tal
            sted[navn] = v === "" ? null : (talKolonner.includes(navn) ? Number(v) : v);
        });
        return sted;
    });
}

// Deler én CSV-linje ved kommaer – men ikke kommaer inde i "anførselstegn"
function delLinje(linje) {
    const felter = [];
    let felt = "", iCitat = false;
    for (const tegn of linje) {
        if (tegn === '"') iCitat = !iCitat;
        else if (tegn === "," && !iCitat) { felter.push(felt); felt = ""; }
        else felt += tegn;
    }
    felter.push(felt);
    return felter;
}


// 2) KORTET

const kort = L.map("kort").setView([55.685, 12.56], 12);

// Kortbilledet (tiles) kommer fra OpenStreetMap – gratis, kræver ingen nøgle.
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(kort);

// Et lag, som alle markører lægges i – så kan vi nemt rydde det ved filtrering.
const markoerLag = L.layerGroup().addTo(kort);

// Laver en markør (en farvet ost-prik) i kategoriens farve
function lavIkon(kategori) {
    const farve = kategoriFarver[kategori] || "#FF642E";
    return L.divIcon({
        className: "",
        html: `<div class="ost-markoer" style="background:${farve}">🧀</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14]
    });
}

// 3) HJÆLPEFUNKTIONER

// Tal på dansk: 5.7 -> "5,7". null -> "–"
function dansk(tal) {
    return tal === null ? "–" : String(tal).replace(".", ",");
}

// Stjerner ud fra karakteren 0-6 (fx 4.6 -> ★★★★★☆)
function stjerner(karakter) {
    const antal = Math.min(6, Math.round(karakter ?? 0));
    return "★".repeat(antal) + "☆".repeat(6 - antal);
}

// Dato fra "2022-05-09" til "9. maj 2022"
function datoTekst(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric" });
}

// HTML-indholdet i boblen, der åbner, når man klikker på en markør
function popupHtml(sted) {
    return `
        <div class="popup">
            <h3>${sted.navn}</h3>
            <p class="score">${stjerner(sted.kit_score)} <strong>${dansk(sted.kit_score)}/6</strong></p>
            <p>📍 ${sted.by} · ${sted.kategori ?? "Ukendt"}</p>
            <table class="delkarakterer">
                <tr><td>Bolle</td><td>${dansk(sted.bolle)}</td></tr>
                <tr><td>Smør</td><td>${dansk(sted.smor)}</td></tr>
                <tr><td>Ost</td><td>${dansk(sted.ost)}</td></tr>
                <tr><td>Kaffe</td><td>${dansk(sted.kaffe)}</td></tr>
                <tr><td>Sødt</td><td>${dansk(sted.sodt)}</td></tr>
                <tr><th>BMO-score</th><th>${dansk(sted.bmo_score)}</th></tr>
            </table>
            <p>🧀 ${sted.oste_type ?? "Ukendt ost"}</p>
            <p>💰 BMO: ${sted.pris_bmo !== null ? dansk(sted.pris_bmo) + " kr." : "–"}
               · Hele sættet: ${sted.pris_kit !== null ? dansk(sted.pris_kit) + " kr." : "–"}</p>
            <p>📅 Besøgt ${datoTekst(sted.besoegt_den)}</p>
            ${sted.link ? `<p><a href="${sted.link}" target="_blank" rel="noopener">Læs anmeldelsen på Instagram →</a></p>` : ""}
        </div>`;
}

// Afstand i km mellem to punkter (Haversine-formlen)
function afstandKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// 4) TEGN MARKØRER + LISTE

const soegFelt = document.getElementById("soeg");
const byFilter = document.getElementById("byfilter");
const katFilter = document.getElementById("katfilter");
const liste = document.getElementById("stedliste");
const antalTekst = document.getElementById("antal");

let steder = [];        // fyldes, når CSV-filen er hentet
let minPosition = null; // sættes, når brugeren trykker "nær mig"

function visSteder() {
    const soegeord = soegFelt.value.toLowerCase();
    const valgtBy = byFilter.value;
    const valgtKat = katFilter.value;

    // Filtrér ud fra søgning (navn, bydel eller ost), by og kategori
    let synlige = steder.filter(sted =>
        (sted.navn.toLowerCase().includes(soegeord) ||
         sted.by.toLowerCase().includes(soegeord) ||
         (sted.oste_type ?? "").toLowerCase().includes(soegeord)) &&
        (valgtBy === "alle" || sted.region === valgtBy) &&
        (valgtKat === "alle" || sted.kategori === valgtKat)
    );

    // Sortér efter afstand, hvis vi kender brugerens position – ellers efter karakter
    if (minPosition) {
        synlige.forEach(s => s.afstand = afstandKm(minPosition.lat, minPosition.lng, s.lat, s.lng));
        synlige.sort((a, b) => a.afstand - b.afstand);
    } else {
        synlige.sort((a, b) => (b.kit_score ?? 0) - (a.kit_score ?? 0));
    }

    markoerLag.clearLayers();
    liste.innerHTML = "";

    synlige.forEach(sted => {
        const markoer = L.marker([sted.lat, sted.lng], { icon: lavIkon(sted.kategori) })
            .bindPopup(popupHtml(sted), { maxWidth: 300 })
            .addTo(markoerLag);

        const li = document.createElement("li");
        li.style.borderLeftColor = kategoriFarver[sted.kategori] || "#FF642E";
        const afstandTekst = minPosition ? ` · ${sted.afstand.toFixed(1)} km væk` : "";
        li.innerHTML = `
            <div class="navn">${sted.navn}</div>
            <div class="info">${sted.by} · ${dansk(sted.kit_score)}/6${afstandTekst}</div>`;
        li.addEventListener("click", () => {
            kort.flyTo([sted.lat, sted.lng], 15);
            // Åbn popup'en, når kortet er færdigt med at flyve
            kort.once("moveend", () => markoer.openPopup());
        });
        liste.appendChild(li);
    });

    antalTekst.textContent = synlige.length === 1 ? "1 sted vist" : `${synlige.length} steder vist`;
}


// 5) FILTRE

function fyldDropdown(select, vaerdier) {
    vaerdier.forEach(v => {
        const option = document.createElement("option");
        option.value = v;
        option.textContent = v;
        select.appendChild(option);
    });
}

soegFelt.addEventListener("input", visSteder);
katFilter.addEventListener("change", visSteder);
byFilter.addEventListener("change", () => {
    visSteder();
    // Zoom kortet ind på de steder, der er tilbage
    const punkter = markoerLag.getLayers().map(m => m.getLatLng());
    if (punkter.length) kort.fitBounds(L.latLngBounds(punkter), { padding: [40, 40], maxZoom: 14 });
});


// 6) "VIS STEDER NÆR MIG"

document.getElementById("naerMig").addEventListener("click", () => {
    if (!navigator.geolocation) {
        alert("Din browser understøtter ikke placering.");
        return;
    }
    navigator.geolocation.getCurrentPosition(
        pos => {
            minPosition = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            L.circleMarker([minPosition.lat, minPosition.lng], {
                radius: 9, color: "#1e6fd9", fillOpacity: 0.8
            }).addTo(kort).bindPopup("Du er her").openPopup();
            kort.setView([minPosition.lat, minPosition.lng], 13);
            visSteder();
        },
        () => alert("Kunne ikke finde din placering. Tillad placering i browseren.")
    );
});


// 7) START: hent CSV-filen, gør dataene klar og tegn kortet
//    fetch() henter filen. Det tager lidt tid, derfor .then().

fetch(CSV_FIL)
    .then(svar => {
        if (!svar.ok) throw new Error(`Kunne ikke hente ${CSV_FIL} (${svar.status})`);
        return svar.text();
    })
    .then(tekst => {
        const alle = laesCsv(tekst);

        // Kun steder med koordinater kan vises på kortet
        steder = alle.filter(s => s.lat !== null && s.lng !== null);
        const udenKoordinater = alle.filter(s => s.lat === null || s.lng === null);
        if (udenKoordinater.length) {
            console.warn("Mangler koordinater:", udenKoordinater.map(s => s.navn).join(", "));
        }

        // Region til byfilteret: alle bydele i København samles under ét
        steder.forEach(s => s.region = koebenhavn.includes(s.by) ? "København" : s.by);

        const regioner = [...new Set(steder.map(s => s.region))]
            .sort((a, b) => a === "København" ? -1 : b === "København" ? 1 : a.localeCompare(b, "da"));
        fyldDropdown(byFilter, regioner);
        fyldDropdown(katFilter, Object.keys(kategoriFarver));

        visSteder();
    })
    .catch(fejl => {
        antalTekst.textContent = "Kunne ikke indlæse data. Åbn siden via WebStorms server.";
        console.error(fejl);
    });
