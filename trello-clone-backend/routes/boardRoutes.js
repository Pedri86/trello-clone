const express = require('express');
const router = express.Router();
const boardController = require('../controllers/boardController');
const auth = require('../middleware/auth.js');

//Todas las rutas de aquí en adelante requieren token
router.use(auth);
//1. GET: Recuperar el tablero
router.get('/', boardController.getBoard);
router.get('/boards', boardController.getBoards);
router.get('/cards/:id/comments', boardController.getCardComments);
router.post('/cards/:id/comments', boardController.addCardComment);
router.post('/boards', boardController.createBoard);
router.post('/cards', boardController.createCard);
router.post('/columns', boardController.createColumn);
router.delete('/cards/:id', boardController.deleteCard);
router.delete('/columns/:id', boardController.deleteColumn);
router.put('/cards/move', boardController.moveCard);
router.put('/cards/reorder', boardController.reorderCard);
router.put('/columns/reorder', boardController.reorderColumn);
router.patch('/cards/:id', boardController.patchCard);
router.patch('/columns/:id', boardController.updateColumnTitle);

//Exportamos el router
module.exports = router;
