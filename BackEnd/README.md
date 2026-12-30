## BackEnd

This backend is built to be ran as a docker container.  You can start the service with

```bash
docker compose up --build
```

Available npm scripts are:

```bash
npm run start
npm run dev
npm run lint
npm run format
```

Copy the .env.example to be a .env file and fill out the variables appropriately.  The defaults should work just fine, but you might need to deal with file ownership issues in /var/log or /opt/ depending on how this will be deployed.

The docker container relies on having access to a /var/log/Ginzu-Valuation folder, an existing database at data/ginzu.db in the BackEnd folder (the backend won't create one, but [db/migrate.py](../db/README.md) will), and a ticker.txt file in ../common/ticker.

The backend only accepts local connections (see docker-compose.yml) and expects one reverse proxy on the host, which must pass each client's address in X-Forwarded-For.

If you add the appropriate secrets to github, the [deploy_backend.yml] workflow will deploy this backend when manually triggered.