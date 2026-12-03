# Party Invitation & Employee Attendance App

Mobile-first party banner, employee RSVP, live YES/NO totals, photo gallery and admin dashboard.

## 1. Create the Supabase project

1. Open https://supabase.com and create a project.
2. Open **SQL Editor** in your project.
3. Open `supabase.sql` from this folder, copy all SQL and run it.
4. In **Project Settings → API**, copy the Project URL and anon/public key.
5. Open `app.js` and replace:
   - `YOUR_SUPABASE_PROJECT_URL`
   - `YOUR_SUPABASE_ANON_KEY`

The anon/public key is intended for browser use. Never put a `service_role` key in frontend code.

## 2. Create your admin login

1. In Supabase, open **Authentication → Users → Add user**.
2. Create the admin email and password.
3. Copy the new user's UUID.
4. In SQL Editor, run this query with the real UUID:

```sql
insert into public.profiles(id, role)
values ('YOUR-ADMIN-USER-UUID', 'admin')
on conflict (id) do update set role = 'admin';
```

Only accounts assigned the `admin` role can edit party details or view the employee response list.

## 3. Run from VS Code

1. Extract the project ZIP.
2. Open the `party-attendance-app` folder in VS Code.
3. Install the **Live Server** extension.
4. Right-click `index.html` → **Open with Live Server**.
5. Test on your computer first, then deploy the folder to a static host such as Netlify, Vercel or Cloudflare Pages to share a public mobile link.

## 4. How it works

- Admin signs in using the Admin button and updates party title, chief guest, date, venue, message and Maps link.
- Employees enter name and employee ID, then choose YES or NO.
- Each employee ID can submit only once per party. There is no update/delete policy for employee responses.
- YES and NO totals are maintained by a database trigger and broadcast through Supabase Realtime.
- Employees and admins can upload event photos (image files up to 5 MB); uploaded photos appear in the shared gallery.
- Admin can see the employee-wise response list in the dashboard.

## Important setup notes

- This starter uses one event with ID `main-party`. To run another event, create a separate party row and change `PARTY_ID` in `app.js`.
- The photo bucket is public so visitors can see uploaded images. Do not upload private or sensitive photos.
- The public RSVP form does not require employee login. The unique employee ID constraint prevents duplicate submissions, but it does not verify that an entered ID belongs to a real employee. For verified employee identity, add company SSO or an employee authentication flow before production.
- Public photo upload is open to anyone with the link. For a production deployment, consider requiring employee authentication, adding upload moderation and applying CAPTCHA/rate limiting.
- Never expose your Supabase service-role key in `app.js`.
