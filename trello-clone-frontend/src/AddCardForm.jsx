import React, { useState } from "react";
import { CSS } from '@dnd-kit/utilities';
import Board from "./components/Board";


const AddCardInline = ({ onSave, onCancel }) => {

   const [inputValue, setInputValue] = useState("");

      const handleConfirm = () => {
         if(inputValue.trim()) {
            onSave(inputValue);
      }
   };


   return (
      <div style={{ padding: '4px', backgroundColor: '#ebecf0', borderRadius: '8px', maxWidth: 'auto'}}>
         <textarea
            autoFocus
            placeholder="Introduzca un titulo o pega un enlace..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
               if(e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleConfirm();                  
               }
               if (e.key === 'Escape') onCancel();
            }}
            style={{          
               width: '-webkit-fill-available',    
               minHeight: '60px',
               border: 'none',
               padding: '8px',
               borderRadius: '5px',
               boxShadow: '0 1px 0 rgba(9,30,66,.25)',
               marginBottom: '8px',
               resize: 'none',
               fontFamily: 'inherit'
            }}
         />
         <div style={{display: 'flex', gap: '8px', alignItems: 'center'}} >
            <button
               onClick={handleConfirm}
               style={{
                  backgroundColor: '#0079bf',
                  color: 'white',
                  border: 'none',
                  padding: '6px 12px',
                  borderRadius: '3px',
                  cursor: 'pointer',
                  fontWeight: 'bold'                  
               }}            
            >
               Añadir tarjeta
            </button>
            <button
               onClick={onCancel}
               style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '24px',
                  cursor: 'pointer',
                  color: '#697a99',
                  lineHeight: '1'
               }}            
            >
               X
            </button>
         </div>
      </div>
   );
};

export default AddCardInline;