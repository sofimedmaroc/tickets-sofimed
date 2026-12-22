# Procédure de validation sur copie isolée

Cette procédure n’a pas été exécutée dans cet environnement : aucun Supabase CLI, Docker ni client PostgreSQL n’y est disponible. Elle complète `stock-integration-test-plan.md` et ne constitue pas une autorisation d’accès à Production.

## Préparer la copie

1. Obtenir un snapshot autorisé et restaurer-le dans un projet Supabase dédié, séparé du projet de production. Anonymiser les données personnelles si nécessaire. N’utiliser ni les variables `.env.local` de l’application, ni une URL de connexion de production.
2. Vérifier dans le tableau de bord que le projet cible est le projet isolé. Consigner son identifiant de projet et la date du snapshot dans le rapport de test.
3. Vérifier les migrations déjà enregistrées dans `supabase_migrations.schema_migrations` et les signatures des tables. Le dépôt ne contient pas le schéma de base complet; une base vide ne permet donc pas de valider seule la compatibilité.
4. Relever avant migration les comptes et UUID de `stock_models` et `stock_assignments`, ainsi qu’un export en lecture seule de toutes les colonnes historiques. Conserver ce relevé hors de Production.
5. Appliquer seulement les migrations absentes, dans l’ordre du plan d’intégration. Ne pas réappliquer `20261221134000` ou `20261221143000` si elles sont déjà installées. Ne pas utiliser `supabase db reset` sur le snapshot restauré : cette commande reconstruit la base locale et peut détruire les données de test restaurées.

## Exécuter et comparer

1. Exécuter chaque scénario de `stock-integration-test-plan.md` avec les sessions anon, Manager actif et Admin actif correspondantes. Réserver des fixtures clairement marquées, créées uniquement dans la copie.
2. Vérifier après chaque essai les lignes de mouvement/journal et que l’opération refusée n’a laissé aucune écriture partielle.
3. Comparer les UUID et toutes les colonnes historiques des modèles et affectations avec le relevé initial. Les affectations non liées doivent rester non liées et `unresolved`; aucun rapprochement automatique n’est autorisé.
4. Inspecter les index, contraintes, triggers, policies RLS et privilèges effectifs après chaque migration. Tester les refus par RPC et par accès direct aux tables, pas seulement l’interface.
5. Supprimer uniquement les fixtures créées par les tests dans la copie, ou détruire la copie isolée après validation. Ne jamais appliquer cette procédure à une connexion de production.

## État de validation actuel

Les tests locaux PGlite des migrations IP et transfert, TypeScript, build Next.js et tests unitaires de règles ont réussi. Ils n’exécutent pas les migrations sur le schéma Supabase complet, ne testent pas les sessions/RLS Supabase, et ne remplacent aucun scénario du plan d’intégration. Tous ces scénarios restent à exécuter sur une copie isolée avant déploiement.
