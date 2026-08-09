# AI Event Creator — Team Split Overview

| # | Name | Role | Branch |
|---|------|------|--------|
| 1 | Yashvanth | Lead — Project Setup, Config, App.tsx, Repo mgmt | setup/project-config |
| 2 | Puvi | Backend Core (server.js, database.js) | feature/backend-core |
| 3 | Mark | Authentication (JWT, AuthContext, AuthModal) | feature/authentication |
| 4 | Thiru | Public Pages (Landing, Discovery, Event Details) | feature/public-pages |
| 5 | Gobi | Event Components (EventCard, RegistrationModal, TicketCard, EventWizard) | feature/event-components |
| 6 | Aswin | Dashboards (Organizer, Admin, QR Scanner) | feature/dashboards |
| 7 | Abirami | AI Module (AI Copilot, chatbots, AI backend service) | feature/ai-module |
| 8 | Nagaraj | User Dashboard + Common Components + Toast + Types | feature/user-dashboard-common |

## Order of work
1. **Yashvanth** first — repo create pannitu, GitHub la push pannitu, ellarukum access kudukanum (see `LEAD-SETUP-GUIDE.md` inside his folder).
2. Repo link kedaicha, **everyone clones it** and creates their own branch (see `GIT-COMMANDS.md` inside each person's folder).
3. Each person copies their zip's files into the same folder path in the cloned repo.
4. Add → Commit → Push → Pull Request → Yashvanth reviews & merges.

## Important note
- `token.json` and `temp_*.py` files unga original project la irundhaanga aana avai debug/test junk files (login token data irukku) — **repo la commit pannaadheenga**. Yashvanth already `.gitignore` vachu irukkaru, so venumna adhula add pannikonga.
- Ella files um already unga uploaded project la irundhu edukapattavai — same code, module vaari split panniten.

Naalaikku presentation ku, ovvoruthar avanga module + git commands (checkout, add, commit, push, PR) 1-2 nimisham explain pannalam.
