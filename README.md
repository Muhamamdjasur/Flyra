# Flyra

Flight booking backend: Express, TypeScript, MongoDB (Mongoose), EJS admin panel.

## Run

```bash
npm install
cp .env.example .env      # write your MONGO_URL and secrets
npm run start:dev         # http://localhost:3003/admin
npm run seed              # sample flights with destination pictures (new terminal)
npm run smoke             # checks the API while the server is running
```

First open `/admin/signup` and create the agency account (only one is allowed).
New flights are created as PAUSE: change the status to PROCESS to show them.

- API for the frontend: [API.md](API.md)
- Study notes (Uzbek): [Konspekt.md](Konspekt.md)
