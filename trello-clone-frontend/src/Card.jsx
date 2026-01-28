import React, { useState } from 'react';
import { useDraggable } from "@dnd-kit/core";
import { CSS } from '@dnd-kit/utilities';

function Card({cardId, text, onDelete, onUpdateText}) {

   const [isEditing, setIsEditing] = useState(false);
   const [newText, setNewText] = useState(text);

   //1. Usar useDraggable:
   const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition
   } = useDraggable({
      id: cardId,
   });

   //2. Aplicar las transformaciones de CSS para el movimiento
   const style = {
      transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined, transition,       
      position: 'relative',
      padding: '10px',
      height: '50px',
      marginBottom: '8px',
      backgroundColor: 'white',
      borderRadius: '4px',
      boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
      cursor: 'default'
   };

   const handleBlur = () => {
      setIsEditing(false);
      if(newText !== text) {
         onUpdateText(cardId, newText);
      }
   };

   const handleKeyDown = (e) => {
      if(e.key === 'Enter') {
         handleBlur();
      }
   };

   return(
      //3. Aplicar la referencia y los listeners al div de la tarjeta:
      <div
         ref={setNodeRef}
         style={style}         
         {...attributes} //Atributos de accesibilidad
         className="card">
         <div 
            {...listeners} //Los eventos de mouse/touch
            className='icon-card'
         >
         ⠿
         </div>        
            {isEditing ? (
               <input 
                  autoFocus
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  onBlur={handleBlur}
                  onKeyDown={handleKeyDown}
                  onPointerDown={(e) => e.stopPropagation()} //Para que no se inicie Drag al escribir
                  className='input-card'
               />
            ) : ( <span 
                     onPointerDown={(e) => e.stopPropagation()}
                     onClick={()=> setIsEditing(true)} 
                     style={{ cursor: 'text', display: 'block', width: '100%' }}>
                  {text}
               </span>
            )}         
        
         <button
            className="delete-btn"
            onPointerDown={(e) => e.stopPropagation()}                        
            onClick={(e) => {
               e.preventDefault();
               e.stopPropagation();
               onDelete(cardId);
            }}
         >
            x
         </button>
      </div>
   );
}

export default Card;