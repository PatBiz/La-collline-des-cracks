# 🎰 Le Musée des Cracks

Jeu de cartes à collectionner (TCG) réalisé pendant la **Nuit de l'Info 2026** par l'équipe **La colline des cracks**.

Les cartes représentent les grandes réussites de demain (santé, espace, énergie, climat…). On les obtient en misant des tickets sur une **roulette de casino**, puis on les collectionne et on les échange avec ses amis.

## 🌐 Jouer en ligne

👉 **[https://nas.tail519d2f.ts.net:8443/](https://nas.tail519d2f.ts.net:8443/)**

Créez un compte depuis la page d'accueil (bouton « Play ») et lancez votre première invocation : chaque nouveau compte commence avec 5 tickets.

---

## ✨ Fonctionnalités

- **Comptes joueurs** : inscription, connexion et déconnexion (session sécurisée par cookie).
- **Invocation à la roulette** : on mise des tickets sur une couleur ou un numéro, et le résultat donne la rareté des cartes gagnées.
- **Tickets** : 5 au maximum, +1 toutes les 2 heures, propres à chaque compte.
- **Collection** : toutes les cartes obtenues, avec leurs statistiques, regroupées par rareté.
- **Amis** : ajout par pseudo, liste d'amis dans le profil.
- **Échanges** : offres entre amis, n'importe quelles cartes de chaque côté, en nombre libre ; une offre sans réponse expire au bout de 2 jours.
- **À venir** : combats entre decks.

## 🎲 Règles de l'invocation

La roue compte **37 cases** : le 0 (vert) et les numéros 1 à 12, chacun présent 3 fois.
1 ticket misé = 1 carte, et toutes les cartes d'un même lancer ont la même rareté.

| Résultat | Carte obtenue |
|---|---|
| Pari perdu | Commune |
| Pari gagné sur rouge ou noir | Rare |
| Pari gagné sur un numéro | Épique |
| Pari gagné sur le vert | Légendaire |

Le tirage est fait **par le serveur** : le navigateur ne fait qu'animer la roue.

---

## 🧱 Architecture

| Partie | Technologie |
|---|---|
| Front-end | Angular 21 (application monopage), servie par nginx |
| Backend | Node.js 22 + Express 5 |
| Base de données | PostgreSQL 17 |
| Déploiement | Docker Compose, exposé via Tailscale |

```
La-collline-des-cracks/
├── backend/                  API Node.js
│   ├── server.js             routes de l'API
│   ├── auth.js               mots de passe, sessions, limitation des tentatives
│   ├── tickets.js            tickets par compte
│   ├── roulette.js           roue et règles de l'invocation (côté serveur)
│   ├── trades.js             échanges entre amis
│   ├── db/cards.js           correspondance table `cartes` ↔ API
│   └── Dockerfile
└── LeMuseeDesCracks/         front-end Angular
    ├── src/app/
    │   ├── core/             services (auth, collection, tickets, échanges…)
    │   ├── pages/            écrans (accueil, casino, invocation, collection, profil, échanges…)
    │   └── shared/           composants réutilisables (boutons, cartes, menu profil…)
    ├── src/component/        roulette
    ├── src/service/          roulette (modèle et service)
    ├── nginx/                configuration nginx (proxy /api, en-têtes de sécurité)
    ├── compose.yaml
    └── Dockerfile
```

### Base de données

| Table | Contenu |
|---|---|
| `cartes` | le catalogue des cartes (code, nom, année, description, thème, nature, archétype, rareté, attaque, défense) |
| `utilisateurs` | les comptes (pseudo, mot de passe haché, tickets, début du compte à rebours des tickets) |
| `collection` | les cartes de chaque joueur et leur quantité |
| `amis` | les amitiés (une ligne par paire de joueurs) |
| `echanges` | les offres d'échange et leur statut |
| `echange_cartes` | les cartes de chaque côté d'une offre |

> Les scripts SQL de création ne sont pas dans le dépôt : demandez-les à l'équipe.

---

## 🛠️ Lancer le projet en local

**Prérequis :** Node.js 22 et un accès à la base PostgreSQL.

### 1. Backend

```bash
cd backend
npm install
```

Créez `backend/.env` (ce fichier n'est jamais commité) :

```env
DATABASE_URL=postgresql://UTILISATEUR:MOT_DE_PASSE@HOTE:5432/le_musee_des_cracks
SESSION_SECRET=une_longue_chaine_aleatoire
```

Pour générer un `SESSION_SECRET` :

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Puis :

```bash
npm run dev        # API sur http://localhost:3000
```

Vérification : `http://localhost:3000/api/health` doit répondre `{"ok":true}`.

### 2. Front-end

```bash
cd LeMuseeDesCracks
npm install
npm start          # http://localhost:4200
```

Les appels `/api/...` sont redirigés vers le backend par `proxy.conf.json`.

---

## 🐳 Déploiement (Docker)

Depuis le dossier `LeMuseeDesCracks/`, créez un fichier `.env` à côté de `compose.yaml` (lui non plus n'est jamais commité) :

```env
DATABASE_URL=postgresql://UTILISATEUR:MOT_DE_PASSE@CONTENEUR_POSTGRES:5432/le_musee_des_cracks
SESSION_SECRET=une_longue_chaine_aleatoire
TRUST_PROXY=2
```

Puis :

```bash
docker compose up -d --build
```

- **`front`** : nginx sur `127.0.0.1:8083`. Il sert l'application et relaie `/api` vers le backend.
- **`backend`** : accessible uniquement par le réseau interne `app`. Il joint PostgreSQL par le réseau externe `projet_db`.

Pour rendre le jeu public via Tailscale Funnel :

```bash
sudo tailscale funnel --bg --https=8443 http://127.0.0.1:8083
```

Le jeu est alors accessible sur [https://nas.tail519d2f.ts.net:8443/](https://nas.tail519d2f.ts.net:8443/).

---

## ⚙️ Variables d'environnement (backend)

| Variable | Obligatoire | Défaut | Rôle |
|---|---|---|---|
| `DATABASE_URL` | oui | — | connexion à PostgreSQL |
| `SESSION_SECRET` | oui | aléatoire au démarrage | signe les cookies de connexion |
| `TRUST_PROXY` | non | `1` | nombre de proxys devant l'API (`2` derrière Tailscale + nginx) |
| `TICKET_MAX` | non | `5` | nombre maximum de tickets |
| `TICKET_REGEN_MINUTES` | non | `120` | délai pour regagner 1 ticket |
| `TRADE_LIFETIME_HOURS` | non | `48` | durée de vie d'une offre d'échange |
| `PORT` | non | `3000` | port de l'API |

---

## 🔌 API

Toutes les routes `/api/me/...` nécessitent d'être connecté.

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/health` | état du backend et de la base |
| GET | `/api/cards` | catalogue (filtres : `rarity`, `theme`, `nature`) |
| GET | `/api/cards/:code` | une carte |
| POST | `/api/auth/register` | inscription `{ pseudo, password }` |
| POST | `/api/auth/login` | connexion `{ pseudo, password }` |
| POST | `/api/auth/logout` | déconnexion |
| GET | `/api/auth/me` | joueur connecté |
| GET | `/api/me/tickets` | tickets du joueur |
| POST | `/api/me/summon` | invocation `{ bet, stake }` |
| GET | `/api/me/collection` | collection du joueur |
| GET / POST | `/api/me/friends` | liste / ajout d'un ami `{ pseudo }` |
| DELETE | `/api/me/friends/:id` | retirer un ami |
| GET | `/api/me/friends/:id/collection` | collection d'un ami |
| GET / POST | `/api/me/trades` | liste / création d'une offre |
| POST | `/api/me/trades/:id/accept` · `decline` · `cancel` | répondre à une offre |

---

## 🔒 Sécurité

- **Mots de passe** : hachés avec scrypt, jamais stockés en clair.
- **Sessions** : cookie signé, `HttpOnly` et `SameSite=Lax`.
- **Connexions** : 10 tentatives maximum par IP toutes les 15 minutes.
- **Requêtes SQL** : toujours paramétrées (`$1, $2…`), jamais construites avec du texte de joueur.
- **Logique du jeu** : tirage de la roue, dépense des tickets et transferts de cartes faits côté serveur, en transactions « tout ou rien ».
- **En-têtes de sécurité** (nginx) : Content-Security-Policy, HSTS, X-Frame-Options…
- **Conteneurs** : utilisateur non root, système de fichiers en lecture seule, aucun privilège, backend sans accès à internet.

**Règles pour contribuer :**
- ne jamais construire une requête SQL avec `${...}` ou `+` à partir d'une donnée de joueur ;
- ne jamais exécuter de commande système à partir d'une donnée de joueur ;
- ne jamais commiter de fichier `.env`.

---

## 👥 Équipe

Équipe **La colline des cracks**, Nuit de l'Info 2026.

- Tom BOUILLOT
- Patrick BIZOT
- Loïc GIUNTINI
- Emma CLAUZEL
- Soleïa MARIETTI
- Benjamin PARCIANY
- Yannis TAIEB
- Andrew HUGON
