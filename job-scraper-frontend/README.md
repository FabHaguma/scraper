# Job Scraper Frontend

This is a modern and responsive frontend for the Job Scraper application, built with React and Vite. It provides a user-friendly interface to interact with the job scraper backend, allowing users to search for jobs from various websites, filter them by keywords, and view the results in a clean and organized manner.

This project was refactored to use a modern, component-based architecture with custom hooks for state management and a dedicated API service layer for maintainability and scalability.

## Features

-   **Instant filters.** The page loads every open job once, then filters in the browser. Job board tabs, categories and search need no button and send no request.
-   **Categories.** Software, data, IT, cybersecurity, finance, sales and marketing, health, and admin and HR. Tick the ones to include, open one to see its keywords, and add your own keywords or categories. With none ticked, every job is shown.
-   **Search.** Looks through titles, companies and places in every job. Categories pause while a search is typed.
-   **Job results.** Groups jobs by posting date, has views for new jobs and jobs closing within 3 days, and indicates when a site is showing its last saved results after a failed refresh.
-   **User-Friendly Interface:** Includes clear loading and error states to keep the user informed.
-   **Responsive Design:** The UI is designed to work well on various screen sizes.
-   **Clean Architecture:** Follows best practices with a clear separation of concerns (UI, state management, API calls).

UN Jobs (`unjobs`) and OppHub Africa (`opphubafrica`) are disabled.

## Tech Stack

-   **React:** For building the user interface.
-   **Vite:** As the build tool and development server.
-   **JavaScript (ES6+):** The core programming language.
-   **CSS:** For custom styling of the components.
-   **Fetch API:** For making requests to the backend.

## Prerequisites

-   Node.js 22.13 or later for local development with the backend
-   `npm` or `yarn`
-   The **Job Scraper Backend** must be running. Vite proxies `/api` to `http://127.0.0.1:5000`.

## Setup and Installation

1.  **Clone the repository** (if you haven't already).

2.  **Navigate to the project directory:**
    ```bash
    cd job-scraper-frontend
    ```

3.  **Install the dependencies:**
    ```bash
    # Using npm
    npm ci

    # Or using yarn
    yarn install
    ```

## Running the Application

Once the dependencies are installed and the backend server is running, you can start the frontend development server:

```bash
# Using npm
npm run dev

# Or using yarn
yarn dev
```

The application will be available at `http://localhost:5173` (or another port if 5173 is busy).

## Project Structure

The `src` directory is organized to separate concerns, making the project easier to manage:

```
src/
├── services/
│   └── api.js              # Requests to the backend API.
├── hooks/
│   ├── useJobs.js          # Loads every open job once, and reloads when needed.
│   └── useCategories.js    # Default categories plus the visitor's own, saved in the browser.
├── components/
│   ├── Header.jsx          # Title, search box and job board tabs.
│   ├── CategorySidebar.jsx # Categories beside the jobs, or above them on phones.
│   ├── CategoryItem.jsx    # One category with its collapsed keywords.
│   ├── JobResults.jsx      # Messages, counts and the job list.
│   ├── JobViews.jsx        # Matches, New and Closing soon.
│   ├── JobList.jsx         # Jobs grouped by posting date.
│   ├── JobCard.jsx         # One job.
│   ├── SkeletonLoader.jsx  # Placeholder during the first load.
│   └── Icon.jsx            # The line icons.
├── jobFilters.js           # Decides which jobs are shown.
├── jobDisplay.js           # Tidies titles, places and dates.
├── labels.js               # Names, icons and colours for sources and categories.
├── App.jsx                 # Connects the parts.
├── App.css                 # Component styles.
├── index.css               # Theme colours and base styles.
└── main.jsx                # Entry point.
```
