const express = require('express');
const router = express.Router();
const boardController = require('../controllers/boardController');

//1. GET: Recuperar el tablero

router.get('/', boardController.getBoard);
router.post('/cards', boardController.createCard);
router.delete('/cards/:id', boardController.deleteCard);
router.put('/cards/move', boardController.updateCard);
router.put('/cards/reorder', boardController.reorderCard);
router.patch('/cards/:id', boardController.editTextCard);


//Exportamos el router
module.exports = router;