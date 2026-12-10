// Lav csv filen om til tekst som kan ses inde i console.
async function getData() {
    const response = await fetch("BMO_data_renset.csv");
    const text = await response.text();

    // Vi skal have fjernet det sidste linjeskift da den laver det efter skiftet om til en tom streng i split().
    const trimText = text.trim()

    // Split linjerne op efter linjeskift.
    const lines = trimText.split(/\r?\n/)

    // vælg det sidste element i array'et og lav det om til en string via stringify.
    // console.log(JSON.stringify(lines[lines.length -1]))
    // console.log(lines[0])

    // Første element i array'et skal vi ikke have med, dermed bruger vi slice() til at lave et nyt array fra index[1] og så slutter den ved det sidste. Grunden til at den stopper ved det sidste er at vi ikke har givet slice() et sted at stoppe, som man feks kan gøre ved at skrive lines.slice(1, 120), men så er koden ikke fleksibel hvis der bliver tilføjet mere data i csv filen på et senere tidspunkt.
    const header = lines[0]
    const rows = lines.slice(1)

    // Del den første række op i et array med værdier.
    // const currentRowValues = rows[0].split(",")

    // Del header op i elementer lige som rows.
    const currentHeaderKeys = header.split(",")

    const bmoPlaces = []

    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
        const currentRowValues = rows[rowIndex].split(",")
        const cardInfo = {}

        // Dette loop tjekker og sætter værdierne sammen med header keys. Værdierne skal tjekkes og laves om da nogle af dem står som "4" hvor denne værdi er et string som skal laves om til et tal. Og nogle steder hvor der ikke er nogen pris som "", skal Dette laves om til null værdi og ikke 0, ellers vil den billigste pris blive en af dem som står som "".
        for (let i = 0; i < currentHeaderKeys.length; i++) {

            let currentValue = currentRowValues[i]
            if (currentValue === "") {
                currentValue = null

            } else if (isNaN(currentValue) === false) {
                currentValue = Number(currentValue)

            }
            cardInfo[currentHeaderKeys[i]] = currentValue
        }
        bmoPlaces.push(cardInfo)
    }
    return bmoPlaces

}

// Hjælpefunktion: laver ét HTML-element med en class og en tekst.
// textContent sætter teksten ind som almindelig tekst, aldrig som HTML-kode.
// Derfor kan indholdet ikke blive til kode, der bliver kørt (beskytter mod XSS).
function makeElement(tag, className, text) {
    const element = document.createElement(tag)
    if (className) {
        element.className = className
    }
    if (text !== undefined) {
        element.textContent = text
    }
    return element
}

// Laver en lille kasse med en mærkat og et tal, fx "Bolle" og "2".
// Bruges både til BMO/KIT-scorerne og til de fem kategorier.
function makeLabelValue(boxClass, label, value) {
    const box = makeElement("div", boxClass)
    box.append(makeElement("span", "label", label))
    box.append(makeElement("span", "value", value))
    return box
}

// Laver ét kort ud fra ét sted (place) og giver kortet tilbage som et element.
function createCard(place) {
    const card = makeElement("article", "card")

    // Toppen: navn og bydel
    const top = makeElement("div", "top")
    top.append(makeElement("h3", null, place.navn))
    top.append(makeElement("span", null, place.by))

    // Scorerne: BMO og KIT
    const scores = makeElement("div", "scores")
    scores.append(makeLabelValue("score", "BMO-score", place.bmo_score))
    scores.append(makeLabelValue("score", "KIT-score", place.kit_score))

    // De fem kategorier
    const stats = makeElement("div", "stats")
    stats.append(makeLabelValue("stat", "Bolle", place.bolle))
    stats.append(makeLabelValue("stat", "Smør", place.smor))
    stats.append(makeLabelValue("stat", "Ost", place.ost))
    stats.append(makeLabelValue("stat", "Kaffe", place.kaffe))
    stats.append(makeLabelValue("stat", "Sødt", place.sodt))

    // Bunden: ostetype og pris. Mangler prisen (null), skriver vi "Pris ukendt".
    let price = "Pris ukendt"
    if (place.pris_bmo !== null) {
        price = place.pris_bmo + " kr"
    }
    const bottom = makeElement("div", "bottom")
    bottom.append(makeElement("span", null, place.oste_type))
    bottom.append(makeElement("span", null, price))

    // Læg de fire dele ind i kortet i den rigtige rækkefølge
    card.append(top, scores, stats, bottom)
    return card
}

// Her gemmer vi alle stederne, så knapperne kan bruge dem senere.
let allPlaces = []

// Tegner kortene på siden ud fra en liste af steder.
function renderCards(places) {
    const main = document.querySelector("main")

    // Tøm <main>, så de gamle kort forsvinder, før de nye bliver sat ind.
    main.replaceChildren()

    for (let placeIndex = 0; placeIndex < places.length; placeIndex++) {
        main.append(createCard(places[placeIndex]))
    }
}

// Giver en ny, sorteret kopi af listen. "key" er feltet, fx "bolle" eller "pris_bmo".
function sortPlaces(key) {
    // slice() laver en kopi, så den originale liste ikke bliver ændret.
    const sorted = allPlaces.slice()

    if (key === "pris_bmo") {
        // Billigst først (lav til høj). Steder uden pris (null) kommer til sidst.
        sorted.sort(function (a, b) {
            if (a.pris_bmo === null) return 1
            if (b.pris_bmo === null) return -1
            return a.pris_bmo - b.pris_bmo
        })
    } else {
        // Højeste karakter først (høj til lav).
        sorted.sort(function (a, b) {
            return b[key] - a[key]
        })
    }

    return sorted
}

// Får knapperne til at sortere kortene, når man klikker på dem.
function setupButtons() {
    const buttons = document.querySelectorAll(".sort-buttons button")

    for (let buttonIndex = 0; buttonIndex < buttons.length; buttonIndex++) {
        const button = buttons[buttonIndex]

        button.addEventListener("click", function () {
            // Fjern "active" fra alle knapper, og sæt den på den, der blev klikket på.
            for (let j = 0; j < buttons.length; j++) {
                buttons[j].classList.remove("active")
            }
            button.classList.add("active")

            // Læs data-sort fra knappen, sortér og tegn kortene igen.
            const key = button.dataset.sort
            renderCards(sortPlaces(key))
        })
    }
}

// Henter dataen, gør knapperne klar og viser kortene sorteret efter BMO-score.
async function start() {
    allPlaces = await getData()
    setupButtons()
    renderCards(sortPlaces("bmo_score"))
}

start();
