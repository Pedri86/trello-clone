const API_URL = 'http://localhost:3001/api';

const apiRequest = async (endpoint, options = {}) => {
   //Obtener el token del almacenamiento local
   const token = localStorage.getItem('token');

   //Configurar encabezados automáticos
   const headers = {
      'Content-Type' : 'application/json',
      ...options.headers,
   };

   //Si hay token, inyectarlo en el encabezado de autorización
   if (token) {
      headers['Authorization'] = `Bearer ${token}`;
   }

   const config = {
      ...options,
      headers,
   };

   const response = await fetch(`${API_URL}/${endpoint.replace(/^\//, '')}`, config);

   //Manejo automatico de errores de autenticación
   if(response.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login'; //Redirigir si el token expiró      
   }
   
   if(!response.ok) {
      const error = await response.json();
      throw new Error(error.message || "Algo salió mal");
   }

   return response.json();
};

export default apiRequest;