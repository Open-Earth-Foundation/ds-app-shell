# ds-app-shell

Main application shell connecting all of the apps for the GCoM Digital Service.

## Quick start

```
git clone https://github.com/Open-Earth-Foundation/ds-app-shell.git
```

### API

```
cd ds-app-shell/api
npm install
# TODO uncomment once database is set up
# bash scripts/start-db.sh   # starts a local Postgres via Docker
# cp env.example .env        # configure environment
# npm run db:migrate && npm run db:seed
npm run dev
```

### UI

```
cd ds-app-shell/ui
npm install
npm run dev
```
