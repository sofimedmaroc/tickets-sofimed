# Plan de validation Stock SOFIMED

## Préparation de la copie isolée

1. Restaurer un snapshot chiffré/anonymisé dans un projet Supabase séparé. Ne pas pointer les variables `.env.local` du poste sur la production.
2. Avant toute migration corrective, relever les comptes et les identifiants des modèles et affectations présents dans le snapshot. Ces valeurs forment la référence de comparaison, sans nombre cible codé en dur.
3. Appliquer les migrations correctives uniquement sur cette copie, dans l’ordre, puis vérifier que les comptes et identifiants des modèles et affectations sont inchangés. Ne pas lancer les migrations de structure initiales sur une base qui les a déjà reçues.
4. Créer des fixtures identifiées comme tests dans la copie : un modèle actif existant, un administrateur actif, un manager actif, deux collaborateurs actifs dans deux filiales, et un équipement de test créé pendant le test. Ne réutiliser aucune ligne historique comme fixture.
5. Après les essais, supprimer uniquement les fixtures explicitement créées par le jeu de test, ou restaurer le snapshot isolé. Ne pas faire ce nettoyage en production.

## Cas d’intégration

Avant les scénarios, exécuter `stock-dashboard-reference.sql` avec une connexion
lecture seule sur la copie et conserver le résultat. Comparer ses quatre colonnes
avec les quatre cartes du dashboard, puis relancer la requête après chaque
scénario mutatif. Le nombre attribué est le nombre d’équipements distincts ayant
une affectation `assigned` avec `ended_at IS NULL`; il ne s’agit pas du nombre de
lignes historiques. Le nombre d’opérations compte les mouvements `assignment`
et `reassignment`, y compris les opérations historiques conservées.

Les tests ci-dessous doivent être exécutés par l’interface/API authentifiée et
vérifiés avec les lignes SQL correspondantes. PGlite ne remplace pas ces essais.

Exécuter les cas avec les sessions Supabase authentifiées correspondantes. Chaque cas vérifie également les lignes ajoutées à `stock_movements` et `stock_logs` ainsi que l’absence de modification des affectations historiques présentes au début du test.

| Cas | Résultat attendu |
| --- | --- |
| Modèle | Admin crée puis modifie un modèle de test sur la copie; les compteurs du catalogue utilisent les lignes réellement présentes. Manager et anon ne peuvent pas modifier le catalogue. |
| Création | Admin crée un équipement de test; IP IPv4/IPv6 hôte acceptée, IP/CIDR mal formée ou réseau rejetée; mouvement `entry` écrit une seule fois. |
| Modification | Admin modifie un équipement test; IP valide acceptée, invalide rejetée; transition/filiale produit un mouvement cohérent. |
| Attribution | Admin attribue un équipement confirmé et disponible à un collaborateur actif; état passe à `assigned`, une affectation liée et un mouvement sont créés. |
| Restitution | Admin restitue l’affectation active; `ended_at` est renseigné, l’équipement reçoit le statut/état demandés et le mouvement `return` est ajouté. |
| Réaffectation | Admin réaffecte une affectation active à un autre collaborateur; l’ancienne ligne est close et conservée, une nouvelle ligne est créée, sans état disponible intermédiaire. |
| Transfert interfiliales | Admin transfère un équipement actif vers une autre filiale; l’affectation active, l’équipement et le mouvement indiquent la destination, et le mouvement conserve les IDs source/destination et le collaborateur. |
| Réaffectation interfiliales | Admin réaffecte à un autre collaborateur d’une autre filiale; l’ancienne affectation reste close, une nouvelle ligne est créée et le mouvement contient les deux filiales et l’ancien/nouveau collaborateur. |
| Double attribution concurrente | Deux requêtes simultanées sur le même équipement ne créent qu’une affectation active; l’autre échoue sans laisser de mouvement partiel. |
| Réforme | Admin réforme un équipement; mouvement `retirement` conservé et l’équipement ne figure plus parmi les disponibles ni dans les candidats à attribution. |
| Indicateurs | Après chaque opération, comparer les quatre cartes aux requêtes SQL réelles (modèles actifs, équipements liés actifs, disponibilité physique, mouvements d’attribution/réaffectation). |
| Permissions admin | Les cinq RPC réussissent seulement pour un admin actif. |
| Permissions manager | Lectures autorisées selon RLS; toutes les mutations RPC et anciennes Server Actions sont refusées. |
| Permissions anon | RPC et API d’affectation refusées; aucune ligne n’est modifiée. |
| Page QR publique | La page reste utilisable sans session; seuls les détails opérationnels limités sont renvoyés, sans email, nom, IMEI, IP, notes ou caractéristiques privées. Admin/Manager actifs reçoivent le niveau interne. |
| Historique | Trigger refuse UPDATE/DELETE/TRUNCATE des mouvements et logs; aucune affectation ancienne n’est modifiée/supprimée. |
| Catalogue | Admin peut créer/modifier un modèle depuis le catalogue; les actions restent refusées aux managers. |
| Pagination du dashboard | Avec le snapshot réel, les comptes des affectations et mouvements correspondent aux comptes exacts SQL; vérifier qu’aucune limite fixe n’écarte une ligne. |

## Contrôles ciblés des sept migrations

Faire ces contrôles uniquement sur la copie isolée et noter version PostgreSQL,
identifiant du projet de test, versions déjà appliquées, heure de début/fin et
résultat. Ne jamais appliquer à nouveau une migration déjà enregistrée.

| Migration | Contrôle après application |
| --- | --- |
| `20261221134000_create_stock_equipment_structure.sql` | Vérifier tables `stock_equipments`, `stock_movements`, `stock_logs`, `stock_migration_map`; colonnes ajoutées à `stock_assignments`; FK, index, contraintes, triggers append-only et policies RLS. Comparer toutes les lignes historiques avant/après. |
| `20261221143000_create_stock_transaction_functions.sql` | Vérifier existence/signatures des six fonctions (`resolve_stock_actor` plus create/update/assign/return/reassign), `SECURITY DEFINER`, `search_path`, validations d’acteur et privilèges EXECUTE par rôle. Exercer chaque RPC, y compris erreur et rollback atomique. |
| `20261221191500_fix_stock_ip_validation_compatibility.sql` | Vérifier `stock_ip_is_valid(text)` et les appels depuis create/update; tester IPv4, IPv6, CIDR, chaînes invalides et cast nullable sur la version PostgreSQL cible. |
| `20261221200000_fix_stock_transfer_assignment_consistency.sql` | Vérifier la définition installée de `update_stock_equipment`; transférer un équipement attribué et contrôler filiale sur équipement, affectation et mouvement, avec IDs source/destination. |
| `20261222100000_reconcile_stock_assignment_manually.sql` | Vérifier la signature et les privilèges de `reconcile_stock_assignment`; tester modèle/identifiants incompatibles, historique déjà lié, acteur invalide, journal et registre de mapping. |
| `20261222110000_allow_sequential_stock_reconciliation.sql` | Vérifier l’index partiel actif (avec `status='assigned'` et `ended_at IS NULL`); tester périodes successives acceptées, chevauchement refusé, conservation des colonnes historiques et plusieurs entrées du registre. |
| `20261222120000_enforce_stock_availability_and_lock_order.sql` | Avant application, exécuter le contrôle préliminaire en lecture seule sur lignes `available` avec état absent/invalide. Après, vérifier la contrainte, tester équipement cassé/non confirmé/désactivé, puis concurrence et ordre de verrouillage sur attribution/réconciliation. |

Pour chaque RPC, inspecter `pg_proc.prosecdef`, `proconfig`, `pg_get_functiondef`,
`has_function_privilege` pour `anon`, `authenticated`, `service_role`, et les
privilèges de tables. Vérifier `pg_policies` pour les quatre tables stock,
ainsi que les triggers UPDATE/DELETE/TRUNCATE sur mouvements et journaux. Les
assertions doivent inclure admin actif autorisé, manager/utilisateur/anon refusés
en écriture et aucune ligne partielle après refus.

## Parcours d’intégration à enregistrer

Pour attribution, restitution, réaffectation et rapprochement historique,
capturer avant/après les UUID de l’équipement, de l’affectation, les statuts,
`ended_at`, le collaborateur, les filiales, les mouvements et journaux. Tester
également les refus (équipement indisponible, ID inexistant, mauvais modèle,
identifiants contradictoires, dates qui se chevauchent et rôles insuffisants).
Faire deux appels concurrents sur le même équipement et confirmer qu’un seul
aboutit, sans mouvement ni journal partiel pour l’appel refusé.

## Vérifications SQL à effectuer après les cas

- Contraintes et index uniques présents, notamment l’index partiel d’affectation active par équipement.
- Triggers d’immutabilité présents sur les mouvements et journaux.
- RLS activée et policies de lecture admin/manager en place; permissions d’écriture directes limitées au rôle de service.
- Comparer les identifiants historiques avant/après (pas seulement les comptes) et confirmer que chaque ligne présente avant les corrections est intacte.
- Garder toutes les affectations non liées dans l’état `unresolved` jusqu’à approbation humaine explicite. Aucun lien n’est fait par ce plan.

## Scénarios de rapprochement manuel (migration corrective)

| Cas | Résultat attendu |
| --- | --- |
| Rapprochement valide | Admin actif choisit une affectation non liée et un équipement existant du même modèle; liaison confirmée, anciennes colonnes inchangées, un `stock_logs` et un `stock_migration_map` ajoutés. Aucun équipement ni mouvement d’exploitation créé. |
| Conflits de données | Rejeter modèle incompatible, série/IMEI contradictoires, équipement inexistant, affectation déjà liée et équipement déjà associé à un autre historique. |
| Permissions | Manager, compte inactif, anon et absence de session refusés par l’action et la RPC; aucune écriture partielle. |
| Conflit simultané | Deux rapprochements concurrents vers le même équipement n’aboutissent pas à deux affectations actives; vérifier journaux et état final. |
| Indicateurs après rapprochement | Recharger le dashboard; vérifier affectations actives/non rapprochées, disponibilité, catégories et filiales avec les requêtes SQL réelles. |


## Correction des rapprochements successifs

Appliquer `20261222110000_allow_sequential_stock_reconciliation.sql` après `20261222100000_reconcile_stock_assignment_manually.sql` si les deux sont absentes. Cette correction remplace l’index partiel actif et la RPC; elle ne met à jour aucune ligne existante pendant son application. Les tests d’intégration doivent ensuite confirmer qu’une ancienne période terminée, une deuxième période terminée et une période active non chevauchante peuvent toutes pointer vers un équipement, tandis que deux périodes actives ou chevauchantes sont refusées. Vérifier que `legacy_assignment_id` reste le pointeur de compatibilité initial et que chaque lien a sa propre entrée `stock_migration_map` et `stock_logs`.
