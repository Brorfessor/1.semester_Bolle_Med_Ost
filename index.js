



//Lav csv filen om til tekst som kan ses inde i console.
async function hentData() {
    const response = await fetch("BMO_data_renset.csv");
    const text = await response.text();
    console.log(text);

    //Vi skal have fjernet det sidste linjeskift da den laver det efter skiftet om til en tom streng i split().
    const trimText = text.trim()

    //Split linjerne op efter linjeskift.
    const lines = trimText.split("\r\n")

    //vælg det sidste element i array'et og lav det om til en string via stringify.
    console.log(JSON.stringify(lines[lines.length -1]))
    console.log(lines[0])

    //Første element i array'et skal vi ikke have med, dermed bruger vi slice() til at lave
    //et nyt array fra index[1] og så slutter den ved det sidste.
    //Grunden til at den stopper ved det sidste er at vi ikke har givet slice() et sted at
    //stoppe, som man feks kan gøre ved at skrive lines.slice(1, 120), men så er koden ikke fleksibel
    //hvis der bliver tilføjet mere data i csv filen på et senere tidspunkt.
    const header = lines[0]
    const rows = lines.slice(1)
    console.log(header)
    console.log(rows)

    //Del den første række op i et array med værdier.
    const currentRowValues = rows[0].split(",")
    console.log(currentRowValues)


}
hentData();




