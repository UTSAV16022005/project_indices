"""Export the additional venue schedules using exchange_calendars 4.13.3."""
from collections import Counter
from datetime import date, timedelta
from pathlib import Path
import json
import exchange_calendars as xc

venues = dict(AUT="XWBO", BEL="XBRU", COL="XBOG", PER="XLIM", BMU="XBDA",
              CYP="XCYS", HRV="XZAG", CZE="XPRA", DNK="XCSE", EST="XTAL",
              FIN="XHEL", GRC="ASEX", HUN="XBUD", ISL="XICE", IRL="XDUB",
              LVA="XRIS", LTU="XLIT", LUX="XLUX", NOR="XOSL", POL="XWAR",
              PRT="XLIS", SVN="XLJU", SRB="XBEL", ROU="XBSE", PAK="XKAR")
start, end = date(2026, 1, 1), date(2027, 12, 31)
calendars = {}
for country, mic in venues.items():
    cal = xc.get_calendar(mic, start=start.isoformat(), end=end.isoformat())
    daily = {}
    for label, row in cal.schedule.iterrows():
        def clock(key):
            return row[key].tz_convert(cal.tz).strftime("%H:%M")
        if row.break_start == row.break_start:
            periods = ((clock("open"), clock("break_start")), (clock("break_end"), clock("close")))
        else:
            periods = ((clock("open"), clock("close")),)
        daily[label.date()] = periods
    weekdays = sorted({d.isoweekday() for d in daily})
    standard = Counter(daily.values()).most_common(1)[0][0]
    holidays = []
    for i in range((end-start).days+1):
        d = start + timedelta(days=i)
        if d.isoweekday() in weekdays and d not in daily:
            holidays.append(d.isoformat())
    calendars[country] = dict(calendarRange=[start.isoformat(), end.isoformat()],
                              weekdays=weekdays, sessions=standard, holidays=holidays,
                              overrides={d.isoformat(): s for d, s in daily.items() if s != standard})
target = Path(__file__).resolve().parents[1] / "src" / "coverage-calendars.json"
target.write_text(json.dumps(calendars, separators=(",", ":")), encoding="utf-8")
