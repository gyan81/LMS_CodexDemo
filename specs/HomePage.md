# LMS Portal Homepage

## Goal

Give visitors a single page where they can discover the LMS, compare courses, and find registration and support. This is the public homepage for Fieldwork, a working name for the portal.

## Explore the LMS Portal

| Section | Visitor journey | Scope requirements |
| --- | --- | --- |
| Home | Discover self-paced technology courses, browse four featured courses in a carousel, and follow the primary action to the catalog. | `CAT-01`, `CAT-02`, `UX-01`, `UX-02`, `UX-03` |
| Courses | Browse the proposed courses, the three additional stack courses, and LLM. Compare level, duration, and INR price, and search titles and descriptions. Filter by level or free/paid status and clear filters from the empty state. Open a course to view its sample overview, outcomes, prerequisites, and curriculum. | `CAT-01`, `CAT-02`, `UX-02`, `UX-03` |
| Recommendation | Browse recommended technology topics and skills to try. | `UX-01`, `UX-02`, `UX-03` |
| Registration | Register interest in a course from the navigation or from course details. The course-specific action preselects that course in the form. | `CAT-03`, `UX-02`, `UX-03` |
| External Data | Open the External Data view and browse users from the external API. | `UX-01`, `UX-02`, `UX-03` |
| Rules | Read learner expectations for respectful conduct, original work, and account security. | `UX-01`, `UX-03` |
| Contact Us | Find the support area and preview the inquiry form. | `UX-02`, `UX-03` |

The catalog is based on the proposed launch catalog in [project-scope.md](../project-scope.md) and follows the discovery and account journeys in the [source PRD](../LMSPRD.PDF). Course descriptions and curricula are sample content. Registration saves course interest in PostgreSQL. The contact form previews inquiries in the browser. Account access, enrollment, checkout, lesson access, and support delivery remain launch work.

## Featured course carousel

- Place the carousel on Home between the course facts and the catalog. Show one slide at a time in this order. Start with **MEAN STACK**, followed by **MERN STACK**, **FULL STACK**, and **LLM**.
- Advance one slide every five seconds and loop from **LLM** back to **MEAN STACK**. Provide **Pause** and **Play** buttons, **Previous** and **Next** buttons, and a button for each course. Manual navigation wraps in both directions.
- Pause while the mouse is over the carousel, while course details are open, or while the Home view is hidden. Stop on keyboard focus or manual slide selection until the user selects **Play**. Start paused when reduced motion is enabled. Announce changes when automatic rotation is paused.
- Display the course description, level, duration, price, and a **View course** action using the shared catalog data and details. Include **LLM** in the catalog with sample course details, duration, and pricing.
- Use the existing typography, muted colors, and spacing. Keep controls usable by keyboard and touch at phone, tablet, and desktop widths and honor reduced-motion preferences.

## Stack courses

- Add **MEAN STACK**, **MERN STACK**, and **FULL STACK** to the Courses catalog. Use the existing course card styling, search, filters, and details. The new courses use sample levels, durations, and prices.
- While the mouse pointer is over the **MEAN STACK** card, show a list in this order.

  1. Mongo
  2. Express
  3. Angular
  4. Node

- Hide the list when the mouse leaves the card. Keep it hidden on keyboard focus and touch. The course details remain available through **View course**.

## Registration

- Show **Full name**, **Email address**, **Course**, and **Location** in that order. Location is an optional multiline textarea. Require the other fields and check the email format.
- Use **Submit** to send the name, email, selected course title, and location with Axios to `POST /api/registration`. Opening the form from course details preselects the course.
- Validate the submitted fields in Express, normalize the email to lowercase, and store the details in PostgreSQL's `public.registration` table. Enforce one registration per email, including simultaneous requests. Return HTTP 201 on success, 400 for invalid input, 409 for a duplicate email, and a generic 500 response for unexpected errors.

## External Data

- Selecting **External Data** opens the view within the React single-page application. When the view opens, fetch users with `axios.get('https://jsonplaceholder.typicode.com/users')`.
- Render one row per returned user. Show **Name** (`name`), **Username** (`username`), **Email** (`email`), **Phone** (`phone`), and **Company** (`company.name`) in that order.
- Show **Loading users…** while the request is pending and **No users found.** when the response contains an empty array. If the request fails, show **Unable to load users.** with a keyboard-accessible **Retry** button. Retry repeats the request and returns the view to the loading state. Announce status messages to assistive technology.
- Use a semantic HTML table with `<thead>`, `<tbody>`, and `<th scope="col">` column headers. Match the LMS's League Spartan typography, muted colors, and spacing. On narrow screens, contain horizontal scrolling within the table wrapper and keep every column reachable by touch and keyboard.

## Implementation and design

- Open the [Course Enrollment Dashboard](dashboard.md) at `/dashboard` from the shared footer.
- Scaffold a React single-page application with `npx create-vite`. Keep the navigation order **Home → Courses → Recommendation → Registration → External Data → Rules → Contact Us**. Open each destination without a full-page reload. On smaller screens, use a keyboard-accessible menu button to reveal the navigation.
- Use League Spartan for headings, body text, and form controls. Use solid, muted colors for backgrounds, borders, and buttons.
- Show photographs in grayscale by default. Reveal their color on pointer hover, keyboard focus, or touch activation. Use `cubic-bezier(0.16, 1, 0.3, 1)` for all reveals and honor reduced-motion preferences.
- Provide keyboard access, visible focus, labeled controls, and accessible status feedback. Keep catalog prices and actions visible at each responsive width.

## Acceptance checks

- Verify the page at 320, 390, 768, and 1440 CSS pixels. The catalog uses one column on narrow screens, and the page fits without horizontal scrolling.
- Use the keyboard to open all sections, filter courses, open and dismiss course details, and submit the registration and contact forms. Verify that each course shows its level, duration, and price before sign-in.
- Verify grayscale defaults, color reveal on interaction, and reduced-motion behavior. Check the registration and support status feedback after valid submissions.
- Verify keyboard access, required fields, multiline and blank locations, and invalid emails. Confirm that successful registration stores the selected course and lowercase email. Simultaneous submissions for the same email return one 201 and one 409.
- Verify that **External Data** follows **Registration** and starts a request when opened. Test pending, populated, empty, and failed responses, including a successful retry. Confirm that every row maps the five fields correctly. At the responsive widths above, verify readable headers and confirm that any horizontal overflow stays inside the table wrapper.
- Find each stack course through catalog search and open its details. Verify the four **MEAN STACK** items appear in order on mouse hover and disappear on mouse exit. Verify keyboard focus, touch, and hovering either of the other stack cards leave the list hidden.
- Verify the carousel starts on **MEAN STACK**, cycles through the four courses in order, wraps in both directions, and supports direct selection. Confirm that **View course** opens the matching details and that registration carries that course forward. At the responsive widths above, check that all controls fit and can be reached without horizontal page scrolling.
- Verify the carousel advances after five seconds, wraps automatically, and waits a full five seconds after resuming. Verify **Pause**, **Play**, mouse hover, keyboard focus, and reduced-motion behavior.
