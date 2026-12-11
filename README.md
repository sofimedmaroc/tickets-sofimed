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

## Inscription

L’inscription accepte les adresses `sofimedmaroc.com`, `jensenpompes.com`, `petronaco.com`, `sofimedfreezone.com` et leurs sous-domaines. Les demandes apparaissent en attente dans la gestion des utilisateurs ; un administrateur actif peut les valider ou les refuser.

Avant déploiement, désactiver les inscriptions publiques dans Supabase Auth et suivre la procédure ci-dessous. La migration corrigée doit encore être testée sur une instance Supabase distincte avant application en production. Si des clés étrangères existent sur le département ou la filiale des profils, vérifier que les valeurs « Non affecté » et « Non affectée » sont autorisées. Ne pas réactiver les inscriptions publiques directes : les demandes passent par l’application.

Activer la confirmation des emails Supabase et configurer son service d’envoi, `NEXT_PUBLIC_SITE_URL` ainsi que l’URL de redirection `/auth/confirm`. Après validation, le mot de passe initial est effacé et un lien de récupération est envoyé pour confirmer l’adresse et définir un nouveau mot de passe. Le modèle Supabase « Reset Password » doit envoyer le jeton à la route serveur, par exemple `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=recovery`. En cas d’échec d’envoi, l’administrateur peut renvoyer le lien depuis la gestion des utilisateurs. Tester le parcours complet sur Supabase et SMTP réels avant ouverture.

### Procédure pour le responsable Supabase

**Ne pas appliquer la migration en production en l’état.** Le correctif prend en charge `admin_created` aussi bien à l’insertion que lors d’une mise à jour ultérieure de `app_metadata`. Il est testé sur PostgreSQL isolé, mais doit encore être validé avec la version Supabase Auth réellement déployée et ses permissions. Voir le [code Supabase Auth](https://github.com/supabase/auth/blob/master/internal/api/admin.go).

La migration ne supprime ni profils ni sessions, mais elle remplace le trigger de création de profil et révoque certains droits. Elle attribue `approved` par défaut aux profils existants, sans changer leur champ `is_active` : vérifier au préalable qu’aucun profil existant ne doit rester en attente. Une décision est annulée si une ligne `auth.sessions` existe pour la demande, même expirée ; le responsable doit examiner ce cas avant toute intervention, sans supprimer de données sans autorisation. La validation d’une inscription efface le mot de passe initial pour imposer l’activation par email. Faire confirmer ces effets avant toute utilisation.

1. Identifier le projet et l’environnement exacts, restreindre les accès et obtenir une sauvegarde restaurable. Ne pas partager les mots de passe, clés de service ni URL de connexion contenant des secrets.
2. Dans Supabase Auth, désactiver **Allow new users to sign up** au niveau du projet, sans désactiver le fournisseur de connexion email. Les créations nécessaires passent par l’API administrateur côté serveur. Vérifier ce comportement sur la version déployée.
3. Dans le SQL Editor d’une base de test, vérifier en lecture seule la colonne, la fonction et les triggers existants :

   ```sql
   SELECT column_name, data_type, is_nullable, column_default
   FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'profiles'
     AND column_name = 'account_status';

   SELECT to_regprocedure('public.registration_validation_ready()');

   SELECT n.nspname, c.relname, t.tgname, pg_get_triggerdef(t.oid)
   FROM pg_trigger t
   JOIN pg_class c ON c.oid = t.tgrelid
   JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE NOT t.tgisinternal
     AND ((n.nspname = 'auth' AND c.relname = 'users')
       OR (n.nspname = 'public' AND c.relname = 'profiles'));

   SELECT conname, pg_get_constraintdef(oid)
   FROM pg_constraint
   WHERE conrelid = 'public.profiles'::regclass AND contype = 'f';

   SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
   FROM pg_policies
   WHERE schemaname IN ('public', 'storage');
   ```

4. Utiliser le SQL Editor de la base de test avec un rôle autorisé à modifier les objets concernés, notamment les triggers de `auth.users`, et à lire `auth.sessions`. Copier le fichier `_db/26_registration_validation.sql` complet et l’exécuter une seule fois ; arrêter et conserver l’erreur en cas d’échec. La transaction du fichier ne remplace pas une sauvegarde.
5. Réexécuter les requêtes de l’étape 3 : la colonne et la fonction doivent exister, ainsi que les triggers `block_pending_registration`, `on_auth_user_created`, `prepare_admin_created_user`, `complete_admin_created_user`, `protect_registration_fields` et `sync_registration_decision`. Cela vérifie leur présence, pas leur bon fonctionnement.
6. Avec des comptes de test dédiés, vérifier l’inscription, le refus des connexions avant validation et après refus, la validation par un autre administrateur actif, l’activation par email et la connexion après validation. Vérifier également l’accès des administrateurs existants et la création habituelle d’un utilisateur par un administrateur. Tester les sessions préexistantes, tous les modes Auth actifs, les politiques RLS et les accès directs à Supabase, y compris les liens de récupération et les JWT déjà émis. Le middleware vérifie l’authentification mais ne contrôle pas le statut de chaque profil : un JWT historique peut rester valide jusqu’à expiration. Ne passer en production qu’après réussite de tous ces essais et validation du responsable ; ne pas communiquer les identifiants de test.

La création existante par un administrateur utilise encore le mot de passe temporaire fixe `temp123!` et confirme l’email automatiquement. Ce risque préexistant n’est pas corrigé ici pour préserver ce parcours ; le responsable doit le traiter avant production.

L’email d’activation utilise **Supabase Auth**, et non les variables SMTP de l’application. Le responsable doit vérifier le SMTP ou fournisseur d’email configuré dans Supabase, la confirmation des emails, le modèle « Reset Password », les URL autorisées et l’envoi réel. L’inscription ne déclenche pas d’email aux administrateurs : ils doivent consulter les demandes dans `/dashboard/users`.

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
| `node --test scripts/test-registration.mjs` | Tester les règles de l’inscription avec des services simulés |
| `node --test scripts/test-registration-sql.mjs` | Tester la migration sur PostgreSQL PGlite isolé, sans connexion à Supabase |
| `npm run test:smtp` | Vérifier l’envoi SMTP (nécessite une configuration valide) |
| `npm run test:smtp:advanced` | Lancer le test SMTP avancé (nécessite une configuration valide) |

## Documentation complémentaire

- [Configuration Supabase](./SUPABASE_SETUP.md)
- [Schéma et migrations de base de données](./_db/)
- [Traitement des modèles DOCX et génération PDF](./TEMPLATE_PROCESSING_README.md)
- [Modèles de rapports d’équipement](./TEMPLATE_USAGE.md)
- [Migration MySQL vers Supabase](./migrate_mysql_supabase_scripts/README.md)

Avant un déploiement, vérifier les variables d’environnement, appliquer les migrations SQL nécessaires et déployer la fonction Edge `ticket-status-email` si les notifications de statut sont activées. La configuration de déploiement Nixpacks se trouve dans `nixpacks.toml`.
