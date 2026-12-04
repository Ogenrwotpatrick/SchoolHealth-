Backend service for SchoolHealth

Quick start (local):

- copy `.env.example` to `.env` and update values
- keep `HOST=0.0.0.0` and set `PORT=8084` so phones on the LAN can reach the API
- create the database tables with `mysql -u root -p < schema.sql` (or import `schema.sql` in phpMyAdmin)
- run `npm install`
- run `npm start`

The local XAMPP installation uses `school_health_db`. The student portal uses
its existing `students` table; run `migrations/001_student_portal_email.sql`
once if the optional email column is absent.
Run `migrations/002_emergency_contact_email.sql` once to store optional student
emergency-contact email addresses in the existing XAMPP database.

Authentication endpoints:

Admin endpoints (all require an Administrator bearer token):

- `GET /admin/students` lists active students.
- `POST /admin/students` creates a student account and health profile.
- `POST /admin/notifications` saves a notification for a student's dashboard.

After an Administrator signs in from the staff sign-in screen, the app opens the admin dashboard. Student registration saves a bcrypt password hash and health profile in MySQL. Notifications are stored in `parent_notifications` and shown in the student's Parent Notifications section. Configure `DB_HOST`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` in `backend/.env` for XAMPP MySQL; the default local database is `school_health_db`.

- `GET /ping` — basic network reachability check
- `GET /health` — API and database status

- `POST /auth/signup` — `fullName`, `registrationNo`, `admissionNo`, `dateOfBirth`, `gender`, `schoolLevel`, `email`, `password`
- `POST /auth/login` - student `admissionNo`, `password`
- `POST /auth/staff-login` - staff/admin `identifier` (username or email when available), `password`
- `GET /student/me` — bearer token required

Set `JWT_SECRET` to a long, private value before deployment.

Create an administrator or staff login interactively with `npm run create:staff-user` from the backend folder.

Password recovery sends the six-digit code by SMS through Africa's Talking.
Create/configure an Africa's Talking account for your deployment and set
`AT_USERNAME` and `AT_API_KEY` in `backend/.env`. Set `AT_SENDER_ID` only if
you have an approved sender ID; otherwise leave it blank. Ugandan local mobile
numbers such as `0761...` are converted to `+256761...` before sending. The API
only confirms a code was sent after the SMS provider accepts it. Provider
credentials must stay on the backend and must never be added to the mobile app.
If the provider rejects delivery (for example, invalid credentials or
insufficient account balance), the API returns `SMS_GATEWAY_FAILURE` and the
server logs the provider reason without logging the phone number or OTP.

With Docker:

- run `docker compose up --build`
