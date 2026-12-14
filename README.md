# Student Grade Tracker

A public, cross-platform **Student Grade Tracker** web application and Java program built to run on **Windows, macOS, Linux, Docker, and GitHub Pages**.

It fulfills every requirement of **Task 1: Student Grade Tracker**:
- Input and manage student names, IDs, and numeric grades (`0–100`)
- Calculate **average**, **highest**, and **lowest** scores (per student and class-wide)
- Uses Java **`ArrayList`** and **arrays** (`double[]`) to store and manage data (`src/Student.java`, `src/GradeManager.java`)
- Displays a **Summary Report** of all students (Web modal, downloadable `.txt`, printable PDF, CSV export, and Console CLI)
- Provides both a **Web GUI** (`public/`) powered by a built-in zero-dependency **Java HTTP Server** (`src/GradeTrackerServer.java`) and a **Console-based CLI** (`src/ConsoleApp.java`)
- Includes a zero-dependency **Node.js server** (`server.js`) and **browser `localStorage` fallback** so it runs everywhere, including static hosting on **GitHub Pages**

---

## Project Structure

```text
student-grade-tracker/
├── .github/
│   └── workflows/
│       └── pages.yml             # Auto-deploys public/ to GitHub Pages
├── public/
│   ├── index.html                # Responsive Web GUI
│   ├── styles.css                # Clean modern dashboard styling
│   └── app.js                    # Frontend logic (API sync + Static fallback)
├── src/
│   ├── Student.java              # Student model (ArrayList<Double> & double[] scores)
│   ├── GradeManager.java         # ArrayList<Student> roster, stats & summary report
│   ├── SimpleJson.java           # Lightweight zero-dependency JSON parser/escaper
│   ├── GradeTrackerServer.java   # Built-in Java HTTP server + REST API (JDK 11+)
│   └── ConsoleApp.java           # Optional Console-based Java interface
├── server.js                     # Cross-platform Node.js server (zero dependencies)
├── package.json                  # Node.js metadata & start script
├── index.html                    # Root redirect to public/ for branch-based GitHub Pages
├── Dockerfile                    # Universal container image (Eclipse Temurin JDK 17)
├── render.yaml                   # One-click Render Docker web service config
├── start.bat                     # One-click Windows launcher (Java or Node)
├── start.sh                      # One-click macOS/Linux launcher (Java or Node)
├── .gitignore
├── LICENSE
└── README.md
```

---

## How to Run Locally (Any OS)

### Option 1: Run with Java (Recommended)
Requires **Java JDK 11 or newer** (no Maven, Gradle, or external JARs required).

```bash
# 1. Compile all Java files
mkdir -p out
javac -d out src/*.java

# 2. Start the Web Server
java -cp out GradeTrackerServer
```
Open **http://localhost:8080** in your browser.

To run the **Console-based CLI** instead:
```bash
java -cp out ConsoleApp
```

### Option 2: Run with Node.js (Zero Dependencies)
Requires **Node.js 18+** (no `npm install` needed):
```bash
node server.js
```
Open **http://localhost:8080** in your browser.

### Option 3: One-Click Launcher
- **Windows:** Double-click `start.bat` (or run `.\start.bat` in PowerShell)
- **macOS / Linux:** Run `chmod +x start.sh && ./start.sh`

### Option 4: Run with Docker
```bash
docker build -t student-grade-tracker .
docker run -p 8080:8080 student-grade-tracker
```

---

## How to Publish on GitHub as a Public Website

### 1. Push This Repository to GitHub
Create a new public repository on GitHub (for example `student-grade-tracker`), then run:

```bash
git init
git add .
git commit -m "Initial commit: Student Grade Tracker web app and Java server"
git branch -M main
git remote add origin https://github.com/<YOUR-USERNAME>/student-grade-tracker.git
git push -u origin main
```

### 2. Enable Your Public Website (Free via GitHub Pages)
This repository works with **either** GitHub Pages deployment mode:
1. Open your GitHub repository → **Settings** → **Pages**.
2. Under **Build and deployment → Source**:
   - Choose **GitHub Actions** (recommended — uses `.github/workflows/pages.yml` to publish `public/` directly), **or**
   - Choose **Deploy from a branch** → `main` → `/ (root)` (uses the root `index.html` redirect into `public/`).
3. Your public website will be live at:
   `https://<YOUR-USERNAME>.github.io/student-grade-tracker/`

> When hosted on GitHub Pages (static hosting), the frontend automatically runs in **Browser Mode (`localStorage`)** so visitors can add/edit grades and generate summary reports right away without needing a backend server.

### 3. Optional: Host the Full Java Backend Publicly (Render / Railway / Fly.io)
Because the project includes a `Dockerfile` and reads the `PORT` environment variable (`0.0.0.0:$PORT`), you can also deploy the live **Java HTTP Server** directly on platforms like **Render**, **Railway**, or **Fly.io** by connecting your GitHub repository and selecting **Docker**.

---

## REST API Endpoints (Java & Node Servers)

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Returns server status and backend type (`java` or `node`) |
| `GET` | `/api/students` | Returns all students, class summary statistics, and text report |
| `POST` | `/api/students` | Adds a new student (`{ "name": "...", "id": "...", "scores": [90, 85] }`) |
| `POST` | `/api/students/:id/scores` | Appends a score (`{ "score": 92.5 }`) to an existing student |
| `PUT` | `/api/students/:id` | Updates a student's name and/or scores array |
| `DELETE` | `/api/students/:id` | Deletes a student from the roster |
| `POST` | `/api/students/reset?mode=sample\|empty` | Loads sample students or clears all records |
| `GET` | `/api/report` | Returns the full JSON summary and formatted plain-text report |

---

## License

MIT License — see [LICENSE](LICENSE).
