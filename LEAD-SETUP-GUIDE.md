# Lead Setup Guide — Yashvanth

Nee thaan repo create pannitu, team ku access kudukanum. Idha first pannu.

## 1. GitHub la new repo create pannu
- GitHub.com -> New Repository
- Name: `AI-EVENT-CREATER`
- Private (or Public) select pannu
- README, .gitignore add pannaadha (nee already project la irukku)

## 2. Local ah project setup pannu (VS Code la)
```bash
cd AI-EVENT-CREATER
git init
git add .
git commit -m "chore: initial project setup"
git branch -M main
git remote add origin <YOUR_GITHUB_REPO_URL>
git push -u origin main
```

> ⚠️ Push pannura munnadi `token.json`, `temp_*.py` files delete pannitu push pannu — avai test/debug junk files, avanga la login token/personal data irukku, repo la venam.

## 3. Team members ah GitHub repo la Collaborator ah add pannu
- Repo -> Settings -> Collaborators -> Add people
- 7 pera add pannu (Puvi, Mark, Thiru, Gobi, Aswin, Abirami, Nagaraj)

## 4. Main branch ah protect pannu (recommended)
- Settings -> Branches -> Add branch protection rule
- Branch name: `main`
- "Require a pull request before merging" ✅ tick pannu

## 5. Ovvoru member kum avanga branch name sollu (already fixed):
| Person | Branch |
|---|---|
| Puvi | feature/backend-core |
| Mark | feature/authentication |
| Thiru | feature/public-pages |
| Gobi | feature/event-components |
| Aswin | feature/dashboards |
| Abirami | feature/ai-module |
| Nagaraj | feature/user-dashboard-common |

## 6. Ovvoru PR vandha, review pannitu merge pannu
```bash
git checkout main
git pull origin main
git checkout <their-branch>
git merge main          # conflict irukka nu check pannu
```
GitHub la PR page open pannitu "Merge pull request" click pannu. Merge conflict irundha, adha resolve pannitu, `git add .` -> `git commit` -> push.

## 7. Ellarum merge aana apparam, final build pannu
```bash
npm install
npm run build
npm run start     # backend + frontend ஒரே நேரத்தில் run aagum
```

## Presentation ku (tomorrow) tips
- GitHub repo la "Insights -> Network/Graph" kaatunga — ella branches, commits, merges visual ah theriyum
- Ovvoru member 2 nimisham avanga module (enna panninanga, enna git commands use pannanga) explain pannalam
- `git log --oneline --graph --all` command run pannitu terminal la history kaatalam
