# Super-Fusion Desktop

Application de bureau Windows et aperçu web pour les champions V7 Super-Fusion.

## Données

Les métriques affichées proviennent exclusivement des fichiers vérifiés :

- `src/data/source/v7_finalists_results.json`
- `src/data/source/v7_2026_monthly.csv`
- `src/data/source/v7_finalists_results.csv`
- module généré `src/data/v7VerifiedData.ts`

Le suivi live lit `paper_live_state.json` et n'invente aucun trade.

La version 3 ajoute le suivi de dérive, l'audit stop-loss, l'exposition, le calendrier PnL, le radar perps Binance USD-M, les alertes navigateur et les exports CSV/PDF.

## Scripts

```bash
npm install
npm run dev
npm run build
npm run electron:dev
npm run electron:build:win
```

`npm run electron:build:win` produit `Super-Fusion-Setup.exe` (NSIS) et `Super-Fusion-Portable.exe`. Le workflow `.github/workflows/build-windows.yml` construit ces binaires sur `windows-latest`.

## Interface

Clair institutionnel, français, fuseau Europe/Paris, format `fr-FR`.
