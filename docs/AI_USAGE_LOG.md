# AI Usage Log

This log records AI assistance phase by phase for transparency and reflection.

## Template Entry

- **Phase**: Phase X — <Title>
- **Date**: YYYY-MM-DD
- **What AI generated**: <Files, tests, boilerplate, or plans drafted with AI>
- **What I reviewed or changed**: <Checks run, corrections made, or decisions overridden>
- **What I learned**: <Key technical or process takeaways>

---

## Phase 0 — Repository Bootstrap

- **Phase**: Phase 0 — Repository bootstrap
- **Date**: 2026-12-12
- **What AI generated**: Installed `nutlope/hallmark` globally as requested, initialized the Git repository and `origin` remote, created `.agents/rules/project-rules.md`, monorepo skeleton folders (`backend/`, `frontend/`, `docs/`, `docs/screenshots/`, `prompts/.gitkeep`), `.gitignore`, `.editorconfig`, `docker-compose.yml`, `README.md` skeleton, and `docs/AI_USAGE_LOG.md`.
- **What I reviewed or changed**: Flagged the rule conflict between `nutlope/hallmark` / animated UI and `design-kit` (`design-rules.md` + `DESIGN_BRIEF.md`) before moving forward, and left `design-kit/` uncommitted pending user decision.
- **What I learned**: Checking rule conflicts early prevents rework in later frontend phases; explicit git staging keeps untracked design-kit files separate until approved.
