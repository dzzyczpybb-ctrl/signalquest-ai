# SignalQuest AI

**Know what to test next.**

A decision-support app that helps small neighborhood service businesses choose, run and measure local marketing experiments.

Status: in development. See [docs/PROGRESS.md](docs/PROGRESS.md).

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000. The demos need no environment variables. Accounts (in progress) use the Supabase values named in [.env.example](.env.example); `npm run check:supabase` checks them.

## Checks

```bash
npm run lint
npm run build
npm test
```

## Documentation

- [Development plan](docs/PLAN.md)
- [Progress](docs/PROGRESS.md)
- [Decisions](docs/DECISIONS.md)
- [Original requirements, v0.6](docs/reference/)
