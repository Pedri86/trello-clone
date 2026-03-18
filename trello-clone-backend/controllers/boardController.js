const pool = require('../config/db');
const catchAsyncErrors = require('../utils/catchAsync');
const { v4: uuidv4 } = require('uuid');


// Obtener el tablero (columnas y tarjetas) para un board específico
const getBoard = catchAsyncErrors(async (req, res, next) => {
   const userId = req.user.id;
   const { boardId } = req.query;

   // Si no hay boardId en la URL, buscamos el primer board del usuario.
   let selectedBoardId = boardId;

   if (!selectedBoardId) {
      const defaultBoardResult = await pool.query(
         'SELECT id FROM boards WHERE user_id = $1 ORDER BY created_at ASC LIMIT 1',
         [userId],
      );
      if (defaultBoardResult.rows.length > 0) {
         selectedBoardId = defaultBoardResult.rows[0].id;
      }
   }

   // Para mantener compatibilidad con data vieja (sin board_id), si no hay boardId
   // devolvemos columnas y cards con board_id IS NULL.
   const columnsQuery = selectedBoardId
      ? 'SELECT * FROM board_columns WHERE user_id = $1 AND board_id = $2 ORDER BY position ASC'
      : 'SELECT * FROM board_columns WHERE user_id = $1 AND board_id IS NULL ORDER BY position ASC';

   const cardsQuery = selectedBoardId
      ? 'SELECT * FROM cards WHERE user_id = $1 AND board_id = $2 ORDER BY position ASC'
      : 'SELECT * FROM cards WHERE user_id = $1 AND board_id IS NULL ORDER BY position ASC';

   const columnsResult = await pool.query(columnsQuery, selectedBoardId ? [userId, selectedBoardId] : [userId]);
   const cardsResult = await pool.query(cardsQuery, selectedBoardId ? [userId, selectedBoardId] : [userId]);

   const boardData = columnsResult.rows.map((column) => ({
      ...column,
      cards: cardsResult.rows.filter((card) => card.column_id === column.id),
   }));

   res.json({ boardData, boardId: selectedBoardId || null });
});

// Obtener lista de tableros (boards) para el usuario
const getBoards = catchAsyncErrors(async (req, res) => {
   const userId = req.user.id;
   const result = await pool.query(
      'SELECT id, title, created_at FROM boards WHERE user_id = $1 ORDER BY created_at DESC',
      [userId],
   );
   res.json(result.rows);
});

// Crear un tablero nuevo
const createBoard = catchAsyncErrors(async (req, res) => {
   const userId = req.user.id;
   const { title } = req.body;
   if (!title || !title.trim()) {
      return res.status(400).json({ message: 'El título del tablero es obligatorio' });
   }

   const result = await pool.query(
      'INSERT INTO boards (title, user_id) VALUES ($1, $2) RETURNING *',
      [title.trim(), userId],
   );

   res.status(201).json(result.rows[0]);
});

//Añadir una nueva tarjeta
 const createCard = catchAsyncErrors(async (req, res) =>{

   const { text, column_id, board_id } = req.body;
   const userId = req.user.id;

   if(!text || !column_id) {
      return res.status(400).json({ error: 'Text y column_id son obligatorios' });
   }

   const posResult = await pool.query(
      'SELECT COALESCE(MAX(position), -1) + 1 as next_pos FROM cards WHERE column_id = $1',
      [column_id]
   );
   const nextPos = posResult.rows[0].next_pos;

   const result = await pool.query(
      'INSERT INTO cards (text, column_id, position, user_id, priority, board_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
      [text, column_id, nextPos, userId, 'Normal', board_id || null],
   );
  
   res.status(201).json(result.rows[0]);

 });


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
  
   //1. Obtener un cliente dedicado desde el Pool
   const client = await pool.connect();

   try {
      //2. Iniciar la transacción
      await client.query('BEGIN');
      //3. Ejecutar las actualizaciones de forma secuencial
      const updatePromises = cardIds.map((id, index) => {
         return client.query('UPDATE cards SET position = $1, column_id = $2 WHERE id = $3', [index, columnId, id]);
      });
      await Promise.all(updatePromises);

      //4. Consolidar los cambios (Commit)
      await client.query('COMMIT');
      res.json({ message: "Orden actualizado" });

   } catch (error) {
      //5. Abortar y revertir cambios en caso de fallo(rollback)
      await client.query('ROLLBACK');
      next(error);  
   } finally {
      //6. Liberar el cliente de vuelta al Pool
      client.release();
   }     
});


//Actualizar el texto de una tarjeta
 const patchCard = catchAsyncErrors(async (req, res, next) => {
   const { id } = req.params;
   const { text } = req.body;

   //Validacion preventiva (el filtro antes del SQL)
   if(!text) return res.status(400).json({ error: "Texto no puede estar vacío" });

   const result = await pool.query('UPDATE cards SET text = $1 WHERE id = $2 RETURNING *', [text, id]);

   if(result.rowCount === 0) {
      //Si no existe, lanzamos un error que capturará el Middleware Global de errores
      const error = new Error("Tarjeta no encontrada");
      error.status = 404;
      return next(error);
      // res.status(404).json({ error: "Tarjeta no encontrada" });
   }   
   res.json(result.rows[0]);
});


const moveCard = catchAsyncErrors(async(req, res, next) => {
   const { cardId, destColumnId, currentVersion } = req.body;
   //currentVersion es la version que el Frontend leyó inicialmente

   const client = await pool.connect();
   try {
      await client.query('BEGIN');

      //Intentamos el UPDATE solo si la version coincide
      const queryText = `UPDATE cards SET column_id = $1, version = version + 1 WHERE id = $2 AND version = $3 RETURNING *`;
      const result = await client.query(queryText, [destColumnId, cardId, currentVersion]);

      if(result.rowCount === 0 ) {
         //Si llega aquí, es porque alguien más modificó la tarjeta antes
         const error = new Error("Conflicto de edición: La tarjeta fue movida antes por otro usuario");
         error.status = 409; //HTTP 409 Conflict
         throw error;
      }

      await client.query('COMMIT');
      res.json({ message: "Movimiento guardado", card: result.rows[0] });


   }catch(error) {
      await client.query('ROLLBACK');
      next(error);

   }finally {
      client.release();
   }   
});


///COLUMNAS////
//Crear una nueva columna
const createColumn = catchAsyncErrors(async (req, res) => {
   
   const { title, board_id } = req.body;

   const userId = req.user.id; 

   if(!title || !title.trim()) return res.status(400).json({ error: "El título es obligatorio" });

   const boardId = board_id || null;
   //1. Buscamos la posición más alta para poner la nueva columna al final en ese board
   const posResult = await pool.query(
      'SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM board_columns WHERE user_id = $1 AND board_id ' + (boardId ? '= $2' : 'IS NULL'),
      boardId ? [userId, boardId] : [userId],
   );

   const nextPos = posResult.rows[0].next_pos;

   // //2. Insertamos la nueva columna
   // const queryText = 'INSERT INTO board_columns (title, position, user_id, board_id) VALUES ($1, $2, $3, $4) RETURNING *';
   // const values = [title, nextPos, userId, boardId];

   const result = await pool.query(
      'INSERT INTO board_columns (title, position, user_id, board_id) VALUES ($1, $2, $3, $4) RETURNING *',
      [title.trim(), nextPos, userId, boardId],
   );

   res.status(201).json({...result.rows[0], cards: []});
});
   


// Reordenar Columnas ---
const reorderColumn = catchAsyncErrors(async (req, res) => {
   const { columnIds } = req.body; // Esperamos un array de IDs de columnas en el nuevo orden

   const client = await pool.connect();
   try {
      await client.query('BEGIN');
      
      const updatePromises = columnIds.map((id, index) => {
         return client.query('UPDATE board_columns SET position = $1 WHERE id = $2', [index, id]);
      });
      
      await Promise.all(updatePromises);
      await client.query('COMMIT');
      
      res.json({ message: "Orden de columnas actualizado" });
   } catch (error) {
      await client.query('ROLLBACK');
      throw error;
   } finally {
      client.release();
   }
});

//Eliminar una columna
const deleteColumn = catchAsyncErrors(async (req, res) => {
   const { id } = req.params;

   const result = await pool.query('DELETE FROM board_columns WHERE id = $1', [id]);

   if(result.rowCount === 0) {
      return res.status(404).json({message: "La columna no existe"});
   }

   res.json({message: "Columna eliminada con éxito"});
});


const updateColumnTitle = catchAsyncErrors(async (req, res)=> {
   const { id } = req.params;
   const { title } = req.body;

   const result = await pool.query(
      'UPDATE board_columns SET title = $1 WHERE id = $2 RETURNING *',
      [title, id]
   );

   if(result.rowCount === 0) {
      return res.status(404).json({ message: "Columna no encontrada" });
   }
   res.json(result.rows[0]);
});

//Ir a Comentarios de tarjetas
const getCardComments = catchAsyncErrors(async (req, res) => {

   const cardId = req.params.id;
   const result = await pool.query(
      'SELECT c.id, c.text, c.created_at, u.username as author FROM card_comments c JOIN users u ON c.user_id = u.id WHERE c.card_id = $1 ORDER BY c.created_at ASC',
    [cardId]
   );
   res.json(result.rows);
});

//Agregar comentarios de tarjetas
const addCardComment = catchAsyncErrors(async (req, res) => {
   const cardId = req.params.id;
   const userId = req.user.id;
   const { text } = req.body;
   if (!text || !text.trim()) return res.status(400).json({ message: "El comentario no puede estar vacío" });

   const result = await pool.query(
    'INSERT INTO card_comments (card_id, user_id, text) VALUES ($1, $2, $3) RETURNING id, card_id, user_id, text, created_at',
    [cardId, userId, text.trim()]
   );
   res.status(201).json(result.rows[0]);
});

module.exports = { 
   getBoard,
   getBoards,
   createBoard,
   createCard,
   deleteCard,
   updateCard,
   reorderCard,
   patchCard,
   moveCard,
   createColumn,
   deleteColumn,
   reorderColumn,
   updateColumnTitle,
   getCardComments,
   addCardComment
};


