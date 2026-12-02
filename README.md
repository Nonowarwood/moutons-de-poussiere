<div align="center">
  <img src="docs/screenshots/title.png" alt="Écran titre de High Horse Dungeon, au cœur d’une forêt d’automne" width="960">
  <p><strong>Mouton de poussière · roguelite d’action pixel art</strong></p>
  <p>Tiens 30 minutes. Bats le boss. Puis va le plus loin possible.</p>
  <p>
    <a href="https://nonowarwood.github.io/moutons-de-poussiere/"><strong>▶ Jouer en ligne</strong></a>
    ·
    <a href="https://github.com/Nonowarwood/moutons-de-poussiere/actions/workflows/deploy.yml">Déploiement automatique</a>
  </p>
</div>

[![Déploiement GitHub Pages](https://github.com/Nonowarwood/moutons-de-poussiere/actions/workflows/deploy.yml/badge.svg)](https://github.com/Nonowarwood/moutons-de-poussiere/actions/workflows/deploy.yml)

<p align="center">
  <img src="docs/no-ai-badge.png" alt="Panneau pixel art NO AI barré" width="144">
</p>

> **« NO AI » — maybe very AI.** Le jeu est presque entièrement fait avec de l’IA ; la pancarte n’a juste pas reçu le mémo.

## Le concept

Dans une forêt aux couleurs d’automne, aide un chevalier à tenir face aux vagues de monstres. Gagne de l’expérience, améliore ton arsenal et prépare-toi pour le boss qui arrive à **30 minutes**. Si tu le bats, la partie continue en mode sans fin.

Le jeu mêle action, survie et construction de personnage : les armes et bonus que tu choisis façonnent chaque partie, et certaines combinaisons font évoluer ton équipement.

## Aperçu

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/gameplay.png" alt="Dong Man affronte des slimes dans la forêt"></td>
    <td width="50%"><img src="docs/screenshots/bestiary.png" alt="Bestiaire : ennemis et leurs caractéristiques"></td>
  </tr>
  <tr>
    <td align="center"><strong>En pleine partie : exploration et combats</strong></td>
    <td align="center"><strong>Le Bestiaire et ses dix ennemis</strong></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/shop.png" alt="Boutique : améliorations permanentes à débloquer"></td>
    <td width="50%"><img src="docs/screenshots/statistics.png" alt="Statistiques : records et progression générale"></td>
  </tr>
  <tr>
    <td align="center"><strong>La Boutique et ses améliorations permanentes</strong></td>
    <td align="center"><strong>Les statistiques et les records</strong></td>
  </tr>
</table>

## Le héros

<img src="public/sprites/freeknight/repos/frame_000.png" alt="Dong Man, le chevalier d’acier" width="96" align="left">

Tu commences avec **Dong Man**, le chevalier d’acier : un héros équilibré qui se bat au corps à corps. Fais évoluer son arme de départ, récupère des bonus et trouve les synergies qui te permettront de survivre toujours plus longtemps.

<br clear="left">

## Comment jouer

- **Déplace-toi** avec ZQSD (ou les touches indiquées selon la disposition du clavier).
- **Espace** : esquive avec un dash.
- **E** : méga-dash, qui blesse les ennemis traversés (il prend les deux charges de dash).
- **Échap** : mets la partie en pause.

Les quêtes, la boutique, la collection et les statistiques donnent de nouveaux objectifs au fil des parties.

## Jouer

### En ligne

**[Lancer High Horse Dungeon](https://nonowarwood.github.io/moutons-de-poussiere/)**

La progression est conservée dans le navigateur utilisé. Elle ne se synchronise pas automatiquement entre appareils.

### En local

```sh
npm ci
npm run dev
```

Pour créer la version de production :

```sh
npm run build
```

Chaque mise à jour poussée sur `main` est compilée et publiée automatiquement sur GitHub Pages.

## À propos

Prototype **v0.4**, développé en JavaScript avec Vite et Canvas 2D. Le jeu et ses menus sont en cours de développement. Les crédits et licences des ressources graphiques sont disponibles dans le menu **Crédits** et dans les fichiers `LICENCE.txt` du dossier `public/`.
