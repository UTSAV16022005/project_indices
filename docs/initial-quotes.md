# Initial quote snapshot

`server/data/bootstrap.json` contains 33 observed index quotes and 2,678 price observations sourced from Yahoo Finance on November 22, 2026, before the Saudi and Egyptian Sunday opens. The quote for each index carries its actual observation time and the exchange-local session date. The latest completed session was November 19 for Brazil, Saudi Arabia and Egypt and November 20 for the other exchanges. These records provide a dated starting point for a fresh cache. [Yahoo Finance chart response for the S&P 500](https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=5m&range=5d)

The acquisition used one month of daily bars and five days of five-minute bars. Daily history supplies the previous distinct session's close where available. For symbols without that history, the intraday response's `previousClose` supplies the reference. Same-day high, low and open come from daily bars, with intraday observations filling missing values. The sparkline includes only observed values from the quoted session and, when available, the provider's closing observation. The provider's exchange delay and publication cadence vary.

Three starter symbol mappings were corrected during acquisition.

| Exchange | Verified Yahoo identifier | Reason |
| --- | --- | --- |
| Santiago | MXIPSAPC.SN | MSCI IPSA, price return, in pesos. The starter symbol returned HTTP 404 after the September benchmark transition. |
| Buenos Aires | ^768692-ARS-STRD | MSCI MERVAL, price return, in pesos. The starter stopped updating on October 16. MSCI republishes the index on weekends. The seed uses the Friday close observed in Friday's series, with regular Buenos Aires trading observations and the published close. |
| Johannesburg | ^J200.JO | Local Top 40 Index. The starter resolves to the USD net total return variant. |

The Chilean and Argentine exchanges announced the benchmark transitions. [nuam Chile announcement](https://www.nuam.com/nuam-completa-convergencia-indices-bursatiles-chile-publicacion-de-composicion-msci-ipsa-igpa) · [BYMA launch announcement](https://www.byma.com.ar/newsroom/byma-y-msci-lanzan-nuevos-indices-que-ofrecen-acceso-al-mercado-de-acciones-argentino) · [Top 40 provider response](https://query1.finance.yahoo.com/v8/finance/chart/%5EJ200.JO?interval=5m&range=5d)
