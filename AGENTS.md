# Repository Guidelines

## Project Structure & Module Organization
- `content/` holds page content (Markdown) such as `content/resume.md`.
- `data/` stores site data in YAML (home, news, resume, nav).
- `layouts/` contains Hugo templates and partials.
- `static/` contains static assets (images, JS) served as-is.
- `themes/qijiong/` is the custom theme with SCSS and theme config.
- `public/` is the generated site output; prefer regenerating via Hugo.

## Build, Test, and Development Commands
- `hugo server`: run the local dev server with live reload.
- `hugo`: build the static site into `public/`.
- No repo-specific build scripts are defined; use standard Hugo tooling.

## Coding Style & Naming Conventions
- HTML/Go templates use 4-space indentation as seen in `layouts/`.
- YAML uses 2-space indentation in `data/`.
- SCSS lives under `themes/qijiong/assets/scss/`; keep component files in
  `components/` and page-specific styles in `pages/`.
- Naming: use clear, descriptive keys in YAML (e.g., `featured_projects`) and
  CSS classes that match sections (`hero`, `news`, `section`).

## Testing Guidelines
- No automated test framework is configured.
- Validate changes by running `hugo server` and checking the affected pages.

## Commit & Pull Request Guidelines
- Commit messages are short, lowercase, and descriptive
  (e.g., `resume page done`).
- PRs should include a brief summary, linked issues if any, and screenshots
  for layout or styling changes.

## Configuration Tips
- Site metadata lives in `hugo.toml`.
- Homepage sections are driven by `data/home.yaml`; update this file to add
  or reorder sections.
