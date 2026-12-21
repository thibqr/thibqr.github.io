# Célibataire seulement après 22h

Mini-site mobile-first pensé pour être hébergé gratuitement sur **GitHub Pages** (`github.io`).

## Mettre ton vrai lien Snap

Ouvre `script.js` et remplace l'URL tout en haut :

```js
const SNAP_URL = 'https://www.snapchat.com/add/TON_PSEUDO';
```

## Mettre en ligne sur GitHub Pages (`github.io`)

1. Crée un dépôt GitHub (ex. `snap-22h` ou `tonpseudo.github.io`) et pousse tous les fichiers de ce dossier sur la branche `main`.
2. Sur GitHub, va dans **Settings → Pages**.
3. Dans **Build and deployment**, choisis **Source : Deploy from a branch**, sélectionne **`main`** et **`/ (root)`**, puis clique sur **Save**.
4. Ton site sera accessible en quelques secondes sur `https://tonpseudo.github.io/nom-du-repo/`.

## Tester les deux modes

- Mode avant 22h : `?mode=before`
- Mode après 22h : `?mode=after`

## Mode protection (page Lou)

- **Accès discret** : 3 taps rapides sur le badge de scans (page Snap) ou sur le cœur central (page Lou).
- **Durées** : `1h`, `2h`, `6h`, `1 jour` ou `Jusqu'à désactivation`.
- **Synchro multi-appareils** : configurée sans compte via `ntfy.sh` (cache serveur de **12h**).
  - Pour une synchro persistante **> 12h** (`1 jour` / `Jusqu'à désactivation`) sur tous les téléphones : crée un JSON vide `{}` sur [jsonblob.com](https://jsonblob.com) et colle son URL API dans `JSONBLOB_URL` en haut de `script.js`.
