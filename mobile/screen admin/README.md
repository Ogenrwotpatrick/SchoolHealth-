# Administrator sign-in

The administrator sign-in page is available from the Staff and admin portal on
`PortalEntryScreen`. It displays the Elite School logo and calls
`POST /auth/admin-login`. The backend accepts only active Administrator
accounts from the MySQL `users` table; the separate `/auth/staff-login` route
continues to support other staff roles.

Create an administrator login from the backend folder with:

```powershell
npm run create:staff-user
```

Choose `Administrator` when prompted. The command requests the username, name,
role, and password interactively, with password input hidden. No default
administrator login is created.
