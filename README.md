# 🚀 Astronautes — Plateforme de Gestion & Système de Rangs

Une application web d'excellence conçue sur mesure pour le **Ministère des Enfants Astronautes**, alliant rigueur pédagogique, notation quotidienne basée sur 8 critères officiels, qualification des recrues, matrice solennelle de 18 rangs bibliques, gouvernance par rôles (RBAC) sécurisée par code PIN, assistant IA embarqué (NVIDIA Nemotron & Google Gemini), et gestion de base de données Supabase intégrée.

---
> **Sécurité :** l'API utilise une session signée côté serveur, un RBAC serveur et des PIN hachés (scrypt). Définissez `SUPABASE_URL`, `SUPABASE_SECRET_KEY` et `AUTH_SECRET` (obligatoire en production) avant tout déploiement avec des données réelles. La clé secrète Supabase et les clés IA restent strictement côté serveur.

## 🌟 Points Clés & Fonctionnalités Majeures

### 1. 🛡️ Système de Sécurité & Rôles Hiérarchiques (RBAC)
- **Authentification par Code PIN à 4 chiffres** : Chaque utilisateur dispose d'un PIN unique.
- **5 Niveaux de Rôles :**
  - `Dev` : Contrôle absolu du système, télémétrie, gestion des PINs utilisateurs, console de diagnostic et réinitialisation de base de données.
  - `Admin` : Supervision globale des 4 groupes, répertoire de tous les enfants, gestion des rapports mensuels consolidés et exportations.
  - `Pilote` : Responsable d'un groupe de couleur dédié (Rouge, Vert, Jaune, Bleu), notation des enfants, validation des recrues et des examens de passage de rang.
  - `Co-Pilote` : Assistant du Pilote pour la notation quotidienne et le suivi de présence.
  - `Helper` : Soutien opérationnel pour les séances de groupe.
- **Verrouillage de Session Automatique & Manuel** : Verrouillage instantané avec pavé numérique tactile optimisé pour mobile et bureau.
- **Dédoublonnage des toasts "Session expirée"** : L'événement `astronautes:auth-expired` n'est émis qu'une seule fois par expiration de session, évitant les toasts empilés lors de réponses 401 simultanées.

---

### 2. 📋 Barème Officiel de Notation Quotidienne (250 Points Max)
Chaque séance permet d'évaluer les enfants en temps réel selon les 8 critères officiels du ministère :

| Critère | Points | Description |
| :--- | :---: | :--- |
| **Présence** | `+30 pts` | Présence effective à la séance |
| **Ponctualité** | `+40 pts` | Arrivée à l'heure convenue |
| **Bonne Conduite** | `+40 pts` | Respect, écoute et discipline |
| **Verset du Jour** | `+40 pts` | Récitation sans faute du verset thématique |
| **Bible** | `+50 pts` | Possession de sa propre Bible physique |
| **Propreté** | `+30 pts` | Tenue soignée et respect de l'hygiène |
| **Foulard** | `+20 pts` | Port du foulard officiel Astronautes |
| **Visiteurs** | `+25 pts / ami` | Chaque invité amené à la séance |

> **Total Séance :** `250 points de base` (+ 25 pts supplémentaires par visiteur additionnel).  
> **Sauvegarde Automatique :** Tout changement d'état est synchronisé instantanément avec calcul en direct et jauge visuelle de progression.

---

### 3. 🎖️ Protocole de Qualification des Recrues
Avant d'obtenir le statut d'**Astronaute Qualifié**, toute nouvelle recrue doit valider les 4 exigences statutaires :
1. **3 Semaines Consécutives de Présence**
2. **Verset Fondateur des Astronautes** : Récitation de *2 Timothée 2:16*
3. **Devise Officielle des Astronautes**
4. **27 Livres du Nouveau Testament** (de Matthieu à l'Apocalypse dans l'ordre exact)

---

### 4. 🏆 Matrice Officielle des 18 Rangs Bibliques
Le rang initial **Recrue** (0 point) est suivi des 17 rangs de promotion définis dans `src/constants/ranks.ts`; cette liste constitue la source canonique utilisée par l'application.
La progression se fait par cumul continu de points et examen solennel de récitation du verset de rang :

1. **Recrue** (`0 pt`) — Entrée dans le ministère
2. **Astronaute** (`500 pts`) — *2 Timothée 2:16*
3. **Apprenti** (`1 000 pts`) — *Matthieu 6:33*
4. **Sentinelle** (`1 500 pts`) — *Ézéchiel 33:7*
5. **Éclaireur** (`2 000 pts`) — *Psaume 119:105*
6. **Explorateur** (`2 500 pts`) — *Josué 1:9*
7. **Pionnier** (`3 000 pts`) — *Ésaïe 43:19*
8. **Navigateur** (`3 500 pts`) — *Psaume 32:8*
9. **Capitaine** (`4 000 pts`) — *1 Timothée 4:12*
10. **Commandant** (`4 500 pts`) — *Éphésiens 6:10*
11. **Garde d'Honneur** (`5 000 pts`) — *1 Corinthiens 16:13*
12. **Chevalier Céleste** (`5 500 pts`) — *2 Timothée 4:7*
13. **Ambassadeur** (`6 000 pts`) — *2 Corinthiens 5:20*
14. **Sentinelle Stellaire** (`6 500 pts`) — *Daniel 12:3*
15. **Légat Céleste** (`7 000 pts`) — *Philippiens 3:20*
16. **Maître de Mission** (`7 500 pts`) — *Colossiens 3:23*
17. **Grand Commandeur** (`8 000 pts`) — *Romains 8:37*
18. **Amiral Suprême** (`10 000 pts`) — *Apocalypse 2:10*

---

### 5. 🤖 Assistant IA Astronautes (NVIDIA Nemotron & Google Gemini)

- **Fournisseurs IA pris en charge :** `nemotron` (NVIDIA, par défaut), `gemini` (Google) ou `local` (moteur de règles embarqué).
- **Appels IA côté serveur** : le navigateur envoie la conversation à `POST /api/ai/chat` (authentifié) ; le serveur appelle le fournisseur avec sa propre clé. **Aucune clé API n'est incluse dans le bundle Vite.**
- **Historique complet de la conversation** envoyé au fournisseur (30 derniers messages).
- **Sélecteur de fournisseur** dans la Console Développeur (`DevView`), avec l'état de la clé serveur (`GET /api/ai/status`) et une clé personnelle facultative, mémorisée par fournisseur sur l'appareil.
- **Bascule automatique** vers le moteur de règles local si aucune clé n'est configurée ou si l'appel fournisseur échoue.
- **Suggestions de questions rapides** (barème du jour, règles de promotion, conditions recrue, rapport mensuel).

**Variables d'environnement serveur uniquement** (ne jamais utiliser le préfixe `VITE_` pour une clé : Vite les copie dans le JavaScript public) :
```bash
NVIDIA_API_KEY=your_nvidia_api_key
NVIDIA_MODEL=nvidia/nemotron-3-nano-omni-30b-a3b-reasoning
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

---

### 6. 🎨 Restyle du Sélecteur de Profil (Thème Rose/Coral)

Le bouton de changement de profil dans l'en-tête (`Header.tsx`) a été restylé avec un thème rose/coral :
- Fond `bg-[#fffaf8]` avec survol `hover:bg-rose-50/70`
- Bordure `border-rose-100` avec survol `hover:border-rose-200`
- Coins arrondis `rounded-[24px]` et padding `p-4`
- Avatar agrandi `w-10 h-10` avec effets de survol de groupe
- Dropdown avec `bg-[#fffdfb]` / `border-rose-100` / `rounded-[24px]`
- Badges de rôle rose et états de survol des items de liste

---

### 7. 📊 Tableaux de Bord & Vues Dédiées
- **Vue Équipe / Groupe (`TeamView`)** : Vue opérationnelle pour le Pilote avec notation par cartes tactiles, boutons de qualification rapide et génération de rapports mensuels.
- **Tableau d'Honneur (`LeaderboardView`)** : Podium 🥇🥈🥉, barres d'avancement dynamiques, filtres par groupe/statut et matrice des 18 rangs.
- **Administration Globale (`AdminView`)** : KPIs consolidés (Effectif total, Astronautes qualifiés, Recrues, Total points distribués), gestion des 4 groupes de couleur et répertoire complet.
- **Console Développeur (`DevView`)** : Contrôle des PINs, ajout d'utilisateurs, sélection du fournisseur IA, saisie de clé API, inspection de l'état système et actions de maintenance.

---

## 🎨 Design & Ergonomie de Haut Vol

- **Thème Obsidian & Or Luxueux** : Fond zinc profond (`zinc-950`/`zinc-900`) marié à des accents or champagne (`amber-400`/`amber-500`) et halos de lumière feutrés.
- **Thème Rose/Coral** (sélecteur de profil et dropdowns) : tons `#fffaf8`, `rose-50/70`, `rose-100`, `rose-200`.
- **Typographie Triangulaire de Précision** :
  - *Outfit* : Titres et labels exécutifs à fort impact.
  - *Plus Jakarta Sans* : Lecture fluide du corps de texte et des listes d'élèves.
  - *JetBrains Mono* : Précision mathématique des points, scores et identifiants.
- **100% Mobile & Touch Ready** : Cibles tactiles calibrées (≥ 44px), pavé numérique géant, barres de défilement masquées et disposition adaptative.

---

## 🛠️ Pile Technologique

- **Frontend** : React 19 & TypeScript 5.8
- **Bundler** : Vite 6
- **Serveur** : Express 4 (tsx)
- **Styling** : Tailwind CSS v4 avec polices Google Fonts et design system personnalisé
- **Icônes** : Lucide React
- **Intelligence Artificielle** : NVIDIA Nemotron (OpenAI-compatible) et Google Gemini API, moteur de règles local
- **Tests** : Vitest 4
- **Gestionnaire de paquets** : pnpm

---

## 🗄️ Base de données Supabase

Le serveur utilise `@supabase/supabase-js` et l'API REST Supabase ; il n'utilise plus Drizzle, `pg` ou une connexion PostgreSQL directe. Appliquez les migrations dans l'ordre, dans le SQL Editor Supabase :

1. `supabase/migrations/20260909000000_initial_schema.sql` — tables, contraintes d'unicité et politiques RLS (avant le premier démarrage).
2. `supabase/migrations/20261130000000_value_constraints.sql` — règles de valeurs autorisées (rôles, groupes, statuts, rangs, formats de date). Ajoutées en `NOT VALID` : elles s'appliquent aux nouvelles lignes sans bloquer sur les données existantes.
3. `supabase/migrations/20261130000100_validate_value_constraints.sql` — valide ces règles sur les lignes existantes (déjà appliquée sur le projet « Project AS »).

### Appliquer les migrations depuis le terminal (Supabase CLI)

La CLI Supabase est installée comme dépendance de développement (`pnpm install` suffit, aucune installation globale). Les scripts `db:*` ciblent le projet Supabase lié (`--remote`) ; sans ce drapeau, la CLI v3 viserait une base locale Docker. La référence du projet est le sous-domaine de `SUPABASE_URL` (`https://<project-ref>.supabase.co`).

```bash
pnpm db:login                                  # une seule fois : ouvre le navigateur pour se connecter à Supabase
pnpm db:link --project-ref <project-ref>       # une seule fois : demande le mot de passe de la base
pnpm db:status                                 # liste les migrations locales / déjà appliquées sur le projet Supabase
pnpm db:push:dry                               # montre ce qui serait appliqué, sans rien modifier
pnpm db:push                                   # applique les migrations manquantes au projet Supabase lié
```

Si une migration a déjà été appliquée à la main dans le SQL Editor, marquez-la comme appliquée avant `db:push` pour éviter de la rejouer :

```bash
pnpm supabase migration repair --status applied 20260909000000
```

Configurez ces variables dans l'environnement **serveur uniquement** (jamais avec le préfixe `VITE_`) :

```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SECRET_KEY=your-secret-key
AUTH_SECRET=replace_with_a_long_random_secret
APP_URL=http://localhost:3000
PORT=3000
```

La clé secrète (`SUPABASE_SECRET_KEY`, ex-`service_role`) contourne RLS pour les opérations Express. Les politiques de la migration gardent les tables fermées aux clients navigateur ; ne l'exposez jamais dans le bundle Vite.

Aucune variable `VITE_` n'est nécessaire : toutes les clés restent côté serveur.

## 🚀 Démarrage & Utilisation Rapide

### 1. Installation des dépendances
```bash
pnpm install
```

### 2. Lancement en mode développement
```bash
pnpm run dev
```
L'application démarre immédiatement sur `http://localhost:3000`.

Le serveur vérifie l'accès au schéma Supabase au démarrage. Les anciennes valeurs de PIN en clair sont hachées automatiquement et ne sont jamais renvoyées par l'API.

### 3. Compilation pour la production
```bash
pnpm run build
```

### 4. Vérification des types
```bash
pnpm run lint
```

### 5. Tests
```bash
pnpm test
```

---


## 🔑 Premier accès & Codes PIN

Les codes PIN ne sont jamais publiés dans ce dépôt. Pour créer le premier compte Développeur sur une base vide, insérez-le dans le SQL Editor Supabase avec un PIN temporaire (il est haché automatiquement à la première connexion), puis changez-le immédiatement depuis la Console Développeur :

```sql
insert into public.users (id, name, role, color_group, pin_code)
values ('user_dev_1', 'Développeur', 'Dev', null, '<PIN temporaire à 4 chiffres>');
```

La réinitialisation de la base (Console Développeur) exige de taper `RESET` et conserve toujours le compte Développeur qui l'exécute.

---

*Développé pour l'édification et la formation de la jeunesse dans le Ministère des Enfants Astronautes.*
