# 🚀 TaskFlow Pro — Modern Task & Project Management

A sleek, state-of-the-art task management web application built with pure HTML5, modern Vanilla CSS, and clean modular JavaScript. Designed for high productivity with zero build setup required.

![TaskFlow Pro Preview](https://img.shields.io/badge/Status-Complete-success?style=for-the-badge)
![Tech Stack](https://img.shields.io/badge/Stack-HTML5%20•%20CSS3%20•%20JavaScript-6366f1?style=for-the-badge)
[![Live Demo](https://img.shields.io/badge/Live_Demo-taskflowproapp.pages.dev-f38020?style=for-the-badge&logo=cloudflarepages&logoColor=white)](https://taskflowproapp.pages.dev/)

---

## ✨ Features

- **Multi-View Workflow**:
  - 📋 **Kanban Board View**: Fluid HTML5 Drag & Drop across *To Do*, *In Progress*, *In Review*, and *Done* columns.
  - 📝 **Structured List View**: Interactive table with inline checkbox completion and fast scanning.
  - 📊 **Productivity Analytics**: Real-time SVG circular completion chart, priority breakdown bar graphs, and workflow distribution metrics.
- **Micro-Interactions & Delighters**:
  - 🎉 **Canvas Confetti Cannon**: Burst of celebration particles upon task completion.
  - 🔔 **Harmonic Audio Chime**: Synthesized satisfying bell sound using the Web Audio API (toggleable on/off).
  - 🌓 **Instant Theme Switching**: Deep Dark Slate default with glowing accents and crisp Light Mode.
- **Task Attributes**:
  - Priority levels (🔴 Urgent, 🟠 High, 🔵 Medium, 🟢 Low) with glowing status indicators.
  - Category tags (💼 Work, 👤 Personal, 🎨 Design, ⚡ Dev, 🔥 Urgent, etc.).
  - Subtask checklists with progress indicators.
  - Due date tracking with smart relative badges (*Overdue*, *Today*, *Tomorrow*).
- **Search & Filtering**:
  - Global real-time search across titles, descriptions, categories, and subtasks.
  - Fast category pill filters & priority filters.
  - Flexible sorting (Newest first, Oldest first, Earliest Due Date, Highest Priority, Title A-Z).
- **Zero-Backend Persistence**:
  - Automatic `localStorage` synchronization.
  - One-click JSON backup export and import.
  - Demo data reset & bulk clear tools.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `N` | Open **New Task** modal |
| `/` or `Ctrl + K` | Focus **Quick Search** input |
| `1` | Switch to **Kanban Board** |
| `2` | Switch to **List View** |
| `3` | Switch to **Analytics Dashboard** |
| `Esc` | Close any active modal |

---

## 🚀 How to Run

1. Open `index.html` directly in any modern web browser (Google Chrome, Firefox, Edge, Safari).
2. Alternatively, serve with any local HTTP server:
   ```bash
   python3 -m http.server 8080
   # Open http://localhost:8080 in your browser
   ```
