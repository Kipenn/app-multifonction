# Où on en est (2 décembre 2026)

## Fait
- Tracker d'habitudes (PWA React + Vite + TypeScript) : écrans Aujourd'hui, Habitudes, Progression.
- Dépôt git local avec un premier commit sur `main`.
- Publication automatique prête : `.github/workflows/deploy.yml` (GitHub Pages, à chaque push sur `main`).
- GitHub CLI installé (`C:\Program Files\GitHub CLI\gh.exe`) et connecté au compte **Kipenn**.

## À faire, dans l'ordre
1. ~~Relire l'application avec **unslop**~~ : fait (neutres chauds, accent ambre, icônes Lucide, case carrée).
2. Créer le dépôt GitHub public et pousser :
   `gh repo create Kipenn/app-multifonction --public --source . --push`
3. Activer GitHub Pages en mode « GitHub Actions » :
   `gh api -X POST repos/Kipenn/app-multifonction/pages -f build_type=workflow`
4. Attendre le déploiement, puis ouvrir https://kipenn.github.io/app-multifonction/ sur le téléphone et l'ajouter à l'écran d'accueil.

## Plus tard
- Rappel quotidien par notification (nécessite un petit service d'envoi de notifications).
- Module sport (modèles de séance, chrono de repos avec son).
