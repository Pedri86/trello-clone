import React, { useState } from 'react';
import '../css/Login.css';

const Login = ({ onLogin }) => {

   const [email, setEmail] = useState('');
   const [password, setPassword] = useState('');

   const handleSubmit = async (e) => {
      e.preventDefault();
      
      try {
      
         const response = await fetch('http://localhost:3001/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type' : 'application/json' },
            body: JSON.stringify({ email, password})
         });

         
         if(response.ok) {
            const data = await response.json();
            console.log("Token recibido", data.token);
            localStorage.setItem('token', data.token); //Guarda el token
            localStorage.setItem('user', JSON.stringify(data.user));
            onLogin(); //Avisamos a App.jsx que el login fue exitoso

         }else {
            const errorBody = await response.json().catch(() => ({ message: "El seno respondió con un error JSON válido." }));
            const errorMessage = errorBody.message || `Error ${response.status}: ${response.statusText}`;
            console.error("Error en el login:", errorMessage);
            alert(`Fallo el inicio de sesión: ${errorMessage}`); //ver para cambiar con un innerText o innerHTML
         }
      }catch(error) {
         console.error("Error en la conexión", error);
      }
   };

   return (
      <div className='login-page'>
         <div className='login-card'>
            <div className='login-header'>
               <span className='trello-icon'>🚀</span>
               <h1>Ingresar a Clon de Trello</h1>
            </div>
            <form onSubmit={handleSubmit}>
               <div className='form-group'>
                  <label>Correo Electrónico</label>
                  <input 
                     type="email"
                     placeholder='Ej: usuario@correo.com'
                     value={email}
                     onChange={(e) => setEmail(e.target.value)} 
                     required                  
                  />
               </div>
               <div className='form-group'>
                  <label>Contraseña</label>
                  <input 
                        type="password" 
                        placeholder="Introduce tu contraseña"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required 
                  />
               </div>
               <button type="submit" className="login-button">
                  Continuar
               </button>
            </form>
            <div className='login-footer'>
               <p>¿No tienes cuenta?</p>
               <p><a href="/register">Regístrate</a></p>
            </div>
         </div>
      </div>
   );
};

export default Login;
