import React, { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import "../css/Column.css";
import "../css/Card.css";

function Card({
  cardId,
  text,
  onDelete,
  onUpdateText,
  columnId,
  onOpenComments,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [newText, setNewText] = useState(text);

  //1. Usar useSortable (necesario para listas reordenables):
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: cardId,
    data: { type: "card", columnId },
  });

  const style = {
    transform: CSS.Transform.toString(
      transform
        ? {
            ...transform,
            scaleY: isDragging ? 1.05 : 1,
          }
        : null,
    ),
    transition,
    rotate: isDragging ? "4deg" : "0deg",
    zIndex: isDragging ? 1000 : 1,
    opacity: isDragging ? 0.8 : 1,
    cursor: isDragging ? "grabbing" : "grab",
    boxShadow: isDragging
      ? "0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 10px 10px -5px rgba(0, 0, 0, 0.1)"
      : "0 1px 3px rgba(0,0,0,0.12)",
  };

  const handleBlur = () => {
    setIsEditing(false);
    if (newText !== text) {
      onUpdateText(cardId, newText);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleBlur();
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="card-item"
    >
      {isEditing ? (
        <input
          autoFocus
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          onPointerDown={(e) => e.stopPropagation()} //Para que no se inicie Drag al escribir
          className="input-card"
        />
      ) : (
        <span
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setIsEditing(true)}
          style={{ cursor: "text", display: "block", width: "100%" }}
        >
          {text}
        </span>
      )}

      <div style={{ display: "flex", gap: "4px", marginTop: "6px" }}>
        <button
          className="delete-btn"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDelete(cardId);
          }}
        >
          ❌
        </button>
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (onOpenComments) onOpenComments(cardId);
          }}
        >
          💬
        </button>
      </div>
    </div>
  );
}

export default Card;
