import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from '@dnd-kit/utilities';
import Board from "./Board";
import '../css/Column.css';



function Column({ columnId, title, children, onUpdateTitle }) {
   // Cambiamos a useSortable para permitir arrastrar la columna completa
   const { 
      setNodeRef, 
      attributes, 
      listeners, 
      transform, 
      transition, 
      isDragging 
   } = useSortable({
      id: columnId,
      data: { type: 'column', columnId } // Metadata para identificarlo en onDragEnd
   });
   
   const [ isEditing, setIsEditing ] = useState(false);
   const [ tempTitle, setTempTitle ] = useState(title);
   
   const style = {
      // Estilos dinámicos de dnd-kit
      transform: CSS.Translate.toString(transform),
      transition,
      opacity: isDragging ? 0.5 : 1,
      ///2. Darle la referencia al DOM:
      backgroundColor: '#ddd716',
      padding: '10px',
      borderRadius: '12px',
      boxShadow: '2px 2px #000',
      width: '250px',
      minHeight: 'auto',
      margin: '0 2px',
      display: 'flex',
      flexDirection: 'column',
      gap: '2px',
   };

   const saveChanges = () => {
      setIsEditing(false);

      //Solo disparamos la API si el título realmente cambió y no está vacío
      if(tempTitle.trim() !== "" && tempTitle !== title) {
         onUpdateTitle(columnId, tempTitle);
      } else {
         //Si el usuario dejó el campo vació, restauramos el título original
         setTempTitle(title);
      }
   };

   const handleKeyDown = (e) => {
      if (e.key === 'Enter') {
         saveChanges();
      }
      if (e.key === 'Escape') {
         setTempTitle(title); //cancelar cambios
         setIsEditing(false);
      }
   };

     return (

      //3. Aplicar la referencia al div contenedor de la columna
      <div ref={setNodeRef} style={style} className="column">
            {/* Aplicamos attributes y listeners aquí para que el header sea el "asa" de arrastre */}
            <div className='column-header' {...attributes} {...listeners}>
               {isEditing ? (
                  <input 
                     autoFocus
                     onFocus={(e) => e.target.select()}
                     value={tempTitle}
                     onChange={(e) => setTempTitle(e.target.value)}
                     onBlur={saveChanges}
                     onKeyDown={handleKeyDown}
                     onPointerDown={(e) => e.stopPropagation()} // Importante: Evita arrastrar mientras escribes
                     style={{                                                
                        height: '32px',                        
                        fontWeight: '700',
                        border: '2px solid #0079bf',
                        borderRadius: '3px',
                        fontSize: '14px',                       
                     }} 
                  />
               ): (                  
                  <h2 onClick={() => setIsEditing(true)}  
                     style={{ 
                        fontSize: '14px',                       
                        textTransform: 'uppercase',                                            
                     }}                        
                     >
                     {title}
                  </h2>
               )}         
            </div>
         {children}
      </div>     
   );
};

export default Column;