# Fieldwork LMS Homepage

React single-page homepage for the proposed learning portal. The [homepage spec](../specs/HomePage.md) describes the visitor journeys and scope requirements.

## Local development

Use Node.js 22.12 or newer from a supported LTS line. The React scaffold was created with `npx create-vite@8 frontend --template react --no-interactive`.

Run these commands from the `frontend` directory.

```sh
npm ci
npm run dev
```

Open the local address Vite prints. Vite forwards `/api` requests to the local registration backend on port 3001. Follow the [registration setup](../backend/README.md) to run both apps and connect PostgreSQL.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server. |
| `npm run lint` | Check the JavaScript and JSX with ESLint. |
| `npm run build` | Create a production build in `dist`. |
| `npm run preview` | Serve the production build locally. |

The courses use sample catalog data. The contact form is a browser-only preview.

## Responsive layout

Check the home page, Rules section, sign-in forms, and dashboards at 320, 390, 768, and 1440 CSS pixels (`UX-01`, `UX-03`). At phone and tablet widths, **Menu** opens the navigation and `Escape` closes it. The **Rules** link opens the learning rules on the home page at `/#rules`.

Images and native `<video>` elements scale within their containers. For a 16:9 video iframe, add `className="video-embed"` and a descriptive `title`. When adding course videos, include captions and follow the protected lesson access requirements. [Project scope](../project-scope.md)
