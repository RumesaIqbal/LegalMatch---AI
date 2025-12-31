import React from "react";

const Card = ({ title, children, onClick }) => (
  <div
    onClick={onClick}
    style={{
      background: "#111827",
      color: "#fff",
      borderRadius: "12px",
      padding: "20px",
      marginBottom: "20px",
      cursor: onClick ? "pointer" : "default",
      boxShadow: "0 4px 10px rgba(0,0,0,0.3)"
    }}
  >
    <h3>{title}</h3>
    {children}
  </div>
);

export default Card;
