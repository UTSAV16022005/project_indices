import { expandedMarkets } from "./coverage.js";
import type { MarketConfig, Session } from "../../shared/types.js";

// Exchange-local calendar dates. The 2027 New Year's holiday is included so the
// final session of 2026 can point to the next open across the year boundary.
function holidays(days: string): string[] {
  return [...days.split(" ").map((day) => "2026-" + day), "2027-01-01"];
}

function specialDays(
  days: string,
  session: Session,
): Record<string, Session[]> {
  return Object.fromEntries(
    days.split(" ").map((day) => ["2026-" + day, [session]]),
  );
}

// Mexico changes its cash session when US clocks change. B3 and BYMA announce
// similar seasonal schedules by circular. Keep these ranges tied to that year.
function summerHours(
  session: Session,
  closed: string[],
): Record<string, Session[]> {
  const result: Record<string, Session[]> = {};
  const end = Date.UTC(2026, 9, 30);
  for (let time = Date.UTC(2026, 2, 9); time <= end; time += 86400000) {
    const date = new Date(time);
    const day = date.toISOString().slice(0, 10);
    const weekday = date.getUTCDay();
    if (weekday >= 1 && weekday <= 5 && !closed.includes(day))
      result[day] = [session];
  }
  return result;
}

const weekdays = [1, 2, 3, 4, 5];
const mexicanHolidays = holidays(
  "01-01 02-02 03-16 04-02 04-03 05-01 09-16 11-02 11-16 12-25",
);
const brazilianHolidays = holidays(
  "01-01 02-16 02-17 04-03 04-21 05-01 06-04 09-07 10-12 11-02 11-20 12-24 12-25 12-31",
);
const argentineHolidays = holidays(
  "01-01 02-16 02-17 03-24 04-02 04-03 05-01 05-25 06-15 07-09 08-17 10-12 11-09 11-10 11-23 12-08 12-25 12-31",
);
const continentalHolidays = holidays("01-01 04-03 04-06 05-01 12-25");
const euronextHalfDays = specialDays("12-24 12-31", ["09:00", "13:55"]);
const euronextSource =
  "https://www.euronext.com/en/trading/trading-hours-holidays";

const atlantic: MarketConfig[] = [
  {
    id: "usa",
    country: "USA",
    name: "United States",
    exchange: "NYSE",
    indexName: "S&P 500",
    symbol: "^GSPC",
    twelveSymbol: "SPX",
    finnhubSymbol: "^GSPC",
    polygonSymbol: "I:SPX",
    timezone: "America/New_York",
    lat: 40.7069,
    lng: -74.0113,
    region: "Americas",
    weekdays,
    sessions: [["09:30", "16:00"]],
    calendarRange: ["2026-01-01", "2027-12-31"],
    holidays: [
      ...holidays("01-01 01-19 02-16 04-03 05-25 06-19 07-03 09-07 11-26 12-25"),
      ...dates(2027, "01-18 02-15 03-26 05-31 06-18 07-05 09-06 11-25 12-24"),
    ],
    overrides: {
      ...specialDays("11-27 12-24", ["09:30", "13:00"]),
      "2027-11-26": [["09:30", "13:00"]],
    },
    source: "https://www.nyse.com/markets/hours-calendars",
  },
  {
    id: "can",
    country: "CAN",
    name: "Canada",
    exchange: "TSX",
    indexName: "S&P/TSX Composite",
    symbol: "^GSPTSE",
    timezone: "America/Toronto",
    lat: 43.6484,
    lng: -79.3824,
    region: "Americas",
    weekdays,
    sessions: [["09:30", "16:00"]],
    holidays: holidays(
      "01-01 02-16 04-03 05-18 07-01 08-03 09-07 10-12 12-25 12-28",
    ),
    overrides: specialDays("12-24", ["09:30", "13:00"]),
    source:
      "https://www.tsx.com/en/trading/calendars-and-trading-hours/calendar",
  },
  {
    id: "mex",
    country: "MEX",
    name: "Mexico",
    exchange: "BMV",
    indexName: "S&P/BMV IPC",
    symbol: "^MXX",
    timezone: "America/Mexico_City",
    lat: 19.4288,
    lng: -99.1594,
    region: "Americas",
    weekdays,
    sessions: [["08:30", "15:00"]],
    holidays: mexicanHolidays,
    overrides: summerHours(["07:30", "14:00"], mexicanHolidays),
    source: "https://www.bmv.com.mx/es/Grupo_BMV/Calendario_de_dias_festivos",
  },
  {
    id: "bra",
    country: "BRA",
    name: "Brazil",
    exchange: "B3",
    indexName: "Ibovespa",
    symbol: "^BVSP",
    timezone: "America/Sao_Paulo",
    lat: -23.5454,
    lng: -46.6341,
    region: "Americas",
    weekdays,
    sessions: [["10:00", "18:00"]],
    holidays: brazilianHolidays,
    overrides: {
      ...summerHours(["10:00", "17:00"], brazilianHolidays),
      ...specialDays("02-18", ["13:00", "18:00"]),
    },
    source:
      "https://b3.com.br/pt_br/noticias/b3-ajusta-horarios-de-negociacao-de-acoes-e-derivativos-acompanhando-fim-do-horario-de-verao-nos-eua.htm",
  },
  {
    id: "arg",
    restrictToSessions: true,
    country: "ARG",
    name: "Argentina",
    exchange: "BYMA",
    indexName: "MSCI MERVAL",
    symbol: "^768692-ARS-STRD",
    timezone: "America/Argentina/Buenos_Aires",
    lat: -34.6038,
    lng: -58.3701,
    region: "Americas",
    weekdays,
    sessions: [["10:30", "18:00"]],
    holidays: argentineHolidays,
    overrides: summerHours(["10:30", "17:00"], argentineHolidays),
    source: "https://www.byma.com.ar/comunicados/com19031-horarios",
  },
  {
    id: "chl",
    country: "CHL",
    name: "Chile",
    exchange: "Bolsa de Santiago",
    indexName: "MSCI IPSA",
    symbol: "MXIPSAPC.SN",
    timezone: "America/Santiago",
    lat: -33.4423,
    lng: -70.6511,
    region: "Americas",
    weekdays,
    sessions: [["09:30", "16:00"]],
    holidays: holidays(
      "01-01 04-03 05-01 05-21 06-29 07-16 09-18 10-12 12-08 12-25 12-31",
    ),
    source: "https://www.bolsadesantiago.com/mercado_horarios_feriados",
  },
  {
    id: "gbr",
    country: "GBR",
    name: "United Kingdom",
    exchange: "LSE",
    indexName: "FTSE 100",
    symbol: "^FTSE",
    timezone: "Europe/London",
    lat: 51.5151,
    lng: -0.0993,
    region: "Europe",
    weekdays,
    sessions: [["08:00", "16:30"]],
    holidays: holidays("01-01 04-03 04-06 05-04 05-25 08-31 12-25 12-28"),
    overrides: specialDays("12-24 12-31", ["08:00", "12:30"]),
    source:
      "https://www.londonstockexchange.com/trade/trading-access/business-days",
  },
  {
    id: "deu",
    country: "DEU",
    name: "Germany",
    exchange: "Xetra",
    indexName: "DAX",
    symbol: "^GDAXI",
    timezone: "Europe/Berlin",
    lat: 50.1154,
    lng: 8.6778,
    region: "Europe",
    weekdays,
    sessions: [["09:00", "17:30"]],
    holidays: [...continentalHolidays, "2026-12-24", "2026-12-31"],
    overrides: specialDays("12-30", ["09:00", "14:00"]),
    source:
      "https://www.cashmarket.deutsche-boerse.com/cash-en/trading/trading-calendar-and-trading-hours",
  },
  {
    id: "fra",
    country: "FRA",
    name: "France",
    exchange: "Euronext Paris",
    indexName: "CAC 40",
    symbol: "^FCHI",
    timezone: "Europe/Paris",
    lat: 48.8697,
    lng: 2.3425,
    region: "Europe",
    weekdays,
    sessions: [["09:00", "17:30"]],
    holidays: continentalHolidays,
    overrides: euronextHalfDays,
    source: euronextSource,
  },
  {
    id: "esp",
    country: "ESP",
    name: "Spain",
    exchange: "BME",
    indexName: "IBEX 35",
    symbol: "^IBEX",
    timezone: "Europe/Madrid",
    lat: 40.4178,
    lng: -3.6922,
    region: "Europe",
    weekdays,
    sessions: [["09:00", "17:30"]],
    holidays: continentalHolidays,
    overrides: specialDays("12-24 12-31", ["09:00", "13:55"]),
    source:
      "https://www.bolsasymercados.es/en/bme-exchange/trading/trading-calendar.html",
  },
  {
    id: "ita",
    country: "ITA",
    name: "Italy",
    exchange: "Euronext Milan",
    indexName: "FTSE MIB",
    symbol: "FTSEMIB.MI",
    timezone: "Europe/Rome",
    lat: 45.4646,
    lng: 9.1857,
    region: "Europe",
    weekdays,
    sessions: [["09:00", "17:30"]],
    holidays: [...continentalHolidays, "2026-12-24", "2026-12-31"],
    source: euronextSource,
  },
  {
    id: "nld",
    country: "NLD",
    name: "Netherlands",
    exchange: "Euronext Amsterdam",
    indexName: "AEX",
    symbol: "^AEX",
    timezone: "Europe/Amsterdam",
    lat: 52.3743,
    lng: 4.8958,
    region: "Europe",
    weekdays,
    sessions: [["09:00", "17:30"]],
    holidays: continentalHolidays,
    overrides: euronextHalfDays,
    source: euronextSource,
  },
  {
    id: "che",
    country: "CHE",
    name: "Switzerland",
    exchange: "SIX",
    indexName: "SMI",
    symbol: "^SSMI",
    timezone: "Europe/Zurich",
    lat: 47.389,
    lng: 8.517,
    region: "Europe",
    weekdays,
    sessions: [["09:00", "17:30"]],
    holidays: holidays(
      "01-01 01-02 04-03 04-06 05-01 05-14 05-25 12-24 12-25 12-31",
    ),
    source:
      "https://www.six-group.com/en/products-services/the-swiss-stock-exchange/trading/trading-provisions/trading-hours.html",
  },
  {
    id: "swe",
    country: "SWE",
    name: "Sweden",
    exchange: "Nasdaq Stockholm",
    indexName: "OMXS30",
    symbol: "^OMX",
    timezone: "Europe/Stockholm",
    lat: 59.346,
    lng: 18.117,
    region: "Europe",
    weekdays,
    sessions: [["09:00", "17:30"]],
    holidays: holidays(
      "01-01 01-06 04-03 04-06 05-01 05-14 06-19 12-24 12-25 12-31",
    ),
    overrides: specialDays("01-05 04-02 04-30 05-13 10-30", ["09:00", "13:00"]),
    source: "https://www.nasdaq.com/european-market-activity/trading-hours",
  },
  {
    id: "tur",
    country: "TUR",
    name: "Turkey",
    exchange: "Borsa İstanbul",
    indexName: "BIST 100",
    symbol: "XU100.IS",
    timezone: "Europe/Istanbul",
    lat: 41.1096,
    lng: 29.0393,
    region: "Europe",
    weekdays,
    sessions: [["10:00", "18:00"]],
    holidays: holidays(
      "01-01 03-20 04-23 05-01 05-19 05-27 05-28 05-29 07-15 10-29",
    ),
    overrides: specialDays("03-19 05-26 10-28", ["10:00", "12:30"]),
    source:
      "https://www.borsaistanbul.com/en/markets/equity-market/trading-hours",
  },
];

const gulfWeek = [7, 1, 2, 3, 4];
const asia = "Asia-Pacific" as const;
const mea = "Middle East & Africa" as const;

function dates(year: number, monthDays: string): string[] {
  return monthDays.split(" ").map((day) => year + "-" + day);
}

function shortDays(
  monthDays: string,
  hours: Session,
): Record<string, Session[]> {
  return Object.fromEntries(
    dates(2026, monthDays).map((date) => [date, [hours]]),
  );
}

const mumbai = {
  country: "IND",
  name: "India",
  timezone: "Asia/Kolkata",
  weekdays,
  region: asia,
  sessions: [["09:15", "15:30"]] as Session[],
  holidays: dates(
    2026,
    "01-15 01-26 03-03 03-26 03-31 04-03 04-14 05-01 05-28 06-26 09-14 10-02 10-20 11-10 11-24 12-25",
  ),
  overrides: {
    "2026-02-01": [["09:15", "15:30"]],
    "2026-11-08": [["14:20", "15:35"]],
  } as Record<string, Session[]>,
};

const eastern: MarketConfig[] = [
  {
    id: "isr",
    country: "ISR",
    name: "Israel",
    exchange: "TASE",
    indexName: "TA-125",
    symbol: "^TA125.TA",
    timezone: "Asia/Jerusalem",
    weekdays,
    sessions: [["10:00", "17:30"]],
    weeklySessions: { 5: [["10:00", "13:50"]] },
    holidays: dates(
      2026,
      "03-03 04-01 04-02 04-07 04-08 04-21 04-22 05-21 05-22 07-23 09-11 09-18 09-21 09-25 10-02 10-27",
    ),
    overrides: {
      "2026-01-02": [],
      ...shortDays("04-06 09-28 09-29 09-30 10-01", ["10:00", "14:30"]),
    },
    lat: 32.065,
    lng: 34.775,
    region: mea,
    source:
      "https://www.tase.co.il/en/content/knowledge_center/trading_vacation_schedule",
  },
  {
    id: "sau",
    country: "SAU",
    name: "Saudi Arabia",
    exchange: "Tadawul",
    indexName: "Tadawul All Share",
    symbol: "^TASI.SR",
    timezone: "Asia/Riyadh",
    weekdays: gulfWeek,
    sessions: [["10:00", "15:00"]],
    holidays: dates(
      2026,
      "02-22 03-17 03-18 03-19 03-22 03-23 05-24 05-25 05-26 05-27 05-28 09-23",
    ),
    lat: 24.763,
    lng: 46.641,
    region: mea,
    source:
      "https://www.saudiexchange.sa/wps/portal/saudiexchange/rules-guidance/capital-market-overview/trading-cycle-and-times",
  },
  {
    id: "egy",
    country: "EGY",
    name: "Egypt",
    exchange: "EGX",
    indexName: "EGX 30",
    symbol: "^CASE30",
    timezone: "Africa/Cairo",
    weekdays: gulfWeek,
    sessions: [["10:00", "14:30"]],
    holidays: dates(
      2026,
      "01-01 01-07 01-29 03-19 03-22 03-23 04-12 04-13 05-07 05-26 05-27 05-28 05-31 06-18 07-02 07-23 08-27 10-08",
    ),
    overrides: shortDays(
      "02-19 02-22 02-23 02-24 02-25 02-26 03-01 03-02 03-03 03-04 03-05 03-08 03-09 03-10 03-11 03-12 03-15 03-16 03-17 03-18",
      ["10:00", "13:30"],
    ),
    lat: 30.05,
    lng: 31.24,
    region: mea,
    source: "https://beta.egx.com.eg/en",
  },
  {
    id: "zaf",
    country: "ZAF",
    name: "South Africa",
    exchange: "JSE",
    indexName: "FTSE/JSE Top 40",
    symbol: "^J200.JO",
    timezone: "Africa/Johannesburg",
    weekdays,
    sessions: [["09:00", "17:00"]],
    holidays: [
      ...dates(
        2026,
        "01-01 04-03 04-06 04-27 05-01 06-16 08-10 09-24 11-04 12-16 12-25",
      ),
      "2027-01-01",
    ],
    overrides: shortDays("12-24 12-31", ["09:00", "12:00"]),
    lat: -26.101,
    lng: 28.055,
    region: mea,
    source: "https://clientportal.jse.co.za/reports/trading-calendars",
  },
  {
    ...mumbai,
    id: "ind",
    exchange: "NSE",
    indexName: "Nifty 50",
    symbol: "^NSEI",
    lat: 19.06,
    lng: 72.86,
    source: "https://www.nseindia.com/static/market-data/market-timings",
  },
  {
    ...mumbai,
    id: "ind-sensex",
    exchange: "BSE",
    indexName: "Sensex",
    symbol: "^BSESN",
    lat: 18.93,
    lng: 72.83,
    source:
      "https://www.bseindia.com/markets/MarketInfo/DownloadAttach.aspx?attachedId=8a7fec3a-95bc-4bd2-82de-76e2a84e2915&id=20250429-51",
  },
  {
    id: "chn",
    country: "CHN",
    name: "China",
    exchange: "SSE",
    indexName: "Shanghai Composite",
    symbol: "000001.SS",
    timezone: "Asia/Shanghai",
    weekdays,
    sessions: [
      ["09:30", "11:30"],
      ["13:00", "15:00"],
    ],
    holidays: [
      ...dates(
        2026,
        "01-01 01-02 02-16 02-17 02-18 02-19 02-20 02-23 04-06 05-01 05-04 05-05 06-19 09-25 10-01 10-02 10-05 10-06 10-07",
      ),
      "2027-01-01",
    ],
    lat: 31.23,
    lng: 121.51,
    region: asia,
    source: "https://english.sse.com.cn/start/trading/schedule/",
  },
  {
    id: "hkg",
    country: "HKG",
    name: "Hong Kong",
    exchange: "HKEX",
    indexName: "Hang Seng",
    symbol: "^HSI",
    timezone: "Asia/Hong_Kong",
    weekdays,
    sessions: [
      ["09:30", "12:00"],
      ["13:00", "16:00"],
    ],
    holidays: [
      ...dates(
        2026,
        "01-01 02-17 02-18 02-19 04-03 04-06 04-07 05-01 05-25 06-19 07-01 10-01 10-19 12-25",
      ),
      "2027-01-01",
    ],
    overrides: shortDays("02-16 12-24 12-31", ["09:30", "12:00"]),
    lat: 22.285,
    lng: 114.158,
    region: asia,
    source:
      "https://www.hkex.com.hk/Global/Exchange/FAQ/Securities-Market?sc_lang=en",
  },
  {
    id: "jpn",
    country: "JPN",
    name: "Japan",
    exchange: "TSE",
    indexName: "Nikkei 225",
    symbol: "^N225",
    timezone: "Asia/Tokyo",
    weekdays,
    sessions: [
      ["09:00", "11:30"],
      ["12:30", "15:30"],
    ],
    holidays: [
      ...dates(
        2026,
        "01-01 01-02 01-12 02-11 02-23 03-20 04-29 05-04 05-05 05-06 07-20 08-11 09-21 09-22 09-23 10-12 11-03 11-23 12-31",
      ),
      "2027-01-01",
    ],
    lat: 35.683,
    lng: 139.779,
    region: asia,
    source: "https://www.jpx.co.jp/english/equities/trading/domestic/01.html",
  },
  {
    id: "kor",
    country: "KOR",
    name: "South Korea",
    exchange: "KRX",
    indexName: "KOSPI",
    symbol: "^KS11",
    timezone: "Asia/Seoul",
    weekdays,
    sessions: [["09:00", "15:30"]],
    holidays: [
      ...dates(
        2026,
        "01-01 02-16 02-17 02-18 03-02 05-01 05-05 05-25 06-03 07-17 08-17 09-24 09-25 10-05 10-09 12-25 12-31",
      ),
      "2027-01-01",
    ],
    overrides: {
      "2026-01-02": [["10:00", "15:30"]],
      "2026-11-19": [["10:00", "16:30"]],
    },
    lat: 37.524,
    lng: 126.928,
    region: asia,
    source:
      "https://global.krx.co.kr/contents/GLB/01/0109/0109000000/guide_to_trading_in_the_korean_stock_market.pdf",
  },
  {
    id: "twn",
    country: "TWN",
    name: "Taiwan",
    exchange: "TWSE",
    indexName: "TAIEX",
    symbol: "^TWII",
    timezone: "Asia/Taipei",
    weekdays,
    sessions: [["09:00", "13:30"]],
    holidays: [
      ...dates(
        2026,
        "01-01 02-12 02-13 02-16 02-17 02-18 02-19 02-20 02-27 04-03 04-06 05-01 06-19 09-25 09-28 10-09 10-26 12-25",
      ),
      "2027-01-01",
    ],
    lat: 25.033,
    lng: 121.565,
    region: asia,
    source: "https://www.twse.com.tw/en/products/system/trading.html",
  },
  {
    id: "sgp",
    country: "SGP",
    name: "Singapore",
    exchange: "SGX",
    indexName: "Straits Times",
    symbol: "^STI",
    timezone: "Asia/Singapore",
    weekdays,
    sessions: [
      ["09:00", "12:00"],
      ["13:00", "17:00"],
    ],
    holidays: [
      ...dates(
        2026,
        "01-01 02-17 02-18 04-03 05-01 05-27 06-01 08-10 11-09 12-25",
      ),
      "2027-01-01",
    ],
    overrides: shortDays("02-16 12-24 12-31", ["09:00", "12:00"]),
    lat: 1.28,
    lng: 103.85,
    region: asia,
    source: "https://www.sgx.com/securities/trading",
  },
  {
    id: "mys",
    country: "MYS",
    name: "Malaysia",
    exchange: "Bursa Malaysia",
    indexName: "FTSE KLCI",
    symbol: "^KLSE",
    timezone: "Asia/Kuala_Lumpur",
    weekdays,
    sessions: [
      ["09:00", "12:30"],
      ["14:30", "17:00"],
    ],
    holidays: [
      ...dates(
        2026,
        "01-01 02-02 02-17 02-18 03-20 03-23 05-01 05-27 06-01 06-02 06-17 08-25 08-31 09-16 11-09 12-25",
      ),
      "2027-01-01",
    ],
    lat: 3.149,
    lng: 101.699,
    region: asia,
    source:
      "https://www.bursamalaysia.com/trade/trading_resources/equities/trading_sessions",
  },
  {
    id: "idn",
    country: "IDN",
    name: "Indonesia",
    exchange: "IDX",
    indexName: "IDX Composite",
    symbol: "^JKSE",
    timezone: "Asia/Jakarta",
    weekdays,
    sessions: [
      ["09:00", "12:00"],
      ["13:30", "15:50"],
    ],
    weeklySessions: {
      5: [
        ["09:00", "11:30"],
        ["14:00", "15:50"],
      ],
    },
    holidays: [
      ...dates(
        2026,
        "01-01 01-16 02-16 02-17 03-18 03-19 03-20 03-23 03-24 04-03 05-01 05-14 05-15 05-27 05-28 06-01 06-16 08-17 08-25 12-24 12-25 12-31",
      ),
      "2027-01-01",
    ],
    lat: -6.223,
    lng: 106.809,
    region: asia,
    source:
      "https://www.idx.co.id/en/products-services/trading-hours-and-mechanism/",
  },
  {
    id: "tha",
    country: "THA",
    name: "Thailand",
    exchange: "SET",
    indexName: "SET Index",
    symbol: "^SET.BK",
    timezone: "Asia/Bangkok",
    weekdays,
    sessions: [
      ["10:00", "12:30"],
      ["14:00", "16:30"],
    ],
    holidays: [
      ...dates(
        2026,
        "01-01 01-02 03-03 04-06 04-13 04-14 04-15 05-01 05-04 06-01 06-03 07-28 07-29 08-12 10-13 10-16 10-23 12-07 12-10 12-16 12-31",
      ),
      "2027-01-01",
    ],
    lat: 13.764,
    lng: 100.569,
    region: asia,
    source:
      "https://www.set.or.th/en/market/information/trading-procedure/trading-hours",
  },
  {
    id: "phl",
    country: "PHL",
    name: "Philippines",
    exchange: "PSE",
    indexName: "PSEi",
    symbol: "PSEI.PS",
    timezone: "Asia/Manila",
    weekdays,
    sessions: [
      ["09:30", "12:00"],
      ["13:00", "15:15"],
    ],
    holidays: [
      ...dates(
        2026,
        "01-01 02-17 03-20 04-02 04-03 04-09 05-01 05-27 06-12 08-21 08-31 11-02 11-30 12-08 12-24 12-25 12-30 12-31",
      ),
      "2027-01-01",
    ],
    lat: 14.551,
    lng: 121.048,
    region: asia,
    source: "https://www.pse.com.ph/investing-at-pse/",
  },
  {
    id: "aus",
    country: "AUS",
    name: "Australia",
    exchange: "ASX",
    indexName: "S&P/ASX 200",
    symbol: "^AXJO",
    timezone: "Australia/Sydney",
    weekdays,
    sessions: [["10:00", "16:00"]],
    holidays: [
      ...dates(2026, "01-01 01-26 04-03 04-06 06-08 12-25 12-28"),
      "2027-01-01",
    ],
    overrides: shortDays("12-24 12-31", ["10:00", "14:10"]),
    lat: -33.865,
    lng: 151.209,
    region: asia,
    source:
      "https://www.asx.com.au/markets/market-resources/trading-hours-calendar/cash-market-trading-hours",
  },
  {
    id: "nzl",
    country: "NZL",
    name: "New Zealand",
    exchange: "NZX",
    indexName: "S&P/NZX 50",
    symbol: "^NZ50",
    timezone: "Pacific/Auckland",
    weekdays,
    sessions: [["10:00", "16:45"]],
    holidays: [
      ...dates(
        2026,
        "01-01 01-02 02-06 04-03 04-06 04-27 06-01 07-10 10-26 12-25 12-28",
      ),
      "2027-01-01",
      "2027-01-04",
    ],
    overrides: shortDays("12-24 12-31", ["10:00", "12:45"]),
    lat: -41.29,
    lng: 174.779,
    region: asia,
    source:
      "https://www.nzx.com/learning/issuer-participant-resources/nzx-trading/anatomy-of-a-trading-day",
  },
];

// Exact index and trading venue pairs from the Twelve Data indices catalogue.
const twelveListings: Record<string, [string, string]> = {
  "aut": [
    "ATX",
    "XWBO"
  ],
  "bel": [
    "BFX",
    "XBRU"
  ],
  "grc": [
    "GD",
    "ASEX"
  ],
  "nor": [
    "OBX",
    "XOSL"
  ],
  "pol": [
    "WIG20",
    "XWAR"
  ],
  "prt": [
    "PSI20",
    "XLIS"
  ],
  "qat": [
    "GNRI",
    "DSMD"
  ],
  "chn": [
    "000001",
    "XSHG"
  ],
  "jpn": [
    "N225",
    "XJPX"
  ],
  "fra": [
    "FCHI",
    "XPAR"
  ],
  "nld": [
    "AEX",
    "XAMS"
  ],
  "sgp": [
    "STI",
    "XSES"
  ],
  "tur": [
    "XU100",
    "XIST"
  ],
  "can": [
    "GSPTSE",
    "XTSE"
  ],
  "hkg": [
    "HSI",
    "XHKG"
  ],
  "kor": [
    "KOSPI",
    "XKRX"
  ],
  "ind": [
    "NSEI",
    "XNSE"
  ],
  "sau": [
    "TASI",
    "XSAU"
  ]
};
export const markets: MarketConfig[] = [
  ...[...atlantic, ...eastern].map((market): MarketConfig => ({
    calendarRange: ["2026-01-01", "2026-12-31"],
    ...market,
  })),
  ...expandedMarkets(),
].map(m => {
  const listing = twelveListings[m.id];
  return listing ? { ...m, twelveSymbol: listing[0], twelveMic: listing[1] } : m;
});
