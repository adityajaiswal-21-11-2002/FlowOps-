import { useEffect } from "react";
import { AuthProvider } from "./hooks/useAuth";
import { ApplicationRouter } from "./app/router";

export function App() {
  useEffect(() => {
    document.body.classList.add("theme-dark");
    return () => {
      document.body.classList.remove("theme-dark");
    };
  }, []);

  return (
    <AuthProvider>
      <ApplicationRouter />
    </AuthProvider>
  );
}
