export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
   const [user, setUser] = useState(null);
   const [token, setToken] = useState(localStorage.getItem('token'));

   const login = (userData, token) => {
      localStorage.setItem('token', token);
      setToken(token);
      setUser(userData);
   };

   return (
         <AuthContext.Provider value={{ user, token, login }}>
            {children}
         </AuthContext.Provider>
   );
};