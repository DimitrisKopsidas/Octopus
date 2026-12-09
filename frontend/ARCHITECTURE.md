# Octopus Frontend Architecture

React 19 + Vite + Tailwind CSS v4 + TanStack Query + Zustand.

---

## 1. Directory Layout (`frontend/src/`)

```text
src/
├── main.jsx              # Router, QueryClientProvider, global modals & toasts
├── index.css             # Tailwind v4 theme tokens & animations
├── pages/                # Route-level screens (one file per route)
├── components/           # Feature & shared UI components
│   ├── ui/               # Reusable primitives (Modal, ConfirmModal, DatePicker, Pagination, Skeleton, ErrorState)
│   ├── layout/           # App shell, Navbar, Footer, UserMenu
│   ├── course/           # CourseStart panels, AdminQuizzesPanel, QuizEditorModal, CourseSettingsForm
│   ├── quizzes/          # QuizzesFilterModal (/quizzes)
│   ├── question/         # QuestionForm, QuestionImportForm, QuestionCard, StudyQuestionCard, ReviewCard
│   ├── test/             # Active quiz widgets (AnswerOption, Countdown, QuestionNavigator, FlagButton)
│   ├── community/        # Community directory & activity feed
│   ├── profile/          # Public & personal profile views
│   ├── user/             # UserAvatar, UserBadges, UserPreviewModal, AchievementCelebrationModal
│   ├── leaderboard/      # Leaderboard views + CourseSearchCombobox (reused in QuizzesFilterModal)
│   └── admin/            # Control Panel viewers (AuditLogs, CrashLogs, InviteCodes, UserManagement)
├── lib/
│   ├── api/              # Domain-split HTTP clients (mirrors hooks/queries/ 1-to-1)
│   ├── queryClient.js    # Single QueryClient + centralised `qk` query-key factory + error mapper
│   ├── features.js       # Feature flags (e.g. LEADERBOARD_ENABLED)
│   ├── scoring.js        # Answer normalisation & v2 submit payload builder
│   ├── badges.js         # Badge definitions, tiers & client-side unlock diffing
│   ├── achievementCelebration.js # Post-action profile diff -> celebration modal trigger
│   ├── auditActions.js   # Greek labels & tones for AuditAction enum & resource types
│   └── ...               # dates.js, roles.js, years.js, profiles.js, clientLog.js
├── hooks/
│   ├── queries/          # Domain-split TanStack Query hooks (mirrors lib/api/ 1-to-1)
│   └── ...               # Feature hooks (useCourseStart, useQuestionForm, useCountdown, useTestKeyboard, etc.)
├── store/                # Zustand client-only state (never duplicates server cache)
│   ├── testStore.js      # Active quiz session + submittedResult (persisted for refresh resilience)
│   ├── toastStore.js     # Single-slot toast queue with deduplication
│   ├── achievementCelebrationStore.js
│   ├── userPreviewStore.js
│   └── easterEggStore.js
└── content/              # Static Greek UI copy & roadmap JSONs (e.g. news.json, courseStart.json)
```

---

## 2. API & Server-State Layer (1-to-1 Domain Mirror)

All network access flows strictly through **`lib/api/` → `lib/queryClient.js` → `hooks/queries/`**:

| Domain | API module (`src/lib/api/`) | Query hooks (`src/hooks/queries/`) | Backend prefix |
|---|---|---|---|
| **HTTP Core** | `client.js` | — | `/api/v1` & `/api/v2` |
| **Auth** | `auth.js` (`authApi`) | `auth.js` (`useMe`, `useLogin`, `useLogout`, ...) | `/api/v1/auth`, `/api/v1/users/me` |
| **Courses** | `courses.js` (`coursesApi`) | `courses.js` (`useCourses`, `useCourse`, ...) | `/api/v1/courses` |
| **Questions** | `questions.js` (`questionsApi`) | `questions.js` (`useCourseQuestions`, CRUD/import) | `/api/v1/questions` |
| **Quizzes (v2)** | `quizzes.js` (`quizzesApi`) | `quizzes.js` (`useCourseQuizzes`, `useGenerateQuizzes`, ...) | `/api/v2/quizzes` |
| **Attempts (v2)** | `attempts.js` (`attemptsApi`) | `attempts.js` (`useMyAttempts`, `useSubmitAttempt`, counts) | `/api/v2/attempts` |
| **Course Progress** | `courseProgress.js` | `courseProgress.js` (optimistic watching/passed toggles) | `/api/v1/course-progress` |
| **Community** | `community.js` | `community.js` (`usePublicProfile`, directory, feed) | `/api/v1/community` |
| **Leaderboard** | `leaderboard.js` | `leaderboard.js` (gated by `LEADERBOARD_ENABLED`) | `/api/v1/leaderboard` |
| **Admin** | `admin.js` | `admin.js` (audit, crash, invite codes, users) | `/api/v1/*` |

Both `src/lib/api/index.js` and `src/hooks/queries/index.js` act as barrel entrypoints, so consumers can import either from `../lib/api` / `../hooks/queries` or from a specific domain file.

### Query Keys & Cache Invalidation (`lib/queryClient.js`)
- Every query key is built through the `qk` factory (`['domain', 'subkey', ...params]`).
- Default cache policy: `staleTime: 5 min`, `gcTime: 10 min`, `refetchOnWindowFocus: false` (prevents request bursts when students switch tabs mid-quiz), `retry: 1`.
- Mutations invalidate by prefix (e.g. `useSubmitAttempt` invalidates `qk.attempts.all` and `qk.community.all`; question writes invalidate questions, settings, quizzes, and courses-with-content).

---

## 3. Authentication & Token Refresh (`lib/api/client.js`)

- **Access token** lives **in memory only** (`memoryAccessToken`) — never in `localStorage`.
- **Refresh token** lives in an `httpOnly` cookie (`withCredentials: true`).
- Both `http` (`/api/v1`) and `httpV2` (`/api/v2`) share a single-flight 401 refresh queue (`isRefreshing` + `failedQueue`): if multiple concurrent requests hit `401`, only one `POST /api/v1/auth/refresh` runs while the rest wait and replay with the fresh token.
- `useMe()` (`staleTime: Infinity`) is the single source of truth for the logged-in user (including `role` and read-only `superAdmin`).

---

## 4. Quizzes v2 Flow

1. **Setup (`CourseStart.jsx` + `useCourseStart.js`):**
   - Step 1 (`StudyMaterialPanel`): reads active questions via `useCourseQuestions`, with client-side `Όλες / Τελική / Πρόοδος` filter.
   - Step 2 (`SystematicStudyPanel`): lists backend-managed sets from `GET /api/v2/courses/{id}/quizzes`, filtered by `EXAM` / `MIDTERM`.
   - Step 3 (`SandboxPanel`): custom simulation sized against `GET /api/v1/questions/{id}/info?examType=`.
2. **Start (`attemptsApi.startQuiz` / `startCustom`):**
   - Server creates a `QuizAttempt` and returns `attemptId`, `expiresAt`, and questions with `multiSelect` (no `isCorrect`).
   - Session is stored in `testStore` (Zustand `persist`), surviving page refreshes for both logged-in users and guests.
3. **Solve & Submit (`Test.jsx`):**
   - `useCountdown` syncs with server `expiresAt`.
   - `POST /api/v2/attempts/{id}/submit` grades server-side and returns `AttemptDetailDto` (stored in `testStore.submittedResult`).
   - Double-submit guard (`submittingRef`) + `409` recovery + `checkAchievementsAfter()` for logged-in users.
4. **Review & History (`Results.jsx`, `Quizzes.jsx`, `AttemptDetail.jsx`):**
   - `Results.jsx` renders directly from `submittedResult` (no client-side scoring).
   - `/quizzes` queries `GET /api/v2/attempts` with modal filters (`QuizzesFilterModal` + nested portal `DatePicker`).
   - `/quizzes/:attemptId` loads full review via `useMyAttempt` and supports redoing both fixed sets and custom simulations.

---

## 5. UI & Styling Conventions

- **Filter controls:** Use `components/ui/Modal.jsx` with draft / reset / apply state (see `CoursesFilterModal` and `QuizzesFilterModal`) rather than inline filter bars.
- **Native selects:** Styled with `appearance-none`, a trailing `ChevronDown` icon, and explicit `OPTION_CLASS` on `<option>` elements so dark mode renders cleanly across browsers.
- **Copy:** Keep static Greek UI strings in `src/content/*.json` rather than scattered inline where a content file exists.
- **Feature flags:** Toggle surfaces cleanly in `src/lib/features.js`.
- **Role / Super Admin UI:** `UserManagementViewer` and `InviteCodesViewer` mirror backend `superAdmin` guards (all enforcement is also server-side with `403`).
