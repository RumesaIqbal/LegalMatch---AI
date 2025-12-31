// src/components/Sidebar.js
import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { adminApiFunctions } from "../api/adminapi";

const Sidebar = ({ onLogout }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [hovered, setHovered] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const menuItems = [
    { name: "Dashboard", path: "/admin-dashboard", icon: "🏠" },
    { name: "Clients", path: "/admin-dashboard/clients", icon: "👥" },
    { name: "Lawyers", path: "/admin-dashboard/lawyers", icon: "⚖️" },
    { name: "Invoices", path: "/admin-dashboard/invoices", icon: "🧾" },
  ];

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      
      // Call the API logout function
      await adminApiFunctions.logout();
      
      // Call the parent logout handler if provided
      if (onLogout) {
        onLogout();
      }
      
      // Navigate to login page
      navigate('/login');
    } catch (error) {
      console.error('Logout error:', error);
      
      // Even if API call fails, clear local storage and redirect
      if (onLogout) {
        onLogout();
      }
      navigate('/login');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div
      style={{
        width: "260px",
        background: "linear-gradient(180deg, #161038ff, #201138ff)",
        color: "#fff",
        padding: "22px",
        display: "flex",
        flexDirection: "column",
        position: "fixed",
        top: 0,
        left: 0,
        height: "100vh",
        overflowY: "auto",
        borderRight: "2px solid rgba(255,255,255,0.05)",
        boxShadow: "6px 0 20px rgba(0,0,0,0.35)",
      }}
    >
      <h2
        style={{
          fontSize: "26px",
          fontWeight: "800",
          marginBottom: "45px",
          background: "linear-gradient(90deg,#4f46e5,#f59e0b)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          letterSpacing: "1px",
        }}
      >
        Admin Panel
      </h2>

      <nav>
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {menuItems.map((item, index) => {
            const isActive = location.pathname === item.path;
            const isHovered = hovered === index;

            return (
              <li key={item.name} style={{ marginBottom: "18px" }}>
                <Link
                  to={item.path}
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "14px",
                    padding: "12px 16px",
                    borderRadius: "12px",
                    textDecoration: "none",
                    fontWeight: 500,
                    fontSize: "17px",
                    color: isActive ? "#fff" : "#d1d5db",
                    background: isActive
                      ? "linear-gradient(90deg, #4f46e5, #f59e0b)"
                      : isHovered
                      ? "rgba(255,255,255,0.12)"
                      : "transparent",
                    transform: isHovered ? "translateX(6px)" : "translateX(0)",
                    transition: "all 0.25s ease",
                    boxShadow: isActive
                      ? "0 4px 18px rgba(0,0,0,0.35)"
                      : "none",
                    border:
                      isHovered && !isActive
                        ? "1px solid rgba(255,255,255,0.15)"
                        : "1px solid transparent",
                  }}
                >
                  <span style={{ fontSize: "19px" }}>{item.icon}</span>
                  <span>{item.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Logout Button */}
      <div style={{ marginTop: "auto", paddingTop: "25px" }}>
        <button 
          onClick={handleLogout}
          disabled={isLoggingOut}
          style={{
            width: "100%",
            padding: "12px 16px",
            backgroundColor: isLoggingOut ? "#9ca3af" : "#dc2626",
            color: "white",
            border: "none",
            borderRadius: "12px",
            fontWeight: 500,
            fontSize: "16px",
            cursor: isLoggingOut ? "not-allowed" : "pointer",
            transition: "all 0.25s ease",
            boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
          }}
          onMouseEnter={(e) => {
            if (!isLoggingOut) {
              e.target.style.backgroundColor = "#b91c1c";
              e.target.style.transform = "translateY(-2px)";
            }
          }}
          onMouseLeave={(e) => {
            if (!isLoggingOut) {
              e.target.style.backgroundColor = "#dc2626";
              e.target.style.transform = "translateY(0)";
            }
          }}
        >
          {isLoggingOut ? (
            <>
              <span style={{ fontSize: "16px" }}>⏳</span>
              Logging Out...
            </>
          ) : (
            <>
              <span style={{ fontSize: "16px" }}>🚪</span>
              Logout
            </>
          )}
        </button>
      </div>

      <div
        style={{
          marginTop: "25px",
          paddingTop: "25px",
          fontSize: "14px",
          color: "#9ca3af",
          borderTop: "1px solid rgba(255,255,255,0.08)",
          textAlign: "center",
        }}
      >
        © 2025 Admin Dashboard
      </div>
    </div>
  );
};

export default Sidebar;