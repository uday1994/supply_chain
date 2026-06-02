# ChatBot Frontend

React-based chat interface for the ChatBot application with streaming responses, rich markdown rendering, and conversation management.

## Tech Stack

- **React 19** with **TypeScript 5.7**
- **Vite 6** — fast dev server & build tool
- **Material UI 6** — component library with custom HPE-branded theme
- **React Router 7** — client-side routing with lazy-loaded pages
- **TanStack React Query 5** — server state management & caching
- **Axios** — HTTP client with interceptors
- **react-markdown** + **remark-gfm** + **react-syntax-highlighter** — rich markdown rendering with code block highlighting

## Project Structure

```
src/
├── api/          # API clients & type definitions
├── components/   # Reusable UI components (Chat, ErrorBoundary, etc.)
├── constants/    # App constants & env config
├── hooks/        # Custom React hooks (useChat, useChatSearch)
├── layout/       # App shell (Header)
├── lib/          # Axios instance & React Query client
├── pages/        # Page components (Home)
├── routes/       # Route definitions
├── styles/       # MUI theme & global styles
└── types/        # Shared TypeScript types
```

## Features

- **Streaming chat** — real-time token-by-token response rendering via SSE
- **Rich message rendering** — Markdown with tables, code blocks (syntax highlighted), blockquotes, and links
- **Conversation history** — browse, search, and delete past conversations
- **Collapsible sidebar** — conversation list with search and timestamps
- **Blinking cursor** — visual streaming indicator on the active assistant message
- **Welcome screen** — icon-based suggestion cards fetched from the backend
- **Responsive design** — works across desktop and mobile viewports

## Getting Started

### Prerequisites

- **Node.js** >= 18
- **npm** >= 9

### Install & Run

```bash
npm install
npm run dev
```

The frontend starts on **http://localhost:5173**.

### Environment Variables

Configured in `.env.development`:

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_APP_NAME` | `ChatBot` | App display name |
| `VITE_API_BASE_URL` | `http://localhost:8080` | Backend API URL |
| `VITE_API_TIMEOUT_MS` | `15000` | Axios request timeout |
| `VITE_FEATURE_DEVTOOLS` | `true` | Enable React Query DevTools |

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Run ESLint with auto-fix |
| `npm run format` | Format with Prettier |
| `npm run type-check` | Run TypeScript type checking |
