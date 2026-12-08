//Lav csv filen om til tekst som kan ses inde i console.
async function getData() {
    const response = await fetch("BMO_data_renset.csv");
    const text = await response.text();

    //Vi skal have fjernet det sidste linjeskift da den laver det efter skiftet om til en tom streng i split().
    const trimText = text.trim()

    //Split linjerne op efter linjeskift.
    const lines = trimText.split("\r\n")

    //vælg det sidste element i array'et og lav det om til en string via stringify.
    //console.log(JSON.stringify(lines[lines.length -1]))
    //console.log(lines[0])

    //Første element i array'et skal vi ikke have med, dermed bruger vi slice() til at lave et nyt array fra index[1] og så slutter den ved det sidste. Grunden til at den stopper ved det sidste er at vi ikke har givet slice() et sted at stoppe, som man feks kan gøre ved at skrive lines.slice(1, 120), men så er koden ikke fleksibel hvis der bliver tilføjet mere data i csv filen på et senere tidspunkt.
    const header = lines[0]
    const rows = lines.slice(1)

    //Del den første række op i et array med værdier.
    //const currentRowValues = rows[0].split(",")

    //Del header op i elementer lige som rows.
    const currentHeaderKeys = header.split(",")

    const bmoPlaces = []

    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
        const currentRowValues = rows[rowIndex].split(",")
        const cardInfo = {}

        //Dette loop tjekker og sætter værdierne sammen med header keys. Værdierne skal tjekkes og laves om da nogle af dem står som "4" hvor denne værdi er et string som skal laves om til et tal. Og nogle steder hvor der ikke er nogen pris som "", skal Dette laves om til null værdi og ikke 0, ellers vil den billigste pris blive en af dem som står som "".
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

async function start() {
    const bmoPlaces = await getData()
    console.log(bmoPlaces)
}
start()



