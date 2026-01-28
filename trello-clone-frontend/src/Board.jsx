import React, { useState, useEffect } from "react";
import { DndContext, closestCorners } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import Card from './Card.jsx';
import Column from './Column.jsx';


const API_URL = 'http://localhost:3001/api/board';


function Board() {

    const [columns, setColumns] = useState([]);
    const [isLoading, setIsLoading] = useState(true);


    const handleAddCard = async (columnId) => {
        const text = prompt("¿Qué nombre le pondrás a la tarjeta");
    
        if(!text) return;
    
        console.log("Enviando a la DB: ", { text, column_id: columnId});
        try {
            //1. Llamada a la API
            const response = await fetch('http://localhost:3001/api/board/cards', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    text: text,
                    column_id: columnId
                    
                }),
            });
    
            if(!response.ok) throw new Error("Error al guardar en el servidor");
    
            const createdCard = await response.json();
    
            //2. Actualizamos el estado de React para que se vea al instante
           
            setColumns(prevColumn => prevColumn.map(col => {
                if(col.id === columnId) {
                    return { ...col, cards: [...col.cards, createdCard] };
                }
                return col;
            }));
        } catch (error) {
            console.error("No se pudo guardar la tarjeta", error);            
        }
    }

    useEffect(() => {
        const fetchBoard = async () => {
            try {
                const response = await fetch(API_URL);
                const data = await response.json();

                //1. Reemplaza el estado estático
                setColumns(data);
            } catch (error) {
                console.error("Error al cargar el tablero:", error);
            } finally {
                //2. Desactiva la carga
                setIsLoading(false);
            }
        };
        fetchBoard();
    }, []);

    function handleDragEnd(event) {
        
        const { active, over } = event;

        if(!over) return; //Se soltó fuera de cualquier contenedor

        console.log("LOG: La lógica de movimiento terminó.");
        
        //1. Obtener IDs:
        const activeCardId = active.id; //La tarjeta que se mueve
        const destColumnId = over.id; //El destino a donde se suelta la tarjeta
        
        
        console.log(`Tarjeta ${activeCardId} movida sobre ${destColumnId}`);
        
        //1. Encontrar a que columna pertenece la tarjeta que estoy moviendo
        const sourceColumn = columns.find(col => 
            col.cards.some(card => card.id === activeCardId)
        );

        //2. Econtrar la columna de destino (buscamos por ID de columna o por ID de tarjeta que contiene)
        const destColumn = columns.find(col =>
            col.id === destColumnId || col.cards.some(card => card.id === destColumnId) 
        );
        
        if(!sourceColumn || !destColumn) return;

        const sourceColumnIndex = columns.findIndex(col => col.id === sourceColumn.id);
        const destColumnIndex = columns.findIndex(col => col.id === destColumn.id);
        
        let newColumns = [...columns];

        ///Escenario A: reordenar dentro de la misma columna---
        if(sourceColumn.id === destColumn.id) {
            const oldIndex = sourceColumn.cards.findIndex(card => card.id === activeCardId);
            const newIndex = sourceColumn.cards.findIndex(card => card.id === destColumnId);

            if(oldIndex !== newIndex) {
                const reorderedCards = arrayMove(sourceColumn.cards, oldIndex, newIndex);
                newColumns[sourceColumnIndex] = { ...sourceColumn, cards: reorderedCards};
            
                //Sincronizar orden con la DB
                syncOrder(destColumn.id, reorderedCards.map(card => card.id));            
            }
        }
        //--Escenario B: Mover a una columna DIFERENTE ---
        else{
            const activeCard = sourceColumn.cards.find(card => card.id === activeCardId);

            //Quitar de origen
            newColumns[sourceColumnIndex] = {
                ...sourceColumn, cards: sourceColumn.cards.filter(card => card.id !== activeCardId)
            };

            //Añadir al destino (al final por ahora)
            const updatedDestCards = [...destColumn.cards, activeCard];
            newColumns[destColumnIndex] = { ...destColumn, cards: updatedDestCards};

            //Sincronizar cambio de columna y nuevo orden con la DB
            syncOrder(destColumn.id, updatedDestCards.map(card => card.id));
        };

        setColumns(newColumns);
   
    }

    //Funcion auxiliar para limpiar el fetch del handleDragEnd
    const syncOrder = async (columnId, cardIds) => {
        try {
            await fetch('http://localhost:3001/api/board/cards/reorder', {
                method: 'PUT',
                headers: { 'Content-Type' : 'application/json' },
                body: JSON.stringify({ columnId, cardIds})
            });     
            console.log("DB: Orden actualizado");
        }catch(error) {
            console.error("Error sincronizando orden:", error);
        }
    };

    const handleUpdateCardText = async (cardId, updatedText) => {

        try {
            const response = await fetch(`http://localhost:3001/api/board/move/${cardId}`, {
                method: 'PATCH',
                headers: { 'Content-Type' : 'application/json' },
                body: JSON.stringify({ text: updatedText }),                
            });

            if(!response.ok) throw new Error("Error al actualizar");

            //Actualizar el estado local
            setColumns(prev => prev.map(col => ({
                ...col, 
                cards: col.cards.map(card => card.id === cardId ? {...card, text: updatedText} : card)
            })));           

        } catch(error) {
            console.error(error);
            alert("No se pudo actualizar el texto");
        }
    };
    
    
    const handleDeleteCard = async (cardId) => {
        console.log("Click en borrar detectado");
        
        if(!window.confirm("Estas seguro de querer eliminar esta tarjeta?")) return;

        try {
            const response = await fetch(`http://localhost:3001/api/board/cards/${cardId}`, {
                method: 'DELETE',
            })

            if(!response.ok) throw new Error("Fallo al eliminar la tarjeta");

            //Actualiza el estado local para que desaparezca la tarjeta de la vista
            setColumns(prevColumns => prevColumns.map(col => ({
                ...col,
                cards: col.cards.filter(card => card.id !== cardId)
            })));

            console.log("Tarjeta borrada del estado y de la Base de Datos");
            
        } catch(error) {
            console.error(error);
            console.log("Error al eliminar");
        }
    };    
    
    return (

        <DndContext            
            collisionDetection={closestCorners}
            onDragEnd={handleDragEnd} 
            >
            <div className="board-container">                
                {columns.map((column) => (
                    <div key={column.id} className="column-wrapper">
                        <Column columnId={column.id} title={column.title}>
                            {column.cards.map((card)=>(                                
                                <Card                                    
                                    key={card.id} 
                                    cardId={card.id} 
                                    text={card.text} 
                                    onDelete={handleDeleteCard}
                                    onUpdateText={handleUpdateCardText}                                    
                                    />                                    
                            ))}
                        </Column>
                        <button className="add-card-btn" onClick={()=> handleAddCard(column.id)}>
                            + Añadir tarjeta
                        </button>                    
                    </div>                        
                ))}
            </div>            
        </DndContext>
    );
}

export default Board;


