# Git/GitHub Guide — 3-Mark-Auth

## Un Task
Authentication - Login/Register, JWT, AuthContext, AuthModal

## Un branch name
`feature/authentication`

## Intha zip la irukura files (idha unga cloned repo la same path la potrunga)
  - server/middleware/auth.js
  - src/components/auth/AuthModal.tsx
  - src/context/AuthContext.tsx

---

## Step-by-step Git Commands

### 1. Repo clone panunga (Yashvanth main repo create pannitu, GitHub link kudukuvaru)
```bash
git clone <REPO_URL>
cd AI-EVENT-CREATER
```

### 2. Latest main branch ku update pannunga
```bash
git checkout main
git pull origin main
```

### 3. Unga oda separate branch create pannunga
```bash
git checkout -b feature/authentication
```

### 4. Intha zip la irukura files ah, cloned repo la same folder structure la copy pannunga
(Example: `src/pages/...` na, cloned repo oda `src/pages/` folder ku thaan copy pannanum)

### 5. Status check pannunga (enna changes irukku nu paakalam)
```bash
git status
```

### 6. Files ah staging ku add pannunga
```bash
git add .
```

### 7. Commit pannunga (clear message oda)
```bash
git commit -m "feat: Authentication - Login/Register, JWT, AuthContext, AuthModal"
```

### 8. Unga branch ah GitHub ku push pannunga
```bash
git push origin feature/authentication
```

### 9. GitHub la Pull Request (PR) create pannunga
- GitHub repo open pannunga
- "Compare & pull request" button click pannunga
- Base: `main` <- Compare: `feature/authentication`
- Title & description potu "Create pull request" click pannunga
- Reviewer ah Yashvanth (Lead) ah add pannunga

### 10. Review aana apparam, Lead merge pannuvaru
Merge aana apparam, local main ah update pannikonga:
```bash
git checkout main
git pull origin main
```

---

## Useful commands (any time)
```bash
git branch                 # current branches paakalam
git log --oneline          # commit history
git diff                   # changes paakalam
git stash                  # temp ah changes save pannunga (commit pannama)
git checkout feature/authentication       # back to unga branch
```

## Rules
- Direct ah main branch la commit pannaadheenga
- Ovvoru feature ku thani branch use pannunga
- Commit message clear ah irukanum (eg: feat: add login modal, fix: JWT token bug)
- Merge conflict vandha, Lead (Yashvanth) kitta help kekkanum
