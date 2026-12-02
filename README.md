# TaskMate — Student Task Management System

TaskMate is a responsive task planner for students. It brings assignments, exams, projects, personal tasks, deadlines, and progress into one place.

## Start the app

1. Install Node.js 20 or newer.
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

## Notes for a viva

- **Protected routes:** `Protected` in `App.jsx` checks the Firebase auth state and redirects signed-out users to login.
- **Authentication:** `authService.js` wraps Firebase account creation, sign-in, sign-out, and profile updates.
- **CRUD:** `taskService.js` writes task documents to Firestore; `TaskModal` collects form values and `TaskCard` provides completion and deletion actions.
- **Privacy:** Firestore rules check `request.auth.uid` against the task document's `userId`.
- **Charts and progress:** each page calculates its summaries from the current task list, then Recharts or CSS progress bars display the results.
