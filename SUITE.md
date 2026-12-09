# Où on en est (2 décembre 2026)

## Fait
- Tracker d'habitudes (PWA React + Vite + TypeScript) : écrans Aujourd'hui, Habitudes, Progression.
- Module Muscu (sélecteur Habitudes / Muscu) : modèles de séance, une ligne par série (É / 1, 2…, Précédent, kg, reps, ✓), chrono de repos avec bip et vibration, historique.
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

## Fait le 9 décembre 2026
- Ajout rapide : raccourci sur l'icône (appui long) et bouton « +pas » dans les notifications.
- Muscu : notification système à la fin du repos et des séries chronométrées, même téléphone verrouillé
  (Durable Object `Timers` du service multi-push, alarme à la seconde).
- Bilan du jour : notification à heure fixe (21 h par défaut) qui liste les habitudes pas encore remplies.
- Muscu : onglet Progrès, courbe par exercice (1RM estimé, charge max, volume ; reps ou durée selon l'exercice) et records.
- Muscu : bibliothèque d'exercices courants, avec la bonne mesure (gainage -> minuteur).
- Module Tâches : listes, priorité, échéance et rappel, sous-missions, tâches répétées chaque semaine
  liées à une habitude (cocher la tâche remplit l'habitude), tâches du jour sur l'écran Aujourd'hui.

## Plus tard
- Vrai widget 2×2 sur l'écran d'accueil : nécessite d'emballer l'app avec Capacitor (Android Studio).
