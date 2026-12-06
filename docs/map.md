# Globe geometry

The desktop map uses Natural Earth's 1:50m Admin 0 Countries layer. The mobile map uses the coarser 1:110m layer, supplemented with desktop polygons for jurisdictions the coarser layer omits. Both files contain the source's de facto boundaries and feature names. [Natural Earth 50m](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/) · [Natural Earth 110m](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/) · [Public domain terms](https://www.naturalearthdata.com/about/terms-of-use/)

The assets derive from release v5.1.2 of Natural Earth's vector repository. The conversion retains polygon rings, islands, holes, winding and shared boundary coordinates. Most coordinates use four decimal places. The supplementary map units retain five, and a tiny ring near North Korea's coast retains the original precision. Each feature has an English name and a three-letter join key. Where the source has no ISO code, the key uses Natural Earth's ADM0_A3 identifier. [Source GeoJSON files](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson)

| Asset | Features | Vertices including ring closure | Size with gzip |
| --- | ---: | ---: | ---: |
| 110m.json | 254 | 13,297 | 94 KiB |
| 50m.json | 254 | 99,778 | 673 KiB |

The directory covers all 249 ISO-coded countries and territories, plus five additional areas represented separately by Natural Earth. The directory and both maps use the same three-letter identifiers. Map-unit geometry separates overseas areas such as French Guiana and Caribbean Netherlands from their parent outlines. Small territories omitted at 1:50m use 1:10m polygons. The U.S. Outlying Islands and Svalbard & Jan Mayen each group their constituent islands under one code. [UN country and area codes](https://unstats.un.org/unsd/methodology/m49/overview/) · [Natural Earth map units](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-details/)

Every tracked country and territory has a unique matching code at both resolutions. Each ring closes, has at least three distinct positions, and stays within longitude and latitude bounds.
