import { useDroppable } from "@dnd-kit/core";
import { CSS } from '@dnd-kit/utilities';
import Board from "./Board";


function Column({ columnId, title, children}) {
   //Droppable
   const { isOver, setNodeRef } = useDroppable({
      id: columnId, //Critico: Debe ser el ID de la columna
   });
   
   
   const style = {
      ///2. Darle la referencia al DOM:
      backgroundColor: isOver ? '#e0f7fa' : '#f4f4f4'
   };

   return (

      //3. Aplicar la referencia al div contenedor de la columna
      <div ref={setNodeRef} style={style} className="column">
         <h3>{title}</h3>
         {children}
      </div>     

   )
}

export default Column;