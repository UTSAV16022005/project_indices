# Hardening notes

## Baseline

On the hardening branch, npm install completed with one critical advisory. All 29 tests passed and the production build succeeded under Node 26.10.0 and npm 11.19.1. Vite reported 1,168.33 kB for the Three.js chunk (310.92 kB gzip) and 489.03 kB for the globe renderer (161.25 kB gzip).

## Calendar audit

The 25 jurisdiction schedules in coverage-calendars.json already span January 2026 through December 2027. Related benchmarks inherit the venue calendar. The NYSE now covers all of 2027, including the early close after Thanksgiving. [NYSE trading hours and holidays](https://www.nyse.com/trade/hours-calendars)

Which official full-year calendars and special-session notices should we use to restore 2027 schedules for these 32 market IDs? Their last supported date is December 31, 2026.

arg, aus, bra, can, che, chl, chn, deu, egy, esp, fra, gbr, hkg, idn, ind, ind-sensex, isr, ita, jpn, kor, mex, mys, nld, nzl, phl, sau, sgp, swe, tha, tur, twn, zaf.

These additional IDs already have unknown schedules throughout the registry, including optional licensed series:

ago, aia, alb, are, arm, atg, aze, bdi, ben, bfa, bgd, bgd-msci, bgr, bgr-msci, bhr, bhr-msci, bhs, bih, bih-msci, blr, bol, brb, btn, bwa, caf, civ, cmr, cog, cpv, cri, cuw, cym, dma, dom, dza, ecu, eth, fji, fro, gab, geo, ggy, gha, gnb, gnq, grd, gtm, guy, imn, irn, irq, jam, jam-msci, jey, jor, jor-msci, kaz, kaz-msci, ken, ken-msci, kgz, khm, kna, kwt, lao, lbn, lbn-msci, lby, lca, lie, lka, lka-msci, lso, mar, mda, mdv, mkd, mli, mlt, mmr, mne, mng, moz, msr, mus, mus-msci, mwi, nam, ner, nga, nga-msci, nic, npl, omn, omn-msci, pan, pan-msci, png, pry, pse, pse-msci, qat, rus, rwa, sdn, sen, sle, slv, som, sur, svk, swz, syc, syr, tcd, tgo, tjk, tkm, tto, tto-msci, tun, tun-msci, tza, uga, ukr, ukr-msci, ury, uzb, vct, ven, vnm, zmb, zwe, zwe-msci.

## Deployment checks

Docker and WSL are unavailable on the development host. CI builds the Compose service and checks its health on Linux. The first hosted CI run is pending publication of the branch. Set PUBLIC_ORIGIN to the deployment origin when building absolute social metadata.
