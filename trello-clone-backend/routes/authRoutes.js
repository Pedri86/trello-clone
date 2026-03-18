const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');


//post /api/auth/login
router.post('/login', authController.login);
router.post('/register', authController.register);

//Exportamos el router
module.exports = router;