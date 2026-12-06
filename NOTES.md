# Hardening notes

## Baseline

On the hardening branch, npm install completed with one critical advisory. All 29 tests passed and the production build succeeded under Node 26.10.0 and npm 11.19.1. Vite reported 1,168.33 kB for the Three.js chunk (310.92 kB gzip) and 489.03 kB for the globe renderer (161.25 kB gzip).
