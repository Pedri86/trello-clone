const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const catchAsyncErrors = require('../utils/catchAsync');


exports.register = catchAsyncErrors(async (req, res) => {
   const { username, email, password } = req.body;

   //1. Verificar si el usuario ya existe
   const userExist = await pool.query('SELECT * FROM users WHERE email = $1 OR username = $2', [email, username]);
   if (userExist.rows.length > 0) {
      const msg = userExist.rows[0].email === email ? "El correo ya está registrado" : "El nombre de usuario ya está en uso";
      return res.status(400).json({ message: msg });
   }

   //2. Encriptar la contraseña
   const salt = await bcrypt.genSalt(10);
   const hashedPassword = await bcrypt.hash(password, salt);

   //3. Guardar en la base de datos
   const newUser = await pool.query(
      'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email',
      [username, email, hashedPassword]
   );

   res.status(201).json({
      message: "Usuario creado con éxito",
      user: newUser.rows[0]
   });
});

exports.login =  catchAsyncErrors(async (req, res) => {
   const { email, password } = req.body;
   const user = await pool.query('SELECT * FROM users WHERE email = $1', [email]);

   if (user.rows.length === 0) return res.status(400).json({ message: "Usuario no existe" });

   const isMatch = await bcrypt.compare(password, user.rows[0].password_hash);
   if (!isMatch) return res.status(400).json({ message: "Contraseña incorrecta" });

   const payload = {
      id: user.rows[0].id
   };

   // Generamos el token 'TU_SECRETO_SUPER_SEGURO', { expiresIn: '24h' });
   const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '24h'});
   // res.json({ token: token, user: { id: user.rows[0].id, username: user.rows[0].username}});
   res.json({ 
      token,
      user: { 
         id: user.rows[0].id, 
         username: user.rows[0].username,         
         email: user.rows[0].email } });
   
});