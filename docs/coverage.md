# Market coverage

Checked on 14 December 2026 with the default configuration. The directory has 178 entries in 172 countries and territories. The server returned 116 quotes across 110 jurisdictions without API keys. Of these, 107 were current by the app's freshness checks and 9 were marked stale. These counts include delayed quotes and daily closes. Regional benchmarks appear once per participating jurisdiction, so the quote count includes shared observations. An exchange can appear in the directory without a connected index quote.

The directory includes domestic equity venues, participating jurisdictions of regional exchanges and identified listing offices. Albania, Burundi and Tajikistan have securities venues with unconfirmed current equity listings. Coverage can change as exchanges open, suspend trading or change instruments.

BRVM supplies one composite for its eight members, BVMAC supplies one for six, and the Eastern Caribbean Securities Exchange supplies one for eight. Their readings describe the regional market. MSCI country benchmarks are identified separately from local exchange indices. A calendar is shown only where the app has scheduled sessions.

## Quote availability

The app added 23 daily series. Each one was checked against the most recent two observations returned through the local history API. The sources include national exchanges, [African Xchanges](https://afx.kwayisi.org/), [KSEStocks](https://www.ksestocks.com/MarketSummary) and [ShareSansar](https://www.sharesansar.com/index-history-data). Check display and redistribution permissions before a public launch. Published charts may change or stop updating.

Of 178 entries, 145 have named benchmarks. The remaining 33 are venue or listing records with no assigned index. For the 29 unquoted named benchmarks, 10 have a candidate provider and 19 still need a verified source.

## Accounts and data sources

- For the 10 entries marked **Account candidate**, the app can request daily history from Trading Economics with a server-side `TRADING_ECONOMICS_KEY`. It checks the country, index name and returned instrument before displaying a price. The mapping has been tested with fixtures. Access and series availability need confirmation against the account. The provider describes some series as indicative. [Market catalogue](https://tradingeconomics.com/api/markets.aspx?category=index) · [API access and trial terms](https://tradingeconomics.com/api/pricing.aspx)
- Twelve Data provides a backup for 19 mapped entries. Set `TWELVE_DATA_KEY` on the server. Its Basic plan has request limits and instrument-specific entitlements. [Register](https://twelvedata.com/register) · [Plans](https://twelvedata.com/pricing)
- The free configuration uses Yahoo Finance, national and regional exchanges, and Arab Federation of Capital Markets reports. The table names the source that actually returned the observation during the check. Nasdaq Baltic is also available as a fallback for Tallinn, Riga and Vilnius. [Nasdaq Baltic index history](https://nasdaqbaltic.com/statistics/en/charts) · [BRVM bulletins](https://www.brvm.org/fr/bulletins-officiels-de-la-cote) · [BVMAC bulletins](https://www.bvm-ac.org/bulletin-officiel-de-la-cote-boc/) · [Eastern Caribbean Securities Exchange](https://www.ecseonline.com/) · [Arab Federation](https://www.arab-exchanges.org/)

### What to request from Trading Economics

Confirm access to the [stock index catalogue](https://docs.tradingeconomics.com/markets/snapshot/) and [historical daily closes](https://docs.tradingeconomics.com/markets/historical/) for these series before subscribing. Ask about website display rights if the app will be public.

| Market | Benchmark | Provider name |
| --- | --- | --- |
| Bosnia and Herzegovina | SASX-10 | SASX 10 |
| Bulgaria | SOFIX | SOFIX |
| Kazakhstan | KASE Index | KASE |
| Laos | LSX Composite | LSX Composite |
| Mongolia | MSE TOP 20 | MSE 20 |
| North Macedonia | MBI10 | MBI 10 |
| Romania | BET | BET |
| Serbia | BELEX15 | BELEX 15 |
| Slovakia | SAX | SAX |
| Ukraine | PFTS Index | PFTS |

Set `TRADING_ECONOMICS_KEY` in the repository root .env file and restart the server. Keep the credential private. The app tries available public data first and caches successful paid history requests for 12 hours. Twelve other mapped benchmarks already have a public source. Use the Data status page to check the provider and date after the first refresh.

## Directory

The reference in each row identifies the venue, benchmark or market authority. The quote column records the feed available during the check.

| Country or territory | Venue | Benchmark or listing status | Quote coverage |
| --- | --- | --- | --- |
| Albania | [Albanian Securities Exchange](https://alse.al/en/trading/) | Equity listings unconfirmed | No benchmark assigned |
| Algeria | [Algiers Stock Exchange](https://www.sgbv.dz/) | DZAIRINDEX | Algiers Stock Exchange · daily close |
| Angola | [BODIVA](https://www.bodiva.ao/bodiva/ValoresMobiliarios) | Equity listings | No benchmark assigned |
| Anguilla | [Eastern Caribbean Securities Exchange](https://www.ecseonline.com/) | EC Share Index | Eastern Caribbean Securities Exchange · daily close |
| Antigua and Barbuda | [Eastern Caribbean Securities Exchange](https://www.ecseonline.com/) | EC Share Index | Eastern Caribbean Securities Exchange · daily close |
| Argentina | [BYMA](https://www.byma.com.ar/comunicados/com19031-horarios) | MSCI MERVAL | Yahoo Finance · dated quote |
| Armenia | [Armenia Securities Exchange](https://amx.am/en/market_data/equity) | AMX Index | No connected quote |
| Australia | [ASX](https://www.asx.com.au/markets/market-resources/trading-hours-calendar/cash-market-trading-hours) | S&P/ASX 200 | Yahoo Finance · dated quote |
| Austria | [Vienna Stock Exchange](https://www.wienerborse.at/en/index/atx-AT0000999982/) | ATX | Yahoo Finance · dated quote |
| Azerbaijan | [Baku Stock Exchange](https://www.cbar.az/page-198/stock-exchange?language=en) | Equity listings | No benchmark assigned |
| Bahamas | [Bahamas International Securities Exchange](https://www.bisxbahamas.com/index-information) | BISX All Share | Bahamas International Securities Exchange · daily close |
| Bahrain | [Bahrain Bourse](https://www.arab-exchanges.org/upload/5019websiteAFCM%20Equity%20Markets%20Daily%20Indicators%20%28November%2C11%202026%29.pdf) | Bahrain All Share Index | Arab Federation of Capital Markets · daily close |
| Bangladesh | [Dhaka Stock Exchange](https://www.dse.com.bd/indices/DSEX) | DSEX | Dhaka Stock Exchange · daily close |
| Barbados | [Barbados Stock Exchange](https://bse.com.bb/) | BSE Composite | Barbados Stock Exchange · daily close |
| Belarus | [Belarusian Currency and Stock Exchange](https://mab-sng.org/en/members/belorusskaya-valyutno-fondovaya-birzha/) | Equity listings | No benchmark assigned |
| Belgium | [Euronext Brussels](https://live.euronext.com/en/product/indices/BE0389555039-XBRU) | BEL 20 | Yahoo Finance · dated quote |
| Benin | [BRVM · West Africa](https://www.brvm.org/en/node/61597) | BRVM Composite | BRVM official bulletin · daily close |
| Bermuda | [Bermuda Stock Exchange](https://www.bsx.com/bsx-index-history) | RG/BSX Index | Bermuda Stock Exchange · daily close |
| Bhutan | [Royal Securities Exchange of Bhutan](https://rsebl.org.bt/resources/indices) | Bhutan Stock Index | No connected quote |
| Bolivia | [Bolsa Boliviana de Valores](https://www.bbv.com.bo/Media/Default/Home/Resumen.pdf) | Equity listings | No benchmark assigned |
| Bosnia and Herzegovina | [Sarajevo Stock Exchange](https://www.sase.ba/v1/en-us/Market/General-Information/Indices) | SASX-10 | Account candidate · Trading Economics (SASX 10) |
| Botswana | [Botswana Stock Exchange](https://www.bse.co.bw/) | Domestic Company Index | African Xchanges · daily close |
| Brazil | [B3](https://b3.com.br/pt_br/noticias/b3-ajusta-horarios-de-negociacao-de-acoes-e-derivativos-acompanhando-fim-do-horario-de-verao-nos-eua.htm) | Ibovespa | Yahoo Finance · dated quote |
| Bulgaria | [Bulgarian Stock Exchange](https://bse-sofia.bg/en/indices/sofix) | SOFIX | Account candidate · Trading Economics (SOFIX) |
| Burkina Faso | [BRVM · West Africa](https://www.brvm.org/en/node/61597) | BRVM Composite | BRVM official bulletin · daily close |
| Burundi | [Burundi Securities Exchange](https://bse.bi/prerequis/) | Equity listings unconfirmed | No benchmark assigned |
| Cabo Verde | [Bolsa de Valores de Cabo Verde](https://bvc.cv/perguntas/bolsa-de-valores-de-cabo-verde) | Equity listings | No benchmark assigned |
| Cambodia | [Cambodia Securities Exchange](https://csx.com.kh/en) | CSX Index | No connected quote |
| Cameroon | [BVMAC · Central Africa](https://www.bvm-ac.org/la-dgtcfm-en/bvmac-history/) | BVMAC All Share Index | BVMAC official bulletin · daily close |
| Canada | [TSX](https://www.tsx.com/en/trading/calendars-and-trading-hours/calendar) | S&P/TSX Composite | Yahoo Finance · dated quote |
| Cayman Islands | [Cayman Islands Stock Exchange](https://www.csx.ky/listing/equity.asp) | Equity listings | No benchmark assigned |
| Central African Republic | [BVMAC · Central Africa](https://www.bvm-ac.org/la-dgtcfm-en/bvmac-history/) | BVMAC All Share Index | BVMAC official bulletin · daily close |
| Chad | [BVMAC · Central Africa](https://www.bvm-ac.org/la-dgtcfm-en/bvmac-history/) | BVMAC All Share Index | BVMAC official bulletin · daily close |
| Chile | [Bolsa de Santiago](https://www.bolsadesantiago.com/mercado_horarios_feriados) | MSCI IPSA | Yahoo Finance · dated quote |
| China | [SSE](https://english.sse.com.cn/start/trading/schedule/) | Shanghai Composite | Yahoo Finance · dated quote |
| Colombia | [Bolsa de Valores de Colombia](https://www.msci.com/indexes/index/737809) | MSCI COLCAP | Yahoo Finance · dated quote |
| Costa Rica | [Bolsa Nacional de Valores](https://www.bolsacr.com/agentes-puesto-bolsa/indices-bursatiles) | IBNV | No connected quote |
| Croatia | [Zagreb Stock Exchange](https://zse.hr/en/indices-552/551) | CROBEX | Zagreb Stock Exchange · daily close |
| Curaçao | [Dutch Caribbean Securities Exchange](https://dcsx.cw/about/) | Equity listings | No benchmark assigned |
| Cyprus | [Cyprus Stock Exchange](https://www.cse.com.cy/) | CSE General Index | No connected quote |
| Czechia | [Prague Stock Exchange](https://www.pse.cz/en/indices/description-of-indices) | MSCI Czech Republic Price Index (CZK) | Yahoo Finance · dated quote |
| Czechia | [Prague Stock Exchange](https://www.pse.cz/en/indices/description-of-indices) | PX | Prague Stock Exchange · daily close |
| Côte d’Ivoire | [BRVM · West Africa](https://www.brvm.org/en/node/61597) | BRVM Composite | BRVM official bulletin · daily close |
| Denmark | [Nasdaq Copenhagen](https://indexes.nasdaq.com/Index/Overview/OMXC25) | OMX Copenhagen 25 | Yahoo Finance · dated quote |
| Dominica | [Eastern Caribbean Securities Exchange](https://www.ecseonline.com/) | EC Share Index | Eastern Caribbean Securities Exchange · daily close |
| Dominican Republic | [Bolsa de Valores de la República Dominicana](https://bvrd.com.do/toque-de-campana-inicio-de-colocacion-de-acciones-ordinarias-de-oferta-publica-de-cesar-iglesias-a-traves-de-la-bvrd/) | Equity listings | No benchmark assigned |
| Ecuador | [Bolsa de Valores de Quito](https://www.bolsadequito.com/) | ECUINDEX | No connected quote |
| Egypt | [EGX](https://beta.egx.com.eg/en) | EGX 30 | Yahoo Finance · dated quote |
| El Salvador | [Bolsa de Valores de El Salvador](https://www.bolsadevalores.com.sv/index.php/mercados/instrumentos-bursatiles) | Equity listings | No benchmark assigned |
| Equatorial Guinea | [BVMAC · Central Africa](https://www.bvm-ac.org/la-dgtcfm-en/bvmac-history/) | BVMAC All Share Index | BVMAC official bulletin · daily close |
| Estonia | [Nasdaq Tallinn](https://indexes.nasdaq.com/Index/Overview/OMXTGI) | OMX Tallinn GI | Yahoo Finance · dated quote |
| Eswatini | [Eswatini Stock Exchange](https://ese.co.sz/) | ESE All Share Index | No connected quote |
| Ethiopia | [Ethiopian Securities Exchange](https://esx.et/equity-market/listed-companies/) | Equity listings | No benchmark assigned |
| Faroe Islands | [Faroese Securities Market / Nasdaq Iceland](https://www.vmf.fo/the-market/?lang=is) | Equity listings | No benchmark assigned |
| Fiji | [South Pacific Stock Exchange](https://marketreports.spx.com.fj/indicesdata.aspx) | SPX Total Return Index | No connected quote |
| Finland | [Nasdaq Helsinki](https://indexes.nasdaq.com/Index/Overview/OMXH25) | OMX Helsinki 25 | Yahoo Finance · dated quote |
| France | [Euronext Paris](https://www.euronext.com/en/trading/trading-hours-holidays) | CAC 40 | Yahoo Finance · dated quote |
| Gabon | [BVMAC · Central Africa](https://www.bvm-ac.org/la-dgtcfm-en/bvmac-history/) | BVMAC All Share Index | BVMAC official bulletin · daily close |
| Georgia | [Georgian Stock Exchange](https://gse.ge/en) | GSX | No connected quote |
| Germany | [Xetra](https://www.cashmarket.deutsche-boerse.com/cash-en/trading/trading-calendar-and-trading-hours) | DAX | Yahoo Finance · dated quote |
| Ghana | [Ghana Stock Exchange](https://gse.com.gh/) | GSE Composite Index | African Xchanges · daily close |
| Greece | [Athens Exchange](https://www.athexgroup.gr/sites/default/files/2025-04/ATHEX_Composite_Index_Ground_Rules_V2_21_Mar25_EN.pdf) | ATHEX Composite | Yahoo Finance · dated quote |
| Grenada | [Eastern Caribbean Securities Exchange](https://www.ecseonline.com/) | EC Share Index | Eastern Caribbean Securities Exchange · daily close |
| Guatemala | [Bolsa de Valores Nacional](https://www.bvnsa.com.gt/bvnsa/Emisores_activos.php) | Equity listings | No benchmark assigned |
| Guernsey | [The International Stock Exchange](https://tisegroup.com/legal-and-regulatory/) | Equity listings | No benchmark assigned |
| Guinea-Bissau | [BRVM · West Africa](https://www.brvm.org/en/node/61597) | BRVM Composite | BRVM official bulletin · daily close |
| Guyana | [Guyana Stock Exchange](https://gasci.com/securities/) | Equity listings | No benchmark assigned |
| Hong Kong | [HKEX](https://www.hkex.com.hk/Global/Exchange/FAQ/Securities-Market?sc_lang=en) | Hang Seng | Yahoo Finance · dated quote |
| Hungary | [Budapest Stock Exchange](https://bse.hu/Products-and-Services/Indices) | BUX | Yahoo Finance · dated quote |
| Iceland | [Nasdaq Iceland](https://indexes.nasdaq.com/Index/Overview/OMXI15) | OMX Iceland 15 | Yahoo Finance · dated quote |
| India | [NSE](https://www.nseindia.com/static/market-data/market-timings) | Nifty 50 | Yahoo Finance · dated quote |
| India | [BSE](https://www.bseindia.com/markets/MarketInfo/DownloadAttach.aspx?attachedId=8a7fec3a-95bc-4bd2-82de-76e2a84e2915&id=20250429-51) | Sensex | Yahoo Finance · dated quote |
| Indonesia | [IDX](https://www.idx.co.id/en/products-services/trading-hours-and-mechanism/) | IDX Composite | Yahoo Finance · dated quote |
| Iran | [Tehran Stock Exchange](https://www.world-exchanges.org/membership/membership-overview) | TEDPIX | No connected quote |
| Iraq | [Iraq Stock Exchange](https://www.arab-exchanges.org/upload/5019websiteAFCM%20Equity%20Markets%20Daily%20Indicators%20%28November%2C11%202026%29.pdf) | ISX 60 | Arab Federation of Capital Markets · daily close |
| Ireland | [Euronext Dublin](https://live.euronext.com/en/markets/dublin) | ISEQ All Share | Yahoo Finance · dated quote |
| Isle of Man | [The International Stock Exchange · Isle of Man office](https://tisegroup.com/news/2019/tise-in-the-isle-of-man/) | Equity listings | No benchmark assigned |
| Israel | [TASE](https://www.tase.co.il/en/content/knowledge_center/trading_vacation_schedule) | TA-125 | Yahoo Finance · dated quote |
| Italy | [Euronext Milan](https://www.euronext.com/en/trading/trading-hours-holidays) | FTSE MIB | Yahoo Finance · dated quote |
| Jamaica | [Jamaica Stock Exchange](https://www.jamstockex.com/) | JSE Main Market Index | No connected quote |
| Japan | [TSE](https://www.jpx.co.jp/english/equities/trading/domestic/01.html) | Nikkei 225 | Yahoo Finance · dated quote |
| Jersey | [The International Stock Exchange · Channel Islands](https://tisegroup.com/news/2019/channel-island-retailer-sandpiper-lists-on-tise/) | Equity listings | No benchmark assigned |
| Jordan | [Amman Stock Exchange](https://www.arab-exchanges.org/upload/5019websiteAFCM%20Equity%20Markets%20Daily%20Indicators%20%28November%2C11%202026%29.pdf) | ASE General Index | Arab Federation of Capital Markets · daily close |
| Jordan | [Amman Stock Exchange](https://www.arab-exchanges.org/upload/5019websiteAFCM%20Equity%20Markets%20Daily%20Indicators%20%28November%2C11%202026%29.pdf) | MSCI Jordan Price Index (JOD) | Yahoo Finance · dated quote |
| Kazakhstan | [Kazakhstan Stock Exchange](https://kase.kz/en/information/indices-and-indicators) | KASE Index | Account candidate · Trading Economics (KASE) |
| Kenya | [Nairobi Securities Exchange](https://www.nse.co.ke/) | NSE All Share Index | African Xchanges · daily close |
| Kuwait | [Boursa Kuwait](https://www.arab-exchanges.org/upload/5019websiteAFCM%20Equity%20Markets%20Daily%20Indicators%20%28November%2C11%202026%29.pdf) | All-Share Index | Yahoo Finance · dated quote |
| Kyrgyzstan | [Kyrgyz Stock Exchange](https://www.kse.kg/en/IndexCalculationMethod) | KSE Index | No connected quote |
| Laos | [Lao Securities Exchange](https://www.set.or.th/en/market/index/gms-exchanges/overview) | LSX Composite | Account candidate · Trading Economics (LSX Composite) |
| Latvia | [Nasdaq Riga](https://indexes.nasdaq.com/Index/Overview/OMXRGI) | OMX Riga GI | Yahoo Finance · dated quote |
| Lebanon | [Beirut Stock Exchange](https://www.arab-exchanges.org/upload/5019websiteAFCM%20Equity%20Markets%20Daily%20Indicators%20%28November%2C11%202026%29.pdf) | Audi Price Index | Arab Federation of Capital Markets · daily close |
| Lesotho | [Maseru Securities Market](https://msm.org.ls/listed-companies) | Equity listings | No benchmark assigned |
| Libya | [Libyan Stock Market](https://libyabc.org/stock-market) | Equity listings | No benchmark assigned |
| Liechtenstein | [ARTEX Global Markets · art equity MTF](https://www.artexgm.com/equities) | Equity listings | No benchmark assigned |
| Lithuania | [Nasdaq Vilnius](https://indexes.nasdaq.com/Index/Overview/OMXVGI) | OMX Vilnius GI | Yahoo Finance · dated quote |
| Luxembourg | [Luxembourg Stock Exchange](https://www.luxse.com/) | LuxX Price Index | Yahoo Finance · dated quote |
| Malawi | [Malawi Stock Exchange](https://mse.co.mw/) | Malawi All Share Index | African Xchanges · daily close |
| Malaysia | [Bursa Malaysia](https://www.bursamalaysia.com/trade/trading_resources/equities/trading_sessions) | FTSE KLCI | Yahoo Finance · dated quote |
| Maldives | [Maldives Stock Exchange](https://www.mse.com.mv/about) | MASIX | No connected quote |
| Mali | [BRVM · West Africa](https://www.brvm.org/en/node/61597) | BRVM Composite | BRVM official bulletin · daily close |
| Malta | [Malta Stock Exchange](https://www.borzamalta.com.mt/reports/MSE) | MSE Equity Price Index | Malta Stock Exchange · daily close |
| Mauritius | [Stock Exchange of Mauritius](https://www.stockexchangeofmauritius.com/) | SEMDEX | Stock Exchange of Mauritius · daily close |
| Mexico | [BMV](https://www.bmv.com.mx/es/Grupo_BMV/Calendario_de_dias_festivos) | S&P/BMV IPC | Yahoo Finance · dated quote |
| Moldova | [Moldova Stock Exchange](https://bimx.md/en/actiuni/) | Equity listings | No benchmark assigned |
| Mongolia | [Mongolian Stock Exchange](https://mse.mn/uploads/laws/indexreg.pdf) | MSE TOP 20 | Account candidate · Trading Economics (MSE 20) |
| Montenegro | [Montenegro Stock Exchange](https://mnse.me/) | MONEX | No connected quote |
| Montserrat | [Eastern Caribbean Securities Exchange](https://www.ecseonline.com/) | EC Share Index | Eastern Caribbean Securities Exchange · daily close |
| Morocco | [Casablanca Stock Exchange](https://www.casablanca-bourse.com/) | FTSE CSE Morocco All-Liquid | Yahoo Finance · dated quote |
| Mozambique | [Bolsa de Valores de Moçambique](https://www.bvm.co.mz/) | Equity listings | No benchmark assigned |
| Myanmar | [Yangon Stock Exchange](https://ysx-mm.com/) | MYANPIX | Yangon Stock Exchange · daily close |
| Namibia | [Namibian Stock Exchange](https://nsx.com.na/) | FTSE/JSE Namibia Overall | Yahoo Finance · dated quote |
| Nepal | [Nepal Stock Exchange](https://www.nepalstock.com/) | NEPSE Index | ShareSansar · daily close |
| Netherlands | [Euronext Amsterdam](https://www.euronext.com/en/trading/trading-hours-holidays) | AEX | Yahoo Finance · dated quote |
| New Zealand | [NZX](https://www.nzx.com/learning/issuer-participant-resources/nzx-trading/anatomy-of-a-trading-day) | S&P/NZX 50 | Yahoo Finance · dated quote |
| Nicaragua | [Bolsa de Valores de Nicaragua](https://www.bolsanic.com/empresas-en-bolsa/) | Equity listings | No benchmark assigned |
| Niger | [BRVM · West Africa](https://www.brvm.org/en/node/61597) | BRVM Composite | BRVM official bulletin · daily close |
| Nigeria | [Nigerian Exchange](https://ngxgroup.com/exchange/) | NGX All-Share Index | African Xchanges · daily close |
| North Macedonia | [Macedonian Stock Exchange](https://www.mse.mk/mk/indicies/MBI10) | MBI10 | Account candidate · Trading Economics (MBI 10) |
| Norway | [Euronext Oslo Børs](https://live.euronext.com/en/markets/oslo) | OBX Total Return | Yahoo Finance · dated quote |
| Oman | [Muscat Stock Exchange](https://www.msx.om/) | MSCI Oman Price Index (OMR) | Yahoo Finance · dated quote |
| Oman | [Muscat Stock Exchange](https://www.msx.om/) | MSX 30 | Arab Federation of Capital Markets · daily close |
| Pakistan | [Pakistan Stock Exchange](https://www.psx.com.pk/psx/product-and-services/indices/kse-100-index) | KSE 100 | KSEStocks · daily close |
| Pakistan | [Pakistan Stock Exchange](https://www.psx.com.pk/psx/product-and-services/indices/kse-100-index) | MSCI Pakistan Price Index (PKR) | Yahoo Finance · dated quote |
| Palestine | [Palestine Exchange](https://www.arab-exchanges.org/upload/5019websiteAFCM%20Equity%20Markets%20Daily%20Indicators%20%28November%2C11%202026%29.pdf) | Al-Quds Index | Arab Federation of Capital Markets · daily close |
| Panama | [Bolsa Latinoamericana de Valores](https://latinexbolsa.com/es/) | LTXSI | No connected quote |
| Papua New Guinea | [PNGX Markets](https://www.scpng.gov.pg/png-national-stock-exchange/) | Equity listings | No benchmark assigned |
| Paraguay | [Bolsa de Valores de Asunción](https://www.bcp.gov.py/es/web/institucional/bolsas-de-valores-y-productos) | Equity listings | No benchmark assigned |
| Peru | [Bolsa de Valores de Lima](https://documents.bvl.com.pe/pubdif/boldia/bolres.htm) | MSCI NUAM Peru General | Yahoo Finance · dated quote |
| Philippines | [PSE](https://www.pse.com.ph/investing-at-pse/) | PSEi | Yahoo Finance · dated quote |
| Poland | [Warsaw Stock Exchange](https://gpwbenchmark.pl/en-home) | WIG20 | Yahoo Finance · dated quote |
| Portugal | [Euronext Lisbon](https://live.euronext.com/en/markets/lisbon) | PSI | Yahoo Finance · dated quote |
| Qatar | [Qatar Stock Exchange](https://qe.com.qa/faqs) | QE Index | Yahoo Finance · dated quote |
| Republic of the Congo | [BVMAC · Central Africa](https://www.bvm-ac.org/la-dgtcfm-en/bvmac-history/) | BVMAC All Share Index | BVMAC official bulletin · daily close |
| Romania | [Bucharest Stock Exchange](https://www.bvb.ro/FinancialInstruments/Indices/IndicesProfiles?indices=BET) | BET | Account candidate · Trading Economics (BET) |
| Russia | [Moscow Exchange](https://www.moex.com/en/index/IMOEX) | MOEX Russia Index | Moscow Exchange · daily close |
| Rwanda | [Rwanda Stock Exchange](https://www.rse.rw/) | Rwanda Share Index | No connected quote |
| Saint Kitts and Nevis | [Eastern Caribbean Securities Exchange](https://www.ecseonline.com/) | EC Share Index | Eastern Caribbean Securities Exchange · daily close |
| Saint Lucia | [Eastern Caribbean Securities Exchange](https://www.ecseonline.com/) | EC Share Index | Eastern Caribbean Securities Exchange · daily close |
| Saint Vincent and the Grenadines | [Eastern Caribbean Securities Exchange](https://www.ecseonline.com/) | EC Share Index | Eastern Caribbean Securities Exchange · daily close |
| Saudi Arabia | [Tadawul](https://www.saudiexchange.sa/wps/portal/saudiexchange/rules-guidance/capital-market-overview/trading-cycle-and-times) | Tadawul All Share | Yahoo Finance · dated quote |
| Senegal | [BRVM · West Africa](https://www.brvm.org/en/node/61597) | BRVM Composite | BRVM official bulletin · daily close |
| Serbia | [Belgrade Stock Exchange](https://www.belex.rs/data/2007/03/00004501.pdf) | BELEX15 | Account candidate · Trading Economics (BELEX 15) |
| Seychelles | [MERJ Exchange](https://merj.exchange/) | Equity listings | No benchmark assigned |
| Sierra Leone | [Sierra Leone Stock Exchange](https://fiu.gov.sl/wp-content/uploads/2024/08/SECOND-NRA-REPORT-2023-PV-1.pdf) | Equity listings | No benchmark assigned |
| Singapore | [SGX](https://www.sgx.com/securities/trading) | Straits Times | Yahoo Finance · dated quote |
| Slovakia | [Bratislava Stock Exchange](https://www.bsse.sk/bcpb/en/indices/sax-index/) | SAX | Account candidate · Trading Economics (SAX) |
| Slovenia | [Ljubljana Stock Exchange](https://ljse.si/en/indices-43/42) | SBITOP | Ljubljana Stock Exchange · daily close |
| Somalia | [Somali Stock Exchange](https://www.sse.so/listed-companies) | Equity listings | No benchmark assigned |
| South Africa | [JSE](https://clientportal.jse.co.za/reports/trading-calendars) | FTSE/JSE Top 40 | Yahoo Finance · dated quote |
| South Korea | [KRX](https://global.krx.co.kr/contents/GLB/01/0109/0109000000/guide_to_trading_in_the_korean_stock_market.pdf) | KOSPI | Yahoo Finance · dated quote |
| Spain | [BME](https://www.bolsasymercados.es/en/bme-exchange/trading/trading-calendar.html) | IBEX 35 | Yahoo Finance · dated quote |
| Sri Lanka | [Colombo Stock Exchange](https://www.cse.lk/) | All Share Price Index | Colombo Stock Exchange · daily close |
| Sri Lanka | [Colombo Stock Exchange](https://www.cse.lk/) | MSCI Sri Lanka Price Index (LKR) | Yahoo Finance · dated quote |
| Sudan | [Khartoum Stock Exchange](https://kse.sd/) | Equity listings | No benchmark assigned |
| Suriname | [Suriname Stock Exchange](https://surinamestockexchange.com/index.php/beursindex/) | Surinaamse Beursindex | No connected quote |
| Sweden | [Nasdaq Stockholm](https://www.nasdaq.com/european-market-activity/trading-hours) | OMXS30 | Yahoo Finance · dated quote |
| Switzerland | [SIX](https://www.six-group.com/en/products-services/the-swiss-stock-exchange/trading/trading-provisions/trading-hours.html) | SMI | Yahoo Finance · dated quote |
| Syria | [Damascus Securities Exchange](https://www.arab-exchanges.org/upload/5019websiteAFCM%20Equity%20Markets%20Daily%20Indicators%20%28November%2C11%202026%29.pdf) | Damascus Weighted Index | Arab Federation of Capital Markets · daily close |
| Taiwan | [TWSE](https://www.twse.com.tw/en/products/system/trading.html) | TAIEX | Yahoo Finance · dated quote |
| Tajikistan | [Central Asian Stock Exchange](https://cfrr.worldbank.org/sites/default/files/2025-11/Tajikistan%20ROSC.pdf) | Equity listings unconfirmed | No benchmark assigned |
| Tanzania | [Dar es Salaam Stock Exchange](https://dse.co.tz/) | DSE All Share Index | Dar es Salaam Stock Exchange · daily close |
| Thailand | [SET](https://www.set.or.th/en/market/information/trading-procedure/trading-hours) | SET Index | Yahoo Finance · dated quote |
| Togo | [BRVM · West Africa](https://www.brvm.org/en/node/61597) | BRVM Composite | BRVM official bulletin · daily close |
| Trinidad and Tobago | [Trinidad and Tobago Stock Exchange](https://www.stockex.co.tt/values-and-index-summary/) | TTSE Composite | No connected quote |
| Tunisia | [Bourse de Tunis](https://www.arab-exchanges.org/upload/5019websiteAFCM%20Equity%20Markets%20Daily%20Indicators%20%28November%2C11%202026%29.pdf) | TUNINDEX | Arab Federation of Capital Markets · daily close |
| Turkey | [Borsa İstanbul](https://www.borsaistanbul.com/en/markets/equity-market/trading-hours) | BIST 100 | Yahoo Finance · dated quote |
| Turkmenistan | [Ashgabat Stock Exchange](https://www.agb.com.tm/en/) | Equity listings | No benchmark assigned |
| Uganda | [Uganda Securities Exchange](https://www.use.or.ug/) | USE All Share Index | African Xchanges · daily close |
| Ukraine | [PFTS Stock Exchange](https://pfts.ua/en/1-market-data/1-pfts-index) | PFTS Index | Account candidate · Trading Economics (PFTS) |
| United Arab Emirates | [Abu Dhabi Securities Exchange](https://www.adx.ae/-/media/adx/related-documents/adx-ground-rules.pdf) | FTSE ADX General | Yahoo Finance · dated quote |
| United Kingdom | [LSE](https://www.londonstockexchange.com/trade/trading-access/business-days) | FTSE 100 | Yahoo Finance · dated quote |
| United States | [NYSE](https://www.nyse.com/markets/hours-calendars) | S&P 500 | Yahoo Finance · dated quote |
| Uruguay | [Bolsa de Valores de Montevideo](https://www.bvm.com.uy/) | Equity listings | No benchmark assigned |
| Uzbekistan | [Toshkent Stock Exchange](https://uzse.uz/price_indices?locale=en) | UZSE Composite Index | No connected quote |
| Venezuela | [Bolsa de Valores de Caracas](https://www.bolsadecaracas.com/) | IBC | Caracas Stock Exchange · daily close |
| Vietnam | [Ho Chi Minh Stock Exchange](https://www.hsx.vn/) | VN-Index | Yahoo Finance · dated quote |
| Zambia | [Lusaka Securities Exchange](https://luse.co.zm/) | LuSE All Share Index | African Xchanges · daily close |
| Zimbabwe | [Zimbabwe Stock Exchange](https://www.zse.co.zw/) | ZSE All Share Index | African Xchanges · daily close |
