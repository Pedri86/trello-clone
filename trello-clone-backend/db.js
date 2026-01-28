const { Pool } = require('pg');
require('dotenv').config();


const pool = new Pool ({
    user: 'postgres',
    host: '127.0.0.1',
    password: '1234',
    database: 'trellodatabase',
    port: '5432',
});

pool.connect((err, client, release) => {
    if(err) {
        console.error("Error fatal", err.stack);
    }else {
        console.log("El servidor esta conectado a POSTGRES correctamente");
        release();
    }
});

module.exports = pool;