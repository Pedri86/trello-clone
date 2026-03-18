import React, { useState, useEffect, useMemo } from "react";
import {
  DndContext,
  closestCorners,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  KeyboardSensor,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  horizontalListSortingStrategy,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import Card from "./Card.jsx";
import Column from "./Column.jsx";
import AddCardInline from "../AddCardForm.jsx";
import api from "../utils/api.js";
import "../css/Board.css";

const API_URL = "http://localhost:3001/api/board";

function Board({ onLogout }) {
  const user = JSON.parse(localStorage.getItem("user"));
  const [columns, setColumns] = useState([]);
  const [boards, setBoards] = useState([]);
  const [selectedBoardId, setSelectedBoardId] = useState(null);
  const [newBoardTitle, setNewBoardTitle] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [columnAddingId, setColumnAddingId] = useState(null);
  //Estado para controlar el formulario de nueva columna
  const [isAddingColumn, setIsAddingColumn] = useState(false);
  const [newColumnTitle, SetNewColumnTitle] = useState("");
  const [activeItem, setActiveItem] = useState(null);
  const [commentsByCard, setCommentsByCard] = useState({});
  const [commentInputByCard, setCommentInputByCard] = useState({});
  const [commentModalCardId, setCommentModalCardId] = useState(null);
  const [isCommentModalOpen, setIsCommentModalOpen] = useState(false);

  //Estado para rastrear que columna tiene el titulo en edición
  const [editingColumnId, setEditingColumnId] = useState(null);
  const [tempTitle, setTempTitle] = useState("");

  // Configuración de sensores para dnd-kit (importante para evitar conflictos con clicks)
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5, // Empieza a arrastrar solo después de mover 5px
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // IDs de columnas memoizados para SortableContext
  const columnIds = useMemo(() => columns.map((col) => col.id), [columns]);

  const handleAddCard = async (columnId, text) => {
    try {
      const createdCard = await api("/board/cards", {
        method: "POST",
        body: JSON.stringify({
          text,
          column_id: columnId,
          board_id: selectedBoardId,
        }),
      });

      //Actualizamos el estado de React para que se vea al instante
      setColumns((prevColumn) =>
        prevColumn.map((col) =>
          col.id === columnId
            ? { ...col, cards: [...(col.cards || []), createdCard] }
            : col,
        ),
      );

      setColumnAddingId(null);
      console.log("Tarjeta creada:", createdCard);
    } catch (error) {
      console.error("No se pudo guardar la tarjeta", error);
      alert("No se pudo crear la tarjeta");
    }
  };

  const handleOpenComments = async (cardId) => {
    setCommentModalCardId(cardId);
    setIsCommentModalOpen(true);
    try {
      const comments = await api(`/board/cards/${cardId}/comments`);
      setCommentsByCard((prev) => ({ ...prev, [cardId]: comments }));
    } catch (error) {
      console.error("Error cargando comentarios", error);
    }
  };

  const handleCloseComments = () => {
    setCommentModalCardId(null);
    setIsCommentModalOpen(false);
  };

  const handleCommentChange = (cardId, value) => {
    setCommentInputByCard((prev) => ({ ...prev, [cardId]: value }));
  };

  const handleCommentAdd = async (cardId) => {
    const text = (commentInputByCard[cardId] || "").trim();
    if (!text) return;
    try {
      const comment = await api(`/board/cards/${cardId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      setCommentsByCard((prev) => ({
        ...prev,
        [cardId]: [...(prev[cardId] || []), comment],
      }));
      setCommentInputByCard((prev) => ({ ...prev, [cardId]: "" }));
    } catch (error) {
      console.error("No se pudo agregar comentario", error);
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        const boardsList = await api("/board/boards");
        setBoards(boardsList);

        let boardId = localStorage.getItem("selectedBoardId");

        // Si no hay board guardado, usamos el primero o null
        if (!boardId && boardsList.length > 0) boardId = boardsList[0].id;

        if (boardId) {
          setSelectedBoardId(boardId);
          localStorage.setItem("selectedBoardId", boardId);
        }

        const boardResponse = await api(
          `/board${boardId ? `?boardId=${boardId}` : ""}`,
        );
        setColumns(boardResponse.boardData || []);
      } catch (error) {
        console.error("Error al cargar tableros:", error);
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, []);

  // 3. Al empezar a arrastrar: Guardamos qué ítem es para pintarlo en el Overlay
  const handleDragStart = (event) => {
    const { active } = event;
    const { type } = active.data.current;

    if (type === "column") {
      const column = columns.find((c) => c.id === active.id);
      setActiveItem({ type: "column", data: column });
    }

    if (type === "card") {
      const card = columns
        .flatMap((c) => c.cards)
        .find((c) => c.id === active.id);
      const column = columns.find((c) =>
        c.cards.some((c) => c.id === active.id),
      );
      if (card && column) {
        setActiveItem({ type: "card", data: { ...card, columnId: column.id } });
      }
    }
  };

  // 4. Mientras arrastramos: Manejar el movimiento entre columnas (intercambio visual)
  const handleDragOver = (event) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    if (activeId === overId) return;

    const isActiveACard = active.data.current?.type === "card";
    const isOverACard = over.data.current?.type === "card";
    const isOverAColumn = over.data.current?.type === "column";

    if (!isActiveACard) return; // Si arrastramos columnas, lo maneja DragEnd

    // Encontrar columna de origen y destino
    const activeColumn = columns.find((col) =>
      col.cards.some((card) => card.id === activeId),
    );

    const overColumn = columns.find(
      (col) =>
        col.id === overId || col.cards.some((card) => card.id === overId),
    );

    if (!activeColumn || !overColumn) return;

    if (activeColumn !== overColumn) {
      setColumns((prev) => {
        const activeColumnIndex = prev.findIndex(
          (col) => col.id === activeColumn.id,
        );
        const overColumnIndex = prev.findIndex(
          (col) => col.id === overColumn.id,
        );

        // Lógica defensiva
        if (activeColumnIndex === -1 || overColumnIndex === -1) return prev;

        const newActiveColumn = { ...prev[activeColumnIndex] };
        const newOverColumn = { ...prev[overColumnIndex] };

        // Copiar array de tarjetas para no mutar estado directamente
        newActiveColumn.cards = [...newActiveColumn.cards];
        newOverColumn.cards = [...newOverColumn.cards];

        // Encontrar índices
        const activeCardIndex = newActiveColumn.cards.findIndex(
          (card) => card.id === activeId,
        );

        // Eliminar de origen
        let movedCard;
        if (activeCardIndex >= 0) {
          [movedCard] = newActiveColumn.cards.splice(activeCardIndex, 1);
        } else {
          // Caso raro: no encontrada
          return prev;
        }

        // Añadir a destino
        if (isOverACard) {
          const overCardIndex = newOverColumn.cards.findIndex(
            (card) => card.id === overId,
          );
          const isBelowOverItem =
            over &&
            active.rect.current.translated &&
            active.rect.current.translated.top >
              over.rect.top + over.rect.height;
          const modifier = isBelowOverItem ? 1 : 0;
          const newIndex =
            overCardIndex >= 0
              ? overCardIndex + modifier
              : newOverColumn.cards.length + 1;

          newOverColumn.cards.splice(newIndex, 0, {
            ...movedCard,
            column_id: overColumn.id,
          });
        } else {
          // Si se suelta sobre la columna vacía
          newOverColumn.cards.push({ ...movedCard, column_id: overColumn.id });
        }

        const newColumns = [...prev];
        newColumns[activeColumnIndex] = newActiveColumn;
        newColumns[overColumnIndex] = newOverColumn;

        return newColumns;
      });
    }
  };

  // 5. Al soltar: Persistir los cambios en la base de datos
  const handleDragEnd = (event) => {
    setActiveItem(null);
    const { active, over } = event;

    if (!over) return;

    const isColumnDrag = active.data.current?.type === "column";
    const isCardDrag = active.data.current?.type === "card";

    if (isColumnDrag) {
      setColumns((currentColumns) => {
        const oldIndex = currentColumns.findIndex(
          (col) => col.id === active.id,
        );
        const newIndex = currentColumns.findIndex((col) => col.id === over.id);

        if (oldIndex !== newIndex) {
          const reordered = arrayMove(currentColumns, oldIndex, newIndex);
          syncColumnOrder(reordered.map((c) => c.id));
          return reordered;
        }
        return currentColumns;
      });
    }

    if (isCardDrag) {
      // Buscamos la columna final donde cayó la tarjeta
      const finalColumn = columns.find((col) =>
        col.cards.some((c) => c.id === active.id),
      );
      if (finalColumn) {
        const oldIndex = finalColumn.cards.findIndex((c) => c.id === active.id);
        const newIndex =
          over.data.current?.type === "card"
            ? finalColumn.cards.findIndex((c) => c.id === over.id)
            : finalColumn.cards.length; // Si se suelta sobre la columna, va al final

        if (oldIndex !== newIndex) {
          setColumns((prev) => {
            const finalColIndex = prev.findIndex(
              (c) => c.id === finalColumn.id,
            );
            const reorderedCards = arrayMove(
              finalColumn.cards,
              oldIndex,
              newIndex,
            );
            const newCols = [...prev];
            newCols[finalColIndex] = { ...finalColumn, cards: reorderedCards };
            syncOrder(
              finalColumn.id,
              reorderedCards.map((c) => c.id),
            );
            return newCols;
          });
        } else {
          // Si no hubo reordenamiento, pero pudo haber cambio de columna, sincronizamos
          syncOrder(
            finalColumn.id,
            finalColumn.cards.map((c) => c.id),
          );
        }
      }
    }
  };

  //Funcion auxiliar para limpiar el fetch del handleDragEnd
  const syncOrder = async (columnId, cardIds) => {
    try {
      await api("/board/cards/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ columnId, cardIds }),
      });
      console.log("DB: Orden actualizado");
    } catch (error) {
      console.error("Error sincronizando orden:", error);
    }
  };

  // Función para sincronizar el orden de las columnas con el backend
  const syncColumnOrder = async (columnIds) => {
    try {
      await api("/board/columns/reorder", {
        // Asegúrate de crear esta ruta en tu backend (routes/boardRoutes.js)
        method: "PUT",
        body: JSON.stringify({ columnIds }),
      });
      console.log("DB: Orden de columnas actualizado");
    } catch (error) {
      console.error("Error sincronizando orden de columnas:", error);
    }
  };

  const handleUpdateCardText = async (cardId, updatedText) => {
    try {
      await api(`/board/cards/${cardId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: updatedText }),
      });

      console.log("Texto de la tarjeta actualizado");

      //Actualizar el estado local
      setColumns((prev) =>
        prev.map((col) => ({
          ...col,
          cards: col.cards.map((card) =>
            card.id === cardId ? { ...card, text: updatedText } : card,
          ),
        })),
      );
    } catch (error) {
      console.error(error);
      alert("No se pudo actualizar el texto");
    }
  };

  const handleDeleteCard = async (cardId) => {
    console.log("Click en borrar detectado");

    if (!window.confirm("Estas seguro de querer eliminar esta tarjeta?"))
      return;

    try {
      await api(`/board/cards/${cardId}`, {
        method: "DELETE",
      });

      console.log("Tarjeta borrada");

      //Actualiza el estado local para que desaparezca la tarjeta de la vista
      setColumns((prevColumns) =>
        prevColumns.map((col) => ({
          ...col,
          cards: col.cards.filter((card) => card.id !== cardId),
        })),
      );

      console.log("Tarjeta borrada del estado y de la Base de Datos");
    } catch (error) {
      console.error(error);
      console.log("Error al eliminar");
    }
  };

  ///Función de envío (nueva columna)
  const handleAddColumn = async () => {
    if (!newColumnTitle.trim()) return;

    try {
      //1. api ya hace fetch y el .json()
      const newCol = await api("/board/columns", {
        method: "POST",
        body: JSON.stringify({
          title: newColumnTitle,
          board_id: selectedBoardId,
        }),
      });

      console.log("Columna creada con exito", newCol);

      //Actualizamos el estado agregando la columna al final
      setColumns((prev) => {
        const currentColumns = Array.isArray(prev) ? prev : [];
        return [...currentColumns, newCol];
      });

      //Limpiamos
      setIsAddingColumn(false);
      SetNewColumnTitle("");
    } catch (error) {
      console.error(error);
    }
  };

  const handleCreateBoard = async () => {
    if (!newBoardTitle.trim()) return;

    const newBoard = await api("/board/boards", {
      method: "POST",
      body: JSON.stringify({ title: newBoardTitle }),
    });

    setBoards((prev) => [newBoard, ...prev]);
    setSelectedBoardId(newBoard.id);
    localStorage.setItem("selectedBoardId", newBoard.id);
    setNewBoardTitle("");

    const loaded = await api(`/board?boardId=${newBoard.id}`);
    setColumns(loaded.boardData || []);
  };

  const handleSelectBoard = async (id) => {
    setSelectedBoardId(id);
    localStorage.setItem("selectedBoardId", id);

    const loaded = await api(`/board?boardId=${id}`);
    setColumns(loaded.boardData || []);
  };

  //Función de eliminar columna
  const handleDeleteColumn = async (columnId) => {
    if (
      !window.confirm(
        "¿Estás seguro de eliminar esta lista y todas sus tarjetas?",
      )
    )
      return;

    try {
      await api(`/board/columns/${columnId}`, {
        method: "DELETE",
      });

      //Actualización instantanea: Filtramos la columna borrada del estado
      setColumns((prev) => prev.filter((col) => col.id !== columnId));
    } catch (error) {
      console.error("Error", error);
    }
  };

  const handleUpdateColumnTitle = async (columnId, newTitle) => {
    try {
      await api(`/board/columns/${columnId}`, {
        method: "PATCH",
        body: JSON.stringify({ title: newTitle }),
      });

      //Actualizamos el estado local
      setColumns((prev) =>
        prev.map((col) =>
          col.id === columnId ? { ...col, title: newTitle } : col,
        ),
      );
    } catch (error) {
      console.error(error);
    }
  };

  const fetchComments = async (cardId) => {
    try {
      const data = await api(`/board/cards/${cardId}/comments`);
      setCommentByCard((prev) => ({ ...prev, [cardId]: data }));
    } catch (err) {
      console.error(err);
    }
  };

  const addComment = async (cardId) => {
    const text = (commentInputByCard[cardId] || "").trim();
    if (!text) return;

    try {
      const newComment = await api(`/board/cards/${cardId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      setCommentByCard((prev) => ({
        ...prev,
        [cardId]: [...prev[cardId], newComment],
      }));
      setCommentInputByCard((prev) => ({ ...prev, [cardId]: "" }));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div
      className="main-layout"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        width: "100vw",
        overflow: "hidden",
        background: "linear-gradient(135deg, #026aa7 0%, #055a8c 100%)",
      }}
    >
      {/* NUEVO: Barra de Navegación del Tablero */}
      <nav
        style={{
          backgroundColor: "rgba(0,0,0,0.15)",
          backdropFilter: "blur(10px)",
          padding: "8px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <h1
          style={{
            color: "white",
            fontSize: "18px",
            margin: 0,
            fontWeight: "bold",
          }}
        >
          🚀 Mi Proyecto Principal
        </h1>
        <div
          style={{
            display: "flex",
            gap: "10px",
            alignItems: "center",
            marginLeft: "16px",
          }}
        >
          <select
            value={selectedBoardId || ""}
            onChange={(e) => handleSelectBoard(e.target.value)}
            style={{
              padding: "6px 10px",
              borderRadius: "8px",
              border: "1px solid #ccc",
              minWidth: "160px",
            }}
          >
            {boards.length === 0 && <option value="">Sin tableros</option>}
            {boards.map((board) => (
              <option key={board.id} value={board.id}>
                {board.title}
              </option>
            ))}
          </select>
          <input
            value={newBoardTitle}
            onChange={(e) => setNewBoardTitle(e.target.value)}
            placeholder="Nuevo tablero"
            style={{
              borderRadius: "8px",
              border: "1px solid #ccc",
              padding: "6px 10px",
            }}
          />
          <button
            onClick={handleCreateBoard}
            style={{
              background: "#0d47a1",
              border: "none",
              color: "white",
              borderRadius: "8px",
              padding: "6px 10px",
              cursor: "pointer",
            }}
          >
            + Crear
          </button>
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <div
            style={{
              backgroundColor: "#dfe1e6",
              borderRadius: "50%",
              width: "32px",
              height: "32px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: "bold",
            }}
            title={user?.username || "Usuario"}
          >
            {/* Iniciales del usuario autenticado */}
            {(() => {
              if (!user?.username) return "NA";
              const parts = user.username.trim().split(" ");
              if (parts.length >= 2) {
                return parts[0][0] + parts[1][0].toUpperCase();
              }
              return user.username.substring(0, 2).toUpperCase();
            })()}
          </div>
          <div className="column-wrapper" style={{ display: "flex" }}>
            <button
              onClick={onLogout} // 🚩 Esta es la prop que viene de App.jsx
              style={{
                backgroundColor: "#ebecf0",
                border: "none",
                padding: "6px 12px",
                borderRadius: "10px",
                cursor: "pointer",
                fontWeight: "bold",
                color: "#172b4d",
              }}
              onMouseOver={(e) => {
                e.target.style.backgroundColor = "rgba(178, 207, 209, 0.08)";
                e.target.style.color = "#ffff";
              }}
              onMouseOut={(e) => {
                ((e.target.style.backgroundColor = "#ebecf0"),
                  (e.target.style.color = "#172b4d"));
              }}
            >
              Cerrar Sesión
            </button>
          </div>
        </div>
      </nav>
      {isCommentModalOpen && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              backgroundColor: "white",
              borderRadius: "12px",
              width: "min(90%, 640px)",
              maxHeight: "80vh",
              overflow: "auto",
              padding: "16px",
              boxShadow: "0 0 20px rgba(0,0,0,0.2)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
              <h3 style={{ margin: 0 }}>Comentarios</h3>
              <button
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: "18px",
                  cursor: "pointer",
                }}
                onClick={handleCloseComments}
              >
                ✕
              </button>
            </div>
            <div style={{ marginBottom: "12px" }}>
              {commentsByCard[commentModalCardId]?.length ? (
                commentsByCard[commentModalCardId].map((comment) => (
                  <div key={comment.id} style={{ marginBottom: "8px" }}>
                    {/* <strong style={{ fontSize: "12px" }}>
                      {comment.author || "Anon"}
                    </strong> */}
                    <div style={{ fontSize: "13px" }}>{comment.text}</div>
                  </div>
                ))
              ) : (
                <div style={{ color: "#667" }}>No hay comentarios aún</div>
              )}
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                value={commentInputByCard[commentModalCardId] || ""}
                onChange={(e) =>
                  handleCommentChange(commentModalCardId, e.target.value)
                }
                onPointerDown={(e) => e.stopPropagation()}
                style={{
                  flex: 1,
                  padding: "8px",
                  borderRadius: "6px",
                  border: "1px solid #ccc",
                }}
                placeholder="Escribe un comentario..."
              />
              <button
                onClick={() => handleCommentAdd(commentModalCardId)}
                style={{
                  padding: "8px 12px",
                  borderRadius: "6px",
                  border: "none",
                  background: "#0079bf",
                  color: "white",
                  cursor: "pointer",
                }}
              >
                Enviar
              </button>
            </div>
          </div>
        </div>
      )}
      <div
        className="board-container"
        style={{
          flexGrow: 1, // Ocupa todo el espacio restante abajo de la nav
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-start",
          padding: "20px",
          overflowX: "auto", // Scroll horizontal para las listas
          overflowY: "hidden", // Evita scroll vertical innecesario
        }}
      >
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          {/* Contexto Horizontal para las Columnas */}
          <SortableContext
            items={columnIds}
            strategy={horizontalListSortingStrategy}
          />
          {Array.isArray(columns) &&
            columns.map(
              (column) =>
                column && (
                  <Column
                    key={column.id}
                    columnId={column.id}
                    title={column.title}
                    onUpdateTitle={handleUpdateColumnTitle}
                  >
                    {/* Contexto Vertical para las Tarjetas dentro de cada columna */}
                    <SortableContext
                      items={column.cards.map((c) => c.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      {column.cards.map((card) => (
                        <Card
                          key={card.id}
                          cardId={card.id}
                          columnId={column.id}
                          text={card.text}
                          onDelete={handleDeleteCard}
                          onUpdateText={handleUpdateCardText}
                          onOpenComments={handleOpenComments}
                        />
                      ))}
                    </SortableContext>
                    <div style={{ marginTop: "8px" }}>
                      {columnAddingId === column.id ? (
                        <AddCardInline
                          onSave={(text) => handleAddCard(column.id, text)}
                          onCancel={() => setColumnAddingId(null)}
                        />
                      ) : (
                        <button
                          onClick={() => setColumnAddingId(column.id)}
                          style={{
                            width: "100%",
                            textAlign: "left",
                            padding: "8px 12px",
                            backgroundColor: "transparent",
                            border: "none",
                            borderRadius: "8px",
                            cursor: "pointer",
                            color: "#5e6c84",
                            fontSize: "14px",
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            transition: "background 0.2s",
                          }}
                          onMouseOver={(e) =>
                            (e.target.style.backgroundColor =
                              "rgba(9,30,66,.08)")
                          }
                          onMouseOut={(e) =>
                            (e.target.style.backgroundColor = "transparent")
                          }
                          title="Añadir tarjeta"
                        >
                          <span style={{ fontSize: "20px" }}>+</span>Añadir
                          Tarjeta
                        </button>
                      )}
                    </div>
                    <button
                      onClick={() => handleDeleteColumn(column.id)}
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        color: "#6b778c",
                        fontSize: "16px",
                        padding: "8px 12px",
                        borderRadius: "8px",
                        display: "flex",
                        justifyContent: "left",
                        transition: "background 0.2s, color 0.2s",
                      }}
                      onMouseOver={(e) =>
                        (e.target.style.backgroundColor = "rgba(9,30,66,.08)")
                      }
                      onMouseOut={(e) =>
                        (e.target.style.backgroundColor = "transparent")
                      }
                      title="Eliminar lista"
                    >
                      🗑️ Eliminar lista
                    </button>
                  </Column>
                ),
            )}
        </DndContext>
        <div style={{ minWidth: "200px" }}>
          {isAddingColumn ? (
            <div
              style={{
                backgroundColor: "#ebecf0",
                borderRadius: "12px",
                padding: "8px",
                width: "15rem",
              }}
            >
              <input
                autoFocus
                placeholder="Introduzca el título de la lista..."
                value={newColumnTitle}
                onChange={(e) => SetNewColumnTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddColumn()}
                style={{
                  width: "15rem",
                  padding: "8px",
                  borderRadius: "5px",
                  border: "2px solid #0079bf",
                  marginBottom: "15px",
                  boxSizing: "border-box",
                }}
              />
              <div style={{ display: "flex", gap: "80px" }}>
                <button
                  onClick={handleAddColumn}
                  style={{
                    backgroundColor: "#0079bf",
                    color: "white",
                    border: "none",
                    padding: "6px 12px",
                    borderRadius: "3px",
                    cursor: "pointer",
                  }}
                >
                  Añadir
                </button>
                <button
                  onClick={() => setIsAddingColumn(false)}
                  style={{
                    background: "none",
                    border: "none",
                    fontSize: "20px",
                    cursor: "pointer",
                  }}
                >
                  X
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setIsAddingColumn(true)}
              style={{
                width: "15rem",
                padding: "12px",
                backgroundColor: "rgba(20, 52, 121, 0.5)",
                color: "white",
                border: "none",
                borderRadius: "12px",
                cursor: "pointer",
                marginLeft: "20px",
                textAlign: "left",
                fontWeight: "bold",
                backdropFilter: "blur(4px)",
                transition: "background 0.2s",
              }}
              onMouseOver={(e) =>
                (e.target.style.backgroundColor = "rgba(110, 134, 185, 0.72)")
              }
              onMouseOut={(e) =>
                (e.target.style.backgroundColor = "rgba(20, 52, 121, 0.5)")
              }
            >
              + Añadir otra lista
            </button>
          )}
        </div>
        <DragOverlay>
          {activeItem?.type === "column" && (
            <Column {...activeItem.data} isDragging>
              {activeItem.data.cards.map((card) => (
                <Card key={card.id} cardId={card.id} text={card.text} />
              ))}
            </Column>
          )}
          {activeItem?.type === "card" && (
            <Card {...activeItem.data} isDragging />
          )}
        </DragOverlay>
      </div>
    </div>
  );
}
export default Board;
