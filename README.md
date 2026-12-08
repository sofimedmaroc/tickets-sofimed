# Sofimed — système interne de gestion

Application interne de gestion des tickets de support et du matériel. Elle permet aux équipes de suivre les demandes, gérer les utilisateurs et l’organisation, et administrer le stock d’équipements.

## Fonctionnalités

- **Tickets** : création et suivi des demandes, priorité, affectation, historique et échanges avec pièces jointes.
- **Utilisateurs et organisation** : gestion des comptes, départements et filiales.
- **Stock** : gestion des catégories et modèles de matériel, affectations aux utilisateurs, archives et rapports d’équipement.
- **Documents** : traitement de modèles DOCX et génération de documents DOCX/PDF. La conversion PDF requiert LibreOffice dans l’environnement d’exécution.
- **Notifications** : envoi de courriels via SMTP et notifications de changement de statut via une fonction Supabase et Resend.
- **Accès au matériel** : pages d’équipement et outils associés, dont génération de QR codes.

## Technologies

- Next.js 15 (App Router), React 19 et TypeScript
- Supabase : base PostgreSQL, authentification, stockage et fonction Edge
- Tailwind CSS, composants Radix UI
- Nodemailer pour SMTP, LibreOffice pour la conversion de documents

## Prérequis

- Node.js compatible avec Next.js 15
- npm
- Un projet Supabase configuré
- LibreOffice si la génération PDF à partir de modèles DOCX est utilisée

## Installation et démarrage

1. Installer les dépendances :

   ```bash
   npm ci
   ```

2. Créer un fichier `.env.local` à la racine et définir les variables nécessaires (voir [Configuration](#configuration)).
3. Initialiser la base Supabase avec le schéma et les migrations SQL du dossier `_db/`. Pour une base existante, appliquer uniquement les migrations manquantes, dans l’ordre requis, après vérification sur un environnement de test. Appliquer `_db/23_ticket_workflow_participants.sql` et `_db/24_admin_ticket_status_steps.sql` pour le suivi des étapes, puis `_db/25_atomic_ticket_resolution_confirmation.sql` pour enregistrer atomiquement la validation du demandeur et le passage au statut `closed`.
4. Lancer l’application :

   ```bash
   npm run dev
   ```

5. Ouvrir [http://localhost:3000/auth/login](http://localhost:3000/auth/login). Le tableau de bord se trouve sous `/dashboard`.

La page `/` est encore la page d’accueil par défaut de Next.js.

## Configuration

Ne jamais committer `.env.local`. Les clés de service et mots de passe ne doivent pas être exposés au navigateur ni préfixés par `NEXT_PUBLIC_`.

| Variable | Utilisation |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé publique Supabase utilisée par l’application |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé serveur réservée aux opérations administratives ; garder secrète |
| `NEXT_PUBLIC_SITE_URL` | URL publique du site, notamment pour les liens d’authentification et les courriels |
| `NEXT_PUBLIC_APP_URL` | URL de l’application utilisée notamment pour les liens/QR codes |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Paramètres SMTP pour les courriels envoyés par l’application |
| `ADMIN_EMAILS` | Adresses des administrateurs destinataires de certaines notifications |
| `TICKET_STATUS_EMAIL_FUNCTION_SECRET` | Secret partagé entre le serveur Next.js et la fonction Edge de notification des tickets |

Pour les courriels de statut, configurer également dans les secrets de la fonction Supabase `RESEND_API_KEY` et `TICKET_STATUS_EMAIL_FROM`. La valeur de `TICKET_STATUS_EMAIL_FUNCTION_SECRET` doit correspondre côté application et côté fonction. Ne pas publier ces secrets.

## Statuts des tickets

Les valeurs enregistrées en base sont affichées avec les libellés suivants :

| Valeur en base | Libellé affiché |
| --- | --- |
| `open` | Ouvert |
| `pending` | En attente de traitement |
| `in_progress` | En cours de traitement |
| `resolved` | Traitement terminé |
| `closed` | Validé |

Le parcours affiché est Ouvert → En attente de traitement → En cours de traitement → Traitement terminé → En attente de validation. Après confirmation par le demandeur, le dernier statut devient Validé. « En attente de validation » est un état d’affichage dérivé du statut `resolved` et de l’absence de confirmation; les valeurs enregistrées en base restent inchangées. Les anciens tickets enregistrés avec `processing` sont normalisés en `in_progress`.

## Pages principales

| URL | Fonction |
| --- | --- |
| `/auth/login` | Connexion |
| `/auth/reset-password` | Réinitialisation du mot de passe |
| `/dashboard` | Tableau de bord |
| `/dashboard/tickets` | Liste et suivi des tickets |
| `/dashboard/tickets/[id]` | Détail et conversation d’un ticket |
| `/dashboard/users` | Utilisateurs |
| `/dashboard/departments` | Départements |
| `/dashboard/subsidiaries` | Filiales |
| `/dashboard/calendar` | Calendrier |
| `/dashboard/stock` | Vue du stock |
| `/dashboard/stock/categories` | Catégories de matériel |
| `/dashboard/stock/models` | Modèles de matériel |
| `/dashboard/stock/assignments` | Affectations et rapports |
| `/equipment/[assignmentId]` | Page d’équipement |

Les routes API se trouvent dans `app/api/`. Elles couvrent notamment les départements, filiales, équipements, rapports PDF et traitement des modèles.

## Structure du dépôt

| Chemin | Contenu |
| --- | --- |
| `app/` | Pages Next.js, routes API et actions serveur |
| `components/` | Composants d’interface, dont les composants de tickets |
| `lib/` | Clients Supabase, services de courriel, PDF et documents |
| `shared/` | Logique partagée, notamment les statuts des tickets |
| `types/` | Types TypeScript |
| `utils/` | Utilitaires et intégration du middleware Supabase |
| `_db/` | Schéma et migrations SQL Supabase |
| `supabase/functions/` | Fonctions Edge Supabase |
| `scripts/` | Scripts de test et d’administration |
| `migrate_mysql_supabase_scripts/` | Scripts de migration de données MySQL vers Supabase |

## Commandes

| Commande | Description |
| --- | --- |
| `npm run dev` | Démarrer le serveur de développement |
| `npm run build` | Construire l’application pour la production |
| `npm run start` | Démarrer la version construite |
| `npm run lint` | Lancer le lint configuré dans le projet |
| `npm run test:smtp` | Vérifier l’envoi SMTP (nécessite une configuration valide) |
| `npm run test:smtp:advanced` | Lancer le test SMTP avancé (nécessite une configuration valide) |

## Documentation complémentaire

- [Configuration Supabase](./SUPABASE_SETUP.md)
- [Schéma et migrations de base de données](./_db/)
- [Traitement des modèles DOCX et génération PDF](./TEMPLATE_PROCESSING_README.md)
- [Modèles de rapports d’équipement](./TEMPLATE_USAGE.md)
- [Migration MySQL vers Supabase](./migrate_mysql_supabase_scripts/README.md)

Avant un déploiement, vérifier les variables d’environnement, appliquer les migrations SQL nécessaires et déployer la fonction Edge `ticket-status-email` si les notifications de statut sont activées. La configuration de déploiement Nixpacks se trouve dans `nixpacks.toml`.
