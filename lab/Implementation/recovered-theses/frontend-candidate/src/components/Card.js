import React from "react";

const Cards = ({ hitType, number, packet }) => {
  return (
    <article className="netpro-stat-card">
      <span className="netpro-stat-label">{hitType}</span>
      <strong className="netpro-stat-value">{number}</strong>
      <span className="netpro-stat-unit">{packet}</span>
    </article>
  );
};

export default Cards;
