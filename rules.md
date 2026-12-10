# Repository Guidelines

## Project structure and scope

Read [project-scope.md](project-scope.md) for launch requirements and acceptance criteria. Use [LMSPRD.PDF](LMSPRD.PDF) for the source requirements. Reference requirement IDs such as `CAT-01` or `PAY-03` when proposing changes.

The workspace currently contains planning documents. As implementation begins, organize React UI code by feature and keep Express routes, business logic, and data access in separate modules. Store public UI assets with the frontend and serve protected lesson media from private storage through time-limited URLs.

## Build, test, and development commands

Document setup, required environment variables, and the actual run, build, lint, and test commands when the application is scaffolded. For example, once configured, `npm run dev` starts local development, `npm run build` produces a release build, and `npm test` runs automated checks. Run the applicable checks before submitting changes.

## Coding style and naming

Use two-space indentation for new JavaScript and JSX. Use PascalCase for React components (for example, `CourseCard.jsx`) and camelCase for functions and variables. Follow the project formatter and linter once configured. Keep authorization and final checkout total calculation on the server, and keep card data within provider-hosted checkout.

## Testing guidelines

Name new test files after the behavior or module they cover, such as `courseCatalog.test.js`. Verify changed behavior against the relevant scope criteria. For enrollment and payments, cover duplicate requests, out-of-order events, and refund access changes. For UI changes, check keyboard access and the relevant responsive widths in the scope.

## Commits and pull requests

Use a short imperative commit subject, such as “Add catalog price filters.” In pull requests, summarize the change, reference applicable requirement IDs and linked issues, and report the checks run and results. Include screenshots for visible changes and note any setup or provider configuration needed to verify the change.
