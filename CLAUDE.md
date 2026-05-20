# shiftline

This file provides context about the project for AI assistants.

## Project Overview

- **Ecosystem**: Typescript

## Tech Stack

- **Runtime**: node
- **Package Manager**: pnpm

### Frontend

- Framework: react-vite
- CSS: tailwind
- UI Library: shadcn-ui

### Backend

- Framework: hono
- Validation: zod

### Database

- Database: postgres
- ORM: prisma

### Additional Features

- Testing: vitest-playwright
- Email: nodemailer
- Realtime: socket-io
- Job Queue: inngest
- Logging: pino

## Project Structure

```
shiftline/
├── apps/
│   ├── web/         # Frontend application
│   └── server/      # Backend API
├── packages/
│   └── db/          # Database schema
```

## Common Commands

- `pnpm install` - Install dependencies
- `pnpm dev` - Start development server
- `pnpm build` - Build for production
- `pnpm test` - Run tests
- `pnpm db:push` - Push database schema
- `pnpm db:studio` - Open database UI

## Maintenance

Keep CLAUDE.md updated when:

- Adding/removing dependencies
- Changing project structure
- Adding new features or services
- Modifying build/dev workflows

AI assistants should suggest updates to this file when they notice relevant changes.
