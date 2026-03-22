import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function AuthGuard({ children, allowedRoles = [] }) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    if (role === "customer") return <Navigate to="/customer" replace />;
    if (role === "admin") return <Navigate to="/dashboard" replace />;
    if (role === "cashier") return <Navigate to="/pos" replace />;
    return <Navigate to="/login" replace />;
  }

  return children;
}
