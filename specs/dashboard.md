# Course Enrollment Dashboard

## Route and access

Open `/dashboard` from **Course Enrollment Dashboard** in the shared footer. The page follows the local LMS's shared navigation access and displays aggregate counts only. Use the existing page header and footer.

## Counts

- Use the completed course registrations in PostgreSQL's `public.registration` table. The current application records a row when the course registration is submitted. Count each learner, identified by normalized email, once per course.
- Group by the saved course title and the recorded location. Trim and collapse whitespace in the category labels and show **Unknown** for missing values. Location stays at the level the learner entered.
- Return `byCourse` and `byLocation` from `GET /api/dashboard/enrollments`. Each contains entries with only `name` and `count`. Sort each list from largest to smallest, with names in order when counts are equal.

## Charts and feedback

- Fetch the counts with Axios. Show horizontal bar charts titled **Enrollment by Course** and **Enrollment by Location**. Show the count on every bar and mark every category tied for the largest count as **Top**.
- Use separate accessible colors for course and location. Keep labels readable at 320, 390, 768, and 1440 CSS pixels. Place the charts in one column when space is limited.
- Show a loading message while fetching, an empty message when there are no registrations, and a clear error with a keyboard-accessible **Retry** action.

## Acceptance checks

- Open `/dashboard` from the footer and by direct URL. Verify browser back navigation and return links to LMS sections.
- Compare the endpoint and charts with PostgreSQL counts for an empty database, ties for first place, and blank historical course or location labels.
- Verify the loading, error, and retry states. Confirm that the endpoint returns category names and counts without learner records.
