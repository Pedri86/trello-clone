const pool = require('../db');
const catchAsyncErrors = require('../utils/catchAsync');
const { v4: uuidv4 } = require('uuid');


//Obtener el tablero

 const getBoard = catchAsyncErrors(async (req, res, next) => {
   
      const cols = await pool.query('SELECT * FROM board_columns ORDER BY position ASC'); 
      const cards = await pool.query('SELECT * FROM cards ORDER BY column_id, position ASC');
      
      const board = cols.rows.map(col => ({
         ...col,
         cards: cards.rows.filter(card => card.column_id === col.id)
      }));
      res.json(board);
});


//Añadir una nueva tarjeta
const createCard = catchAsyncErrors(async (req, res) =>{

   const { text, column_id } = req.body;
   const newId = uuidv4();

   console.log("Datos recibidos", req.body);
   

   if(!text || !column_id) return res.status(400).json({error: "Datos incompletos"});

   const queryText = `INSERT INTO cards (id, text, column_id, position) 
                        VALUES ($1, $2, $3::text, (SELECT COALESCE(MAX(position), 0) + 1 
                        FROM cards WHERE column_id = $3::text)) RETURNING *`;
   const values = [newId, text, column_id];                         
   const result = await pool.query(queryText, values);
   res.status(201).json(result.rows[0]);
   
});

//Eliminar una tarjeta por ID

const deleteCard = catchAsyncErrors(async (req, res) => {

   const { id } = req.params;

   const result = await pool.query('DELETE FROM cards WHERE id = $1', [id]);
   if(result.rowCount === 0) return res.status(404).json({ error: "Tarjeta no encontrada" });
   res.json({message: "Eliminación correcta"});
   
});

//Mover tarjetas entre columnas

const updateCard = catchAsyncErrors(async (req, res) => {
   const { cardId, destColumnId } = req.body;

   const result = await pool.query('UPDATE cards SET column_id = $1::text WHERE id = $2::text RETURNING *',
      [destColumnId, cardId]
   );

      if(result.rowCount === 0) return res.status(404).json({ error: "Tarjeta no encontrada" });
      res.json({message: "Movimiento guardado", card: result.rows[0]});
 
});


//Reordenar tarjetas dentro de una columna

const reorderCard = catchAsyncErrors(async (req, res) => {

   const { columnId, cardIds } = req.body;
  
   const updatePromises = cardIds.map((id, index) => {
      return pool.query('UPDATE cards SET position = $1, column_id = $2 WHERE id = $3', [index, columnId, id])
   });      
   await Promise.all(updatePromises);
   res.json({ message: "Orden actualizado" });      
});

//Actualizar el texto de una tarjeta

const editTextCard = catchAsyncErrors(async (req, res) => {
   const { id } = req.params;
   const { text } = req.body;

   const result = await pool.query('UPDATE cards SET text = $1 WHERE id = $2 RETURNING *');
   [text, id];
   if(result.rowCount === 0) return res.status(404).json({ error: "Tarjeta no encontrada" });
   res.json(result.rows[0]);

});


module.exports = { 
   getBoard,
   createCard,
   deleteCard,
   updateCard,
   reorderCard,
   editTextCard
}