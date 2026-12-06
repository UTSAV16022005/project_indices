import type { CoverageRow } from './coverage.js'

// One representative cash-equity venue per jurisdiction. Some regional venues
// are shared across multiple sovereign states. See docs/coverage.md.
const asia = 'Asia-Pacific'
const mea = 'Middle East & Africa'
const listings = 'Equity listings'
const brvm = 'BRVM · West Africa'
const bvmac = 'BVMAC · Central Africa'
const brvmSource = 'https://www.brvm.org/en/node/61597'
const bvmacSource = 'https://www.bvm-ac.org/la-dgtcfm-en/bvmac-history/'
const afcmSource = 'https://www.arab-exchanges.org/upload/5019websiteAFCM%20Equity%20Markets%20Daily%20Indicators%20%28November%2C11%202026%29.pdf'

export const east: CoverageRow[] = [
  ['BDI', 'Burundi', 'Burundi Securities Exchange', 'Equity listings unconfirmed', 'Africa/Bujumbura', -3.38, 29.36, mea, 'https://bse.bi/prerequis/'],
  ['TJK', 'Tajikistan', 'Central Asian Stock Exchange', 'Equity listings unconfirmed', 'Asia/Dushanbe', 38.56, 68.79, asia, 'https://cfrr.worldbank.org/sites/default/files/2025-11/Tajikistan%20ROSC.pdf'],
  ['ARM', 'Armenia', 'Armenia Securities Exchange', 'AMX Index', 'Asia/Yerevan', 40.18, 44.51, asia, 'https://amx.am/en/market_data/equity'],
  ['AZE', 'Azerbaijan', 'Baku Stock Exchange', listings, 'Asia/Baku', 40.4, 49.86, asia, 'https://www.cbar.az/page-198/stock-exchange?language=en'],
  ['BGD', 'Bangladesh', 'Dhaka Stock Exchange', 'DSEX', 'Asia/Dhaka', 23.73, 90.42, asia, 'https://www.dse.com.bd/indices/DSEX'],
  ['BTN', 'Bhutan', 'Royal Securities Exchange of Bhutan', 'Bhutan Stock Index', 'Asia/Thimphu', 27.47, 89.64, asia, 'https://rsebl.org.bt/resources/indices'],
  ['KHM', 'Cambodia', 'Cambodia Securities Exchange', 'CSX Index', 'Asia/Phnom_Penh', 11.57, 104.92, asia, 'https://csx.com.kh/en'],
  ['FJI', 'Fiji', 'South Pacific Stock Exchange', 'SPX Total Return Index', 'Pacific/Fiji', -18.14, 178.42, asia, 'https://marketreports.spx.com.fj/indicesdata.aspx'],
  ['GEO', 'Georgia', 'Georgian Stock Exchange', 'GSX', 'Asia/Tbilisi', 41.72, 44.77, asia, 'https://gse.ge/en'],
  ['KAZ', 'Kazakhstan', 'Kazakhstan Stock Exchange', 'KASE Index', 'Asia/Almaty', 43.23, 76.94, asia, 'https://kase.kz/en/information/indices-and-indicators'],
  ['KGZ', 'Kyrgyzstan', 'Kyrgyz Stock Exchange', 'KSE Index', 'Asia/Bishkek', 42.87, 74.6, asia, 'https://www.kse.kg/en/IndexCalculationMethod'],
  ['LAO', 'Laos', 'Lao Securities Exchange', 'LSX Composite', 'Asia/Vientiane', 17.95, 102.64, asia, 'https://www.set.or.th/en/market/index/gms-exchanges/overview'],
  ['MDV', 'Maldives', 'Maldives Stock Exchange', 'MASIX', 'Indian/Maldives', 4.18, 73.51, asia, 'https://www.mse.com.mv/about'],
  ['MNG', 'Mongolia', 'Mongolian Stock Exchange', 'MSE TOP 20', 'Asia/Ulaanbaatar', 47.92, 106.92, asia, 'https://mse.mn/uploads/laws/indexreg.pdf'],
  ['MMR', 'Myanmar', 'Yangon Stock Exchange', 'MYANPIX', 'Asia/Yangon', 16.77, 96.16, asia, 'https://ysx-mm.com/'],
  ['NPL', 'Nepal', 'Nepal Stock Exchange', 'NEPSE Index', 'Asia/Kathmandu', 27.7, 85.32, asia, 'https://www.nepalstock.com/'],
  ['PAK', 'Pakistan', 'Pakistan Stock Exchange', 'KSE 100', 'Asia/Karachi', 24.85, 66.99, asia, 'https://www.psx.com.pk/psx/product-and-services/indices/kse-100-index'],
  ['PNG', 'Papua New Guinea', 'PNGX Markets', listings, 'Pacific/Port_Moresby', -9.48, 147.15, asia, 'https://www.scpng.gov.pg/png-national-stock-exchange/'],
  ['LKA', 'Sri Lanka', 'Colombo Stock Exchange', 'All Share Price Index', 'Asia/Colombo', 6.93, 79.84, asia, 'https://www.cse.lk/'],
  ['TKM', 'Turkmenistan', 'Ashgabat Stock Exchange', listings, 'Asia/Ashgabat', 37.95, 58.38, asia, 'https://www.agb.com.tm/en/'],
  ['UZB', 'Uzbekistan', 'Toshkent Stock Exchange', 'UZSE Composite Index', 'Asia/Tashkent', 41.31, 69.28, asia, 'https://uzse.uz/price_indices?locale=en'],
  ['VNM', 'Vietnam', 'Ho Chi Minh Stock Exchange', 'VN-Index', 'Asia/Ho_Chi_Minh', 10.77, 106.7, asia, 'https://www.hsx.vn/', '^VNINDEX.VN'],

  ['BHR', 'Bahrain', 'Bahrain Bourse', 'Bahrain All Share Index', 'Asia/Bahrain', 26.24, 50.57, mea, afcmSource],
  ['IRN', 'Iran', 'Tehran Stock Exchange', 'TEDPIX', 'Asia/Tehran', 35.73, 51.36, mea, 'https://www.world-exchanges.org/membership/membership-overview'],
  ['IRQ', 'Iraq', 'Iraq Stock Exchange', 'ISX 60', 'Asia/Baghdad', 33.31, 44.42, mea, afcmSource],
  ['JOR', 'Jordan', 'Amman Stock Exchange', 'ASE General Index', 'Asia/Amman', 31.98, 35.91, mea, afcmSource],
  ['KWT', 'Kuwait', 'Boursa Kuwait', 'All-Share Index', 'Asia/Kuwait', 29.38, 47.98, mea, afcmSource, '^BKA.KW'],
  ['LBN', 'Lebanon', 'Beirut Stock Exchange', 'Audi Price Index', 'Asia/Beirut', 33.9, 35.51, mea, afcmSource],
  ['OMN', 'Oman', 'Muscat Stock Exchange', 'MSX 30', 'Asia/Muscat', 23.61, 58.55, mea, 'https://www.msx.om/'],
  ['PSE', 'Palestine', 'Palestine Exchange', 'Al-Quds Index', 'Asia/Hebron', 32.22, 35.26, mea, afcmSource],
  ['QAT', 'Qatar', 'Qatar Stock Exchange', 'QE Index', 'Asia/Qatar', 25.32, 51.51, mea, 'https://qe.com.qa/faqs', '^GNRI.QA'],
  ['SYR', 'Syria', 'Damascus Securities Exchange', 'Damascus Weighted Index', 'Asia/Damascus', 33.51, 36.29, mea, afcmSource],
  ['ARE', 'United Arab Emirates', 'Abu Dhabi Securities Exchange', 'FTSE ADX General', 'Asia/Dubai', 24.5, 54.4, mea, 'https://www.adx.ae/-/media/adx/related-documents/adx-ground-rules.pdf', 'FADGI.FGI'],

  ['DZA', 'Algeria', 'Algiers Stock Exchange', 'DZAIRINDEX', 'Africa/Algiers', 36.75, 3.05, mea, 'https://www.sgbv.dz/'],
  ['AGO', 'Angola', 'BODIVA', listings, 'Africa/Luanda', -8.82, 13.24, mea, 'https://www.bodiva.ao/bodiva/ValoresMobiliarios'],
  ['BWA', 'Botswana', 'Botswana Stock Exchange', 'Domestic Company Index', 'Africa/Gaborone', -24.66, 25.91, mea, 'https://www.bse.co.bw/'],
  ['CPV', 'Cabo Verde', 'Bolsa de Valores de Cabo Verde', listings, 'Atlantic/Cape_Verde', 14.92, -23.51, mea, 'https://bvc.cv/perguntas/bolsa-de-valores-de-cabo-verde'],
  ['SWZ', 'Eswatini', 'Eswatini Stock Exchange', 'ESE All Share Index', 'Africa/Mbabane', -26.32, 31.14, mea, 'https://ese.co.sz/'],
  ['ETH', 'Ethiopia', 'Ethiopian Securities Exchange', listings, 'Africa/Addis_Ababa', 9.02, 38.76, mea, 'https://esx.et/equity-market/listed-companies/'],
  ['GHA', 'Ghana', 'Ghana Stock Exchange', 'GSE Composite Index', 'Africa/Accra', 5.56, -0.19, mea, 'https://gse.com.gh/'],
  ['KEN', 'Kenya', 'Nairobi Securities Exchange', 'NSE All Share Index', 'Africa/Nairobi', -1.26, 36.8, mea, 'https://www.nse.co.ke/'],
  ['LSO', 'Lesotho', 'Maseru Securities Market', listings, 'Africa/Maseru', -29.31, 27.48, mea, 'https://msm.org.ls/listed-companies'],
  ['LBY', 'Libya', 'Libyan Stock Market', listings, 'Africa/Tripoli', 32.89, 13.18, mea, 'https://libyabc.org/stock-market'],
  ['MWI', 'Malawi', 'Malawi Stock Exchange', 'Malawi All Share Index', 'Africa/Blantyre', -15.79, 35.0, mea, 'https://mse.co.mw/'],
  ['MUS', 'Mauritius', 'Stock Exchange of Mauritius', 'SEMDEX', 'Indian/Mauritius', -20.16, 57.5, mea, 'https://www.stockexchangeofmauritius.com/'],
  ['MAR', 'Morocco', 'Casablanca Stock Exchange', 'FTSE CSE Morocco All-Liquid', 'Africa/Casablanca', 33.59, -7.62, mea, 'https://www.casablanca-bourse.com/', 'FCSELIQ.FGI'],
  ['MOZ', 'Mozambique', 'Bolsa de Valores de Moçambique', listings, 'Africa/Maputo', -25.97, 32.58, mea, 'https://www.bvm.co.mz/'],
  ['NAM', 'Namibia', 'Namibian Stock Exchange', 'FTSE/JSE Namibia Overall', 'Africa/Windhoek', -22.57, 17.09, mea, 'https://nsx.com.na/', 'N098.FGI'],
  ['NGA', 'Nigeria', 'Nigerian Exchange', 'NGX All-Share Index', 'Africa/Lagos', 6.45, 3.39, mea, 'https://ngxgroup.com/exchange/'],
  ['RWA', 'Rwanda', 'Rwanda Stock Exchange', 'Rwanda Share Index', 'Africa/Kigali', -1.95, 30.06, mea, 'https://www.rse.rw/'],
  ['SYC', 'Seychelles', 'MERJ Exchange', listings, 'Indian/Mahe', -4.62, 55.45, mea, 'https://merj.exchange/'],
  ['SLE', 'Sierra Leone', 'Sierra Leone Stock Exchange', listings, 'Africa/Freetown', 8.49, -13.23, mea, 'https://fiu.gov.sl/wp-content/uploads/2024/08/SECOND-NRA-REPORT-2023-PV-1.pdf'],
  ['SOM', 'Somalia', 'Somali Stock Exchange', listings, 'Africa/Mogadishu', 2.04, 45.34, mea, 'https://www.sse.so/listed-companies'],
  ['SDN', 'Sudan', 'Khartoum Stock Exchange', listings, 'Africa/Khartoum', 15.6, 32.53, mea, 'https://kse.sd/'],
  ['TZA', 'Tanzania', 'Dar es Salaam Stock Exchange', 'DSE All Share Index', 'Africa/Dar_es_Salaam', -6.8, 39.28, mea, 'https://dse.co.tz/'],
  ['TUN', 'Tunisia', 'Bourse de Tunis', 'TUNINDEX', 'Africa/Tunis', 36.85, 10.19, mea, afcmSource],
  ['UGA', 'Uganda', 'Uganda Securities Exchange', 'USE All Share Index', 'Africa/Kampala', 0.32, 32.58, mea, 'https://www.use.or.ug/'],
  ['ZMB', 'Zambia', 'Lusaka Securities Exchange', 'LuSE All Share Index', 'Africa/Lusaka', -15.42, 28.29, mea, 'https://luse.co.zm/'],
  ['ZWE', 'Zimbabwe', 'Zimbabwe Stock Exchange', 'ZSE All Share Index', 'Africa/Harare', -17.83, 31.05, mea, 'https://www.zse.co.zw/'],

  ['BEN', 'Benin', brvm, 'BRVM Composite', 'Africa/Porto-Novo', 6.37, 2.43, mea, brvmSource],
  ['BFA', 'Burkina Faso', brvm, 'BRVM Composite', 'Africa/Ouagadougou', 12.37, -1.52, mea, brvmSource],
  ['CIV', 'Côte d’Ivoire', brvm, 'BRVM Composite', 'Africa/Abidjan', 5.32, -4.02, mea, brvmSource],
  ['GNB', 'Guinea-Bissau', brvm, 'BRVM Composite', 'Africa/Bissau', 11.86, -15.6, mea, brvmSource],
  ['MLI', 'Mali', brvm, 'BRVM Composite', 'Africa/Bamako', 12.64, -8.0, mea, brvmSource],
  ['NER', 'Niger', brvm, 'BRVM Composite', 'Africa/Niamey', 13.51, 2.12, mea, brvmSource],
  ['SEN', 'Senegal', brvm, 'BRVM Composite', 'Africa/Dakar', 14.69, -17.45, mea, brvmSource],
  ['TGO', 'Togo', brvm, 'BRVM Composite', 'Africa/Lome', 6.13, 1.22, mea, brvmSource],
  ['CMR', 'Cameroon', bvmac, 'BVMAC All Share Index', 'Africa/Douala', 4.05, 9.7, mea, bvmacSource],
  ['CAF', 'Central African Republic', bvmac, 'BVMAC All Share Index', 'Africa/Bangui', 4.36, 18.56, mea, bvmacSource],
  ['TCD', 'Chad', bvmac, 'BVMAC All Share Index', 'Africa/Ndjamena', 12.13, 15.06, mea, bvmacSource],
  ['COG', 'Republic of the Congo', bvmac, 'BVMAC All Share Index', 'Africa/Brazzaville', -4.27, 15.29, mea, bvmacSource],
  ['GNQ', 'Equatorial Guinea', bvmac, 'BVMAC All Share Index', 'Africa/Malabo', 3.75, 8.78, mea, bvmacSource],
  ['GAB', 'Gabon', bvmac, 'BVMAC All Share Index', 'Africa/Libreville', 0.39, 9.45, mea, bvmacSource],
]
