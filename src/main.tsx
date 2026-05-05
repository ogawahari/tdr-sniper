import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
} from "react-router-dom";
import { ProjectListPage } from "@/routes/ProjectListPage";
import { EditorPage } from "@/routes/EditorPage";
import { CharacterStudioPage } from "@/routes/CharacterStudioPage";
import { App } from "./App";
import "./styles.css";

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      { index: true, element: <Navigate to="/projects" replace /> },
      { path: "projects", element: <ProjectListPage /> },
      { path: "projects/:projectId", element: <EditorPage /> },
      {
        path: "projects/:projectId/character/:characterId",
        element: <CharacterStudioPage />,
      },
    ],
  },
]);

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("#root not found");

createRoot(rootEl).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
