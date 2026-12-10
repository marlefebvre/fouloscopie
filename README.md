# Fouloscopie

Simulateurs pédagogiques et interactifs sur les comportements collectifs : comment des règles simples, suivies par chaque individu, produisent des phénomènes de groupe.

Le site est entièrement statique : des pages HTML, sans étape de construction ni dépendance à installer.

## Les simulateurs

| Page | Ce qu'on y observe | Modèle |
|---|---|---|
| [murmuration.html](murmuration.html) | Les vols d'étourneaux : séparation, alignement, cohésion, prédateur, obstacles. Jusqu'à 3 000 oiseaux. | Boids de Reynolds |
| [foule.html](foule.html) | L'évacuation d'une salle que l'on dessine soi-même : débit aux portes, panique, pilier devant la sortie. | Forces sociales de Helbing |
| [contagion.html](contagion.html) | La propagation d'une information ou d'un comportement dans un réseau de connaissances. | SIR et contagion à seuil |
| [wallpaper.html](wallpaper.html) | La murmuration seule, en plein écran, pour servir de fond d'écran animé. | Boids de Reynolds |

[index.html](index.html) est la page d'accueil. [murmuration-v2.html](murmuration-v2.html) est une ancienne adresse qui redirige vers la Murmuration.

Les trois simulateurs fonctionnent à la souris comme au doigt ; sur téléphone, le panneau de réglages passe sous la simulation.

## Lancer le site sur son ordinateur

Sous Windows, double-cliquez sur `lancer.bat` : il démarre un petit serveur local et ouvre le navigateur dès que le serveur est prêt. Il faut que [Node.js](https://nodejs.org) soit installé.

Sinon, depuis le dossier du projet :

```
npx serve -p 4444 .
```

puis ouvrez http://localhost:4444.

## Organisation

```
index.html            accueil
murmuration.html      simulateur d'oiseaux (rendu WebGL)
foule.html            simulateur de foule (canvas 2D)
contagion.html        simulateur de contagion (canvas 2D)
wallpaper.html        fond d'écran animé
lib/boids-core.js     physique des oiseaux, partagée par la Murmuration et le fond d'écran
lib/pixi.min.js       PIXI.js 7.4.2, embarqué pour fonctionner hors connexion
lancer.bat            lancement local sous Windows
```

Chaque page contient son propre code. Seule la physique des oiseaux est partagée, dans `lib/boids-core.js`.

### Fond d'écran animé

`wallpaper.html` est prévu pour [Lively Wallpaper](https://www.rocksdanister.com/lively/). Il a besoin du dossier `lib/` à côté de lui : importez le dossier entier, pas le fichier seul.

## Unités

- **Murmuration** : 1 m = 20 px. Les voisins volent à environ 1 m les uns des autres et la nuée autour de 30 km/h. Les oiseaux sont dessinés environ trois fois plus grands que nature pour rester visibles.
- **Foule** : 1 case = 50 cm, forces et vitesses en unités réelles (newtons, m/s), temps accéléré quatre fois.
- **Contagion** : le temps avance par étapes ; à chaque étape, tout le réseau est mis à jour en même temps.

## Ce que les simulations montrent, et ce qu'elles ne montrent pas

- **Foule, « faster-is-slower »** : avec une porte d'un mètre, vouloir sortir plus vite fait sortir moins de monde par seconde. L'effet est reproduit.
- **Foule, pilier devant la sortie** : le gain en panique est faible et irrégulier d'un essai à l'autre ; en marche normale, le pilier gêne. La page invite à le tester plutôt qu'elle ne l'affirme.
- **Murmuration, plus proches voisins** : le mode fait suivre à chaque oiseau ses sept plus proches voisins, comme mesuré chez les étourneaux. Il ne rend pas la nuée plus soudée que le mode par rayons dans cette simulation.
- **Contagion** : les liens à longue distance accélèrent une information (un contact suffit) et finissent par bloquer un comportement (il faut plusieurs voisins convaincus). L'effet est reproduit.

## Sources

- C. Reynolds (1987), *Flocks, herds and schools: a distributed behavioral model*, SIGGRAPH.
- T. Vicsek et al. (1995), *Novel type of phase transition in a system of self-driven particles*, Physical Review Letters.
- I. Couzin et al. (2002), *Collective memory and spatial sorting in animal groups*, Journal of Theoretical Biology.
- M. Ballerini et al. (2008), *Interaction ruling animal collective behavior depends on topological rather than metric distance*, PNAS.
- D. Helbing, I. Farkas, T. Vicsek (2000), *Simulating dynamical features of escape panic*, Nature.
- W. Kermack, A. McKendrick (1927), *A contribution to the mathematical theory of epidemics*, Proceedings of the Royal Society A.
- M. Granovetter (1978), *Threshold models of collective behavior*, American Journal of Sociology.
- D. Watts, S. Strogatz (1998), *Collective dynamics of “small-world” networks*, Nature.
- D. Centola, M. Macy (2007), *Complex contagions and the weakness of long ties*, American Journal of Sociology.
- D. Centola (2010), *The spread of behavior in an online social network experiment*, Science.
