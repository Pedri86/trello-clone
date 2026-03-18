import React, { useState, useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import Login from "./components/Login";
import Board from "./components/Board";
import Register from "./components/Register";

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(
    !!localStorage.getItem("token"),
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    //Al cargar la app, verificamos si hay un token guardado
    const token = localStorage.getItem("token");
    setIsAuthenticated(!!token);
    setLoading(false);
  }, []);

  const handleLogin = () => {
    //Esta función se activará cuando el Login sea exitoso
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    // localStorage.removeItem('user');
    setIsAuthenticated(false);
  };

  if (loading) return null;

  return (
    <Router>
      <Routes>
        {/* 1. RUTA RAÍZ: Decide a dónde ir según el estado */}
        <Route
          path="/"
          element={
            <Navigate to={isAuthenticated ? "/board" : "/login"} replace />
          }
        />

        {/* 2. LOGIN: Si ya estoy dentro, me saca al board */}
        <Route
          path="/login"
          element={
            isAuthenticated ? (
              <Navigate to="/board" replace />
            ) : (
              <Login onLogin={handleLogin} />
            )
          }
        />

        {/* 3. REGISTER: Si ya estoy dentro, me saca al board */}
        <Route
          path="/register"
          element={
            isAuthenticated ? <Navigate to="/board" replace /> : <Register />
          }
        />

        {/* 4. BOARD: Solo si estoy autenticado. Si no, al login */}
        <Route
          path="/board"
          element={
            isAuthenticated ? (
              <Board onLogout={handleLogout} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* 5. COMODÍN: Cualquier otra ruta vuelve al inicio */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
