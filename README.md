# TaskMate — Student Task Management System

TaskMate is a responsive task planner for students. It brings assignments, exams, projects, personal tasks, deadlines, and progress into one place.

## Start the app

1. Install Node.js 22 or newer.
2. In this folder, run `npm install` and then `npm run dev`.
3. Open the local URL printed by Vite.

The public landing page works before Firebase is configured. Sign in and the protected workspace show a setup guide until the Firebase web configuration is added.

## Connect Firebase

1. Create a Firebase project and register a **Web app** in Firebase Console.
2. In **Authentication → Sign-in method**, enable **Email/Password**.
3. Create a **Cloud Firestore** database.
4. Copy `.env.example` to `.env` and paste the web app values into the matching `VITE_FIREBASE_*` entries. These are the public Firebase web SDK settings; never put Admin SDK credentials or private keys in this file.
5. Publish the rules in `firestore.rules` from **Firestore → Rules**. If you use the Firebase CLI, `firebase.json` points at that rules file.
6. Stop and restart `npm run dev` after saving `.env`.

Each task document stores its owner's Firebase UID in `userId`. The Firestore rules only allow that signed-in UID to read, create, update, or delete its own task documents. User profile documents are stored at `users/{uid}`.

## Pages and features

- **Landing:** product overview and links to sign up or sign in.
- **Registration and login:** Firebase Email/Password accounts with client-side validation and readable Firebase error messages.
- **Overview:** live task totals, completion rate, task status distribution, recent tasks, and deadlines.
- **My tasks:** create, view, edit, complete, and delete tasks. Search by title, combine category, priority, and status filters, and sort by due date.
- **Deadlines:** open tasks grouped by due date, with overdue items highlighted. Select a task to edit its details.
- **Progress:** category and priority breakdowns, completion metrics, and recent completed tasks.
- **Profile:** account information and display-name updates. Sign out is available in the sidebar.

## Project map

```text
src/
  components/   shared sidebar, task cards, confirmation dialog, charts, task form, icons
  context/      authentication and live task state shared across pages
  firebase/     Firebase web SDK setup and configuration check
  pages/        landing, account forms, dashboard, tasks, deadlines, progress, profile
  services/     Firebase Authentication and Firestore operations
  utils/        task labels, date formatting, overdue check, statistics
  App.jsx       public and protected routes
  main.jsx      React entry point and top-level providers
  styles.css    responsive layout and visual styles
  redesign.css  premium SaaS theme and refined component styles
  tailwind.css  Tailwind base and reusable component utilities
  charts.css    Recharts sizing and chart details
firestore.rules Firebase ownership and access rules
```

## How the main pieces fit together

React components are small pieces of the interface. `App.jsx` maps URLs to pages, and the shared contexts keep the signed-in user and Firestore task list available to all protected pages. Firebase Authentication creates and restores accounts. Firestore stores tasks separately with `userId` set to the authenticated UID. The task service contains the create, read, update, and delete calls; Firestore snapshots update the screen as data changes.

Dashboard values come from `getStats(tasks)`, which counts completed, pending, in-progress, and overdue items from the subscribed Firestore task list. Completion percentage is completed tasks divided by all tasks, rounded to the nearest whole percent. No dashboard totals are hardcoded.

## Build and deploy

- Run `npm run build` to create the production site in `dist/`.
- Run `npm run preview` to inspect the production build locally.
- To use GitHub, create a repository and push this project from your own account after reviewing the files. Keep `.env` out of commits; `.gitignore` excludes it.
- To deploy to Vercel, import the GitHub repository, set the same `VITE_FIREBASE_*` environment variables in the Vercel project settings, and deploy. Vercel uses the included `vercel.json` rewrite to serve the React app on nested routes.

## Web push notifications (FCM)

The Profile & settings page has opt-in push controls for each browser and independent one-day, one-hour, 15-minute, and one-time overdue reminders. Tasks may store `dueTime` as `HH:mm` plus an IANA `timezone`; tasks without a due time remain date-only and never receive invented hour/minute reminders. Date-only tasks retain local-calendar day-before and overdue reminders; an existing date-only due-date reminder setting is also honored for backward compatibility. A private 15-minute Vercel schedule evaluates each task deadline in its saved time zone. Because Vercel may add up to 15 minutes of dispatch jitter, the 1-day and 1-hour reminders use a 31-minute window before their target; the 15-minute reminder can arrive in the final 31 minutes before the deadline. Overdue reminders are sent on the first scheduler run after the deadline. A Firestore transaction ledger deduplicates reminders per task/deadline/type, rechecks task ownership and state, and retries only devices that failed delivery. This is separate from the existing in-app reminders.

### Firebase setup

1. Confirm the Firebase project is `taskmate-3b23c` (the current local `.env` uses that project). Register the web app's production domain in Firebase Authentication → Settings → Authorized domains.
2. In Firebase Console → Project settings → Cloud Messaging, enable Firebase Cloud Messaging API if requested and create a Web Push certificate. Add its public key as `VITE_FIREBASE_VAPID_KEY` in local `.env` and in Vercel's Production (and Preview, if needed) environment variables. Keep the VAPID private key in Firebase; it does not belong in the web app.
3. Publish the updated ownership rules: `firebase deploy --only firestore:rules --project taskmate-3b23c`, or paste the checked-in `firestore.rules` into Firestore Rules in the Console and Publish. The client stores reminder preferences below each user's own `/users/{uid}` document. Device tokens are written by the verified server API below that same UID. Do not publish rules that grant public access.
### Vercel server settings

Add these server environment variables in Vercel (Production, and Preview if you will test pushes there):

- `FIREBASE_PROJECT_ID=taskmate-3b23c`
- `FIREBASE_SERVICE_ACCOUNT_JSON` = the full JSON for a server-only service account in `taskmate-3b23c`. Create/download its key in Firebase Console → Project settings → Service accounts → Generate new private key, then store the JSON only as this Vercel secret. In Google Cloud Console → IAM & Admin → IAM, grant that principal `Cloud Datastore User` (`roles/datastore.user`), `Firebase Authentication Admin` (`roles/firebaseauth.admin`, needed for revoked-token checking), and `Firebase Cloud Messaging API Admin` (`roles/firebasecloudmessaging.admin`). Never add this JSON to `.env`, source control, or any `VITE_*` variable. Set the Vercel project Node.js runtime to 22.x or newer for the current Firebase Admin SDK.
- `APP_BASE_URL` = the canonical HTTPS origin of the deployed TaskMate site, without a trailing slash (for example, `https://your-app.vercel.app`).

Vercel's serverless routes verify every Firebase ID token before registering/removing device tokens or sending a test notification. They reject mismatched Admin and web project IDs. The scheduled function is private and uses Vercel's signed schedule dispatch verification.

### Schedule capacity and deploy

The checked-in `vercel.json` schedules one private function every 15 minutes (about 2,880 runs in a 30-day month). Vercel's Schedules public-beta announcement lists 5,000 monthly runs on Hobby; this cadence is within that published allowance, before usage by any other schedules. Confirm the deployed project's remaining usage in Vercel. On Hobby, this is a best-effort scheduled reminder system, not a real-time delivery guarantee: 15-minute cadence plus up to 15-minute jitter can mean nearly 30 minutes between actual invocations, before FCM/browser delivery latency.

After setting the Vercel environment variables, redeploy the project. Vercel registers the static schedule from `vercel.json`; verify `taskmate-deadline-reminders` appears in the Schedules page and inspect run history. A production web deployment must use HTTPS for service workers and notifications. For local API-route testing, use `vercel dev` with the Vercel environment values; plain `npm run dev` serves the Vite frontend only.

After deployment, sign in and open Profile & settings. Click **Enable push notifications**, select the reminder preferences, and use **Send a test notification** to verify browser delivery. Then create a test task with a due date and time and inspect the Vercel schedule run history around its reminder windows. Browser permission, FCM/VAPID configuration, service account access, published Firestore rules, and an active Vercel schedule all have to be configured for end-to-end delivery. The source code does not claim live delivery until those Firebase and Vercel steps are complete.

## Notes for a viva

- **Protected routes:** `Protected` in `App.jsx` checks the Firebase auth state and redirects signed-out users to login.
- **Authentication:** `authService.js` wraps Firebase account creation, sign-in, sign-out, and profile updates.
- **CRUD:** `taskService.js` writes task documents to Firestore; `TaskModal` collects form values and `TaskCard` provides completion and deletion actions.
- **Privacy:** Firestore rules check `request.auth.uid` against the task document's `userId`.
- **Charts and progress:** each page calculates its summaries from the current task list, then Recharts or CSS progress bars display the results.
