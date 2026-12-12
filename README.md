# WebProfileIFA

Monorepo terpadu untuk platform portofolio, blog interaktif, virtual lab, dan portal bimbingan akademik **WebProfileIFA** (`https://ilhamfirmanashari.my.id`).

## Struktur Direktori

```text
WebProfileIFA/
├── WebProfileIFA-FrontEnd/   # Next.js 16 (App Router, React 19, Three.js, Virtual Labs)
├── WebProfileIFA-Backend/    # NestJS 11 + Prisma ORM + SQLite + Docker/Deploy scripts
└── .github/workflows/        # Unified CI, Security (SAST/DAST/CodeQL/Fuzz), & CD Deploy
```

## Dokumentasi

- **Frontend:** [WebProfileIFA-FrontEnd/README.md](WebProfileIFA-FrontEnd/README.md)
- **Backend:** [WebProfileIFA-Backend/README.md](WebProfileIFA-Backend/README.md)
- **Deployment & CI/CD:** [WebProfileIFA-Backend/deploy/ci/README.md](WebProfileIFA-Backend/deploy/ci/README.md)

## Menjalankan Secara Lokal

Jalankan di dua terminal terpisah:

```bash
# Terminal 1 — Backend (http://localhost:3000/api)
cd WebProfileIFA-Backend
npm run start:dev

# Terminal 2 — Frontend (http://localhost:3001)
cd WebProfileIFA-FrontEnd
npm run dev
```
