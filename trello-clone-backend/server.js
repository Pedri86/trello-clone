const express = require('express');
const cors = require('cors');
const boardRoutes = require('./routes/boardRoutes');
const authRoutes = require('./routes/authRoutes');
const app = express();
const port = 3001;

app.use(cors());
//1. Habilitar la lectura de JSON del body
app.use(express.json());

app.use('/api/board', boardRoutes);

app.use((err, req, res, next) => {
   console.error("Error centralizado:", err.stack);
   res.status(err.status || 500).json({
      status: 'error',
      message: err.message || 'Error interno del servidor',
   });
});

app.use('/api/auth', authRoutes);

app.listen(port, () => {
   console.log(`Servidor corriendo en http://localhost:${port}`);   
});

