const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {

   const authHeader = req.header('Authorization');   
   //1. Extraer el token del formato "Bearer TOKEN"
   const token = authHeader && authHeader.split(' ')[1]; //Formato: "Bearer TOKEN"
   //Si no hay token, acceso denegado
   if (!token) return res.status(401).json({ message: "No hay token, permiso denegado"});

   try {
           
      //Verificar el token -- LA MISMA CLAVE QUE EN EL LOGIN ---
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      //Añadir el usuario decodificado a la petición
      req.user = decoded; //Guardamos el ID del usuario en el request
      next(); //Continuar a la siguiente función (la ruta)
      
   } catch(err) {
      res.status(401).json({ message: "Token no es válido" });
   }
};