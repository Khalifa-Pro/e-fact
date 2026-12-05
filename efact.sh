#!/usr/bin/env bash
# Raccourcis d'exploitation. Usage : ./efact.sh <commande>
set -euo pipefail
cd "$(dirname "$0")"
DC=(docker compose --env-file .env.production -f docker-compose.prod.yml)

case "${1:-help}" in
  up)       "${DC[@]}" up -d --build ;;                         # démarrer / mettre à jour
  stop)     "${DC[@]}" down ;;                                  # arrêter (les données sont conservées)
  restart)  "${DC[@]}" restart app ;;
  logs)     "${DC[@]}" logs -f --tail=100 "${2:-app}" ;;
  status)   "${DC[@]}" ps ;;
  admin)    shift; "${DC[@]}" exec app node scripts/create-admin.mjs "$@" ;;       # créer un administrateur
  check)    shift; "${DC[@]}" exec app node scripts/admin-check.mjs "$@" ;;        # diagnostic de connexion admin
  backup)   "${DC[@]}" exec -T db pg_dump -U efact efact | gzip > "backups/manuel-$(date +%F-%H%M).sql.gz" && echo "Sauvegarde créée dans backups/" ;;
  restore)  # ./efact.sh restore backups/fichier.sql.gz   (ÉCRASE les données actuelles)
            read -r -p "Ceci remplace TOUTES les données actuelles. Taper OUI pour continuer : " r; [ "$r" = "OUI" ]
            "${DC[@]}" stop app
            "${DC[@]}" exec -T db psql -U efact -d postgres -c "DROP DATABASE efact;" -c "CREATE DATABASE efact OWNER efact;"
            gunzip -c "$2" | "${DC[@]}" exec -T db psql -U efact -d efact
            "${DC[@]}" start app ;;
  *) echo "Commandes : up | stop | restart | logs [service] | status | admin <email> | check <email> | backup | restore <fichier>" ;;
esac
